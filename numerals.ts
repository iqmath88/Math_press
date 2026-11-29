import { Extension, type JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export function westernDigits(text: string) {
  return text.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit => String(digit.charCodeAt(0) & 0xf));
}

const fields: Record<string, string[]> = {
  mathInline: ["latex"], mathBlock: ["latex"], educationBlock: ["title", "exampleNumber"],
  studioShape: ["label", "dimension", "pointNames"], image: ["title", "caption"],
  examQuestion: ["title", "points"], examPart: ["title", "points"],
};

function normalizedAttrs(type: string, attrs: Record<string, unknown>) {
  let patch: Record<string, unknown> | undefined;
  for (const key of fields[type] ?? []) {
    const value = attrs[key];
    if (typeof value !== "string") continue;
    const next = westernDigits(value);
    if (next !== value) (patch ??= {})[key] = next;
  }
  if (type === "graph" && attrs.spec && typeof attrs.spec === "object") {
    const spec = attrs.spec as Record<string, unknown>;
    const caption = typeof spec.caption === "string" ? westernDigits(spec.caption) : spec.caption;
    const items = Array.isArray(spec.items) ? spec.items.map(item => {
      if (!item || typeof item !== "object") return item;
      const next = { ...item };
      for (const name of ["expr", "from", "to", "label", "pts", "radius", "text"]) {
        if (typeof item[name] === "string") next[name] = westernDigits(item[name]);
      }
      return next;
    }) : spec.items;
    if (caption !== spec.caption || JSON.stringify(items) !== JSON.stringify(spec.items))
      (patch ??= {}).spec = { ...spec, caption, items };
  }
  return patch ? { ...attrs, ...patch } : null;
}

export function normalizeNewContent(node: JSONContent): JSONContent {
  return {
    ...node,
    ...(node.text === undefined ? {} : { text: westernDigits(node.text) }),
    ...(node.attrs ? { attrs: normalizedAttrs(node.type ?? "", node.attrs) ?? node.attrs } : {}),
    ...(node.content ? { content: node.content.map(normalizeNewContent) } : {}),
  };
}

function normalizeNode(node: PMNode): PMNode {
  if (node.isText) {
    const text = westernDigits(node.text!);
    return text === node.text ? node : node.type.schema.text(text, node.marks);
  }
  const children: PMNode[] = [];
  let changed = false;
  node.forEach(child => {
    const next = normalizeNode(child);
    changed ||= child !== next;
    children.push(next);
  });
  const attrs = normalizedAttrs(node.type.name, node.attrs);
  if (!changed && !attrs) return node;
  return node.type.create(attrs ?? node.attrs, changed ? Fragment.fromArray(children) : node.content, node.marks);
}

export function normalizeDocumentNumbers(tr: Transaction) {
  tr.doc.descendants((node, pos) => {
    if (node.isText) {
      const text = westernDigits(node.text!);
      if (text !== node.text) tr.replaceWith(pos, pos + node.nodeSize, node.type.schema.text(text, node.marks));
    } else {
      const attrs = normalizedAttrs(node.type.name, node.attrs);
      if (attrs) tr.setNodeMarkup(pos, undefined, attrs);
    }
  });
  return closeHistory(tr);
}

// Keep an LTR run for notation whose punctuation is significant in RTL prose.
const numericRun = /(?<![\p{L}\p{Nd}])(?:[\[(][−+\-]?\d+(?:\.\d+)?\s*[,،]\s*[−+\-]?\d+(?:\.\d+)?[\])]|[−+\-]\d+(?:\.\d+)?|\d{4}[–-]\d{4}|\d+(?:\.\d+)?[ \u00a0]+(?:cm|mm|km|m|px|kg|g)[²³]?)(?![\p{L}\p{Nd}])/gu;

function isolateNumbers(doc: PMNode, from: number, to: number) {
  const decorations: Decoration[] = [];
  if (from === to) return decorations;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.text) return;
    for (const match of node.text.matchAll(numericRun)) {
      const start = pos + match.index!;
      decorations.push(Decoration.inline(start, start + match[0].length,
        { nodeName: "bdi", dir: "ltr", class: "western-number-run" }));
    }
  });
  return decorations;
}

function updateIsolation(tr: Transaction, previous: DecorationSet) {
  if (!tr.docChanged) return previous;
  let decorations = previous.map(tr.mapping, tr.doc);
  const ranges: { from: number; to: number }[] = [];
  tr.mapping.maps.forEach((map, index) => map.forEach((_oldFrom, _oldTo, start, end) => {
    const rest = tr.mapping.slice(index + 1);
    const $start = tr.doc.resolve(rest.map(start, -1));
    const $end = tr.doc.resolve(rest.map(end, 1));
    const from = $start.parent.isTextblock ? $start.start() : $start.pos;
    const to = $end.parent.isTextblock ? $end.end() : $end.pos;
    if (from < to) ranges.push({ from, to });
  }));
  const merged: typeof ranges = [];
  for (const range of ranges.sort((a, b) => a.from - b.from)) {
    const tail = merged.at(-1);
    if (tail && range.from <= tail.to) tail.to = Math.max(tail.to, range.to);
    else merged.push(range);
  }
  for (const { from, to } of merged) {
    decorations = decorations.remove(decorations.find(from, to).filter(item => item.from < to && item.to > from));
    decorations = decorations.add(tr.doc, isolateNumbers(tr.doc, from, to));
  }
  return decorations;
}

export const WesternNumerals = Extension.create({
  name: "westernNumerals",
  addProseMirrorPlugins() {
    return [new Plugin<DecorationSet>({
      state: {
        init: (_, state) => DecorationSet.create(state.doc, isolateNumbers(state.doc, 0, state.doc.content.size)),
        apply: updateIsolation,
      },
      props: {
      decorations(state) { return this.getState(state); },
      handleTextInput(view, from, to, text, defaultInput) {
        const normalized = westernDigits(text);
        if (normalized === text || view.composing) return false;
        const input = defaultInput();
        if (input.getMeta("composition") != null) return false;
        view.dispatch(view.state.tr.insertText(normalized, from, to).scrollIntoView());
        return true;
      },
      transformPasted(slice) {
        const nodes: PMNode[] = [];
        let changed = false;
        slice.content.forEach(node => {
          const next = normalizeNode(node);
          changed ||= node !== next;
          nodes.push(next);
        });
        return changed ? new Slice(Fragment.fromArray(nodes), slice.openStart, slice.openEnd) : slice;
      },
    } })];
  },
});
