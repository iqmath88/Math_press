import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type Transaction } from "@tiptap/pm/state";
import { Transform } from "@tiptap/pm/transform";
import type { EditorView } from "@tiptap/pm/view";
import { validateLatex } from "mathlive";
import { westernDigits } from "./numerals";

const MAX_FORMULA_LENGTH = 2048;
const NON_TEXT = "\uFFFC";

const smartMathConversion = new PluginKey("smartMathConversion");
type Conversion = { trial: Transform; pos: number; marks: Transaction["storedMarks"] };
type Match = { from: number; to: number; latex: string; block: boolean };

function completeLatex(latex: string) {
  let braces = 0;
  for (let index = 0; index < latex.length; index++) {
    const char = latex[index];
    if (char === "\\") index++;
    else if (char === "{") braces++;
    else if (char === "}" && --braces < 0) return false;
  }
  return braces === 0 && validateLatex(latex).length === 0;
}

// Keep both Arabic and Latin amounts as text.
const amount = /^[\s\p{Nd}\p{Sc}.,٫٬]+$/u;
const pricedProse = /^\s*\p{Nd}[\p{Nd}.,٫٬]*\s+[\p{L}\s,.]+$/u;
const completeAmountInput = /^[^$\\\r\n]*\$[\s\p{Nd}\p{Sc}.,٫٬]+\$$/u;

export function delimitedMath(text: string): Match[] {
  const matches: Match[] = [];
  let opening: { at: number; width: number } | undefined;
  for (let at = 0; at < text.length; at++) {
    if (text[at] === NON_TEXT || text[at] === "\n") {
      opening = undefined;
      continue;
    }
    if (text[at] !== "$") continue;
    let slash = at;
    while (slash > 0 && text[slash - 1] === "\\") slash--;
    if ((at - slash) % 2) continue;
    let end = at + 1;
    while (text[end] === "$") end++;
    const width = end - at;
    if (width > 2) opening = undefined;
    else if (opening?.width === width) {
      const latex = westernDigits(text.slice(opening.at + width, at));
      // Amounts and prose between two unrelated dollar signs stay literal.
      const trimmed = latex.trim();
      if (trimmed && latex.length <= MAX_FORMULA_LENGTH && !amount.test(latex) &&
        !pricedProse.test(latex) && completeLatex(latex)) {
        matches.push({ from: opening.at, to: end, latex: trimmed, block: width === 2 });
        opening = undefined;
      } else opening = { at, width };
    } else opening = { at, width };
    at = end - 1;
  }
  return matches;
}

function convert(tr: Transform, match: Match) {
  const { from, to, latex, block } = match;
  const $from = tr.doc.resolve(from);
  const $to = tr.doc.resolve(to);
  const parent = $from.parent;
  if (!$from.sameParent($to) || !parent.isTextblock || parent.type.spec.code) return;
  const content = parent.content.cut($from.parentOffset, $to.parentOffset);
  let code = false;
  content.forEach(node => { code ||= node.marks.some(mark => mark.type.spec.code); });
  if (code) return;
  if (!block) {
    const node = tr.doc.type.schema.nodes.mathInline.create({ latex });
    tr.replaceWith(from, to, node);
    return from + node.nodeSize;
  }
  if (parent.type.name !== "paragraph") return;
  const container = $from.node($from.depth - 1);
  const index = $from.index($from.depth - 1);
  const math = tr.doc.type.schema.nodes.mathBlock.create({ latex });
  const before = parent.content.cut(0, $from.parentOffset);
  const after = parent.content.cut($to.parentOffset);
  const nodes = before.size ? [parent.copy(before), math, parent.copy(after)] : [math, parent.copy(after)];
  const replacement = Fragment.fromArray(nodes);
  if (!container.canReplace(index, index + 1, replacement)) return;
  const start = $from.before();
  tr.replaceWith(start, $from.after(), replacement);
  return start + (before.size ? before.size + 2 : 0) + math.nodeSize + 1;
}

function finish(view: EditorView, input: Transaction, matches: Match[], caret?: number) {
  if (!matches.length) return false;
  // Build the candidate against the literal input's document. Applying that
  // input to a temporary EditorState would run all plugins a second time.
  // Non-text endings can run the trailing-paragraph plugin. In that
  // case the candidate must see the state that the literal dispatch will produce.
  const raw = input.doc.lastChild?.isTextblock ? input : view.state.apply(input);
  const selection = raw.selection;
  const storedMarks = raw.storedMarks;
  const trial = new Transform(raw.doc);
  let target: number | undefined;
  // Working backwards leaves each earlier prefix at its original positions, even when splitting a paragraph.
  for (const match of matches.sort((a, b) => b.from - a.from)) {
    const next = convert(trial, match);
    if (caret !== undefined && match.to === caret) target = next;
  }
  if (!trial.docChanged) return false;

  const pos = target ?? trial.mapping.map(selection.head);
  const marks = caret === undefined ? null : storedMarks ?? selection.$head.marks();
  if (raw === input) {
    // Separate history steps, one view update. Undo still restores the literal
    // delimiters while TipTap publishes the final document just once.
    view.dispatch(input.setMeta(smartMathConversion, { trial, pos, marks } satisfies Conversion));
    return true;
  }

  // A trailing-paragraph insertion can affect the post-input positions.
  view.dispatch(input.setMeta("preventUpdate", true));
  view.dispatch(conversionTransaction(view.state.tr, { trial, pos, marks }));
  view.dispatch(closeHistory(view.state.tr).setMeta("addToHistory", false));
  return true;
}

function conversionTransaction(transaction: Transaction, { trial, pos, marks }: Conversion) {
  const tr = closeHistory(transaction);
  for (const step of trial.steps) tr.step(step);
  tr.setSelection(TextSelection.near(tr.doc.resolve(pos), 1));
  if (marks !== null) tr.setStoredMarks(marks);
  return tr.scrollIntoView();
}

export const SmartMathInput = Extension.create<{ enabled: () => boolean }>({
  name: "smartMathInput",
  addOptions: () => ({ enabled: () => true }),
  addProseMirrorPlugins() {
    const enabled = this.options.enabled;
    return [new Plugin({
      key: smartMathConversion,
      appendTransaction(transactions, _oldState, state) {
        const conversion = transactions[0]?.getMeta(smartMathConversion) as Conversion | undefined;
        if (conversion && conversion.trial.before.eq(state.doc))
          return conversionTransaction(state.tr, conversion);
        return null;
      },
      props: {
        handleTextInput(view, from, to, text, defaultInput) {
          if (!text.endsWith("$") || !enabled() || view.composing || completeAmountInput.test(text)) return false;
          const $from = view.state.doc.resolve(from);
          if (!$from.parent.isTextblock || $from.parent.type.spec.code ||
            !$from.sameParent(view.state.doc.resolve(to))) return false;
          const start = Math.max(0, $from.parentOffset - MAX_FORMULA_LENGTH - 4);
          const prefix = $from.parent.textBetween(start, $from.parentOffset, "", NON_TEXT);
          const affected = prefix + text;
          if (affected.indexOf("$") === affected.length - 1) return false;
          const match = delimitedMath(affected).at(-1);
          if (!match || match.to !== prefix.length + text.length) return false;
          const base = from - prefix.length;
          const input = defaultInput();
          if (input.getMeta("composition") != null) return false;
          return finish(view, input, [{ ...match, from: base + match.from, to: base + match.to }], base + match.to);
        },
        handlePaste(view, event, slice) {
          if (!enabled() || view.composing || event.clipboardData?.files.length ||
            !event.clipboardData?.getData("text/plain").includes("$")) return false;
          const input = view.state.tr.replaceSelection(slice).setMeta("paste", true).setMeta("uiEvent", "paste");
          const ranges: { from: number; to: number }[] = [];
          input.mapping.maps.forEach(map => map.forEach((_from, _to, from, to) => {
            if (from < to) ranges.push({ from, to });
          }));
          const matches: Match[] = [];
          for (const range of ranges) {
            input.doc.nodesBetween(range.from, range.to, (node, pos) => {
              if (!node.isTextblock) return;
              if (node.type.spec.code) return false;
              const base = Math.max(pos + 1, range.from);
              const end = Math.min(pos + node.nodeSize - 1, range.to);
              if (end > base) matches.push(...delimitedMath(node.textBetween(base - pos - 1, end - pos - 1, "", NON_TEXT))
                .map(match => ({ ...match, from: base + match.from, to: base + match.to })));
              return false;
            });
          }
          return finish(view, input, matches);
        }
      }
    })];
  }
});
