import { Extension, type JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, type Transaction } from "@tiptap/pm/state";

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

export const WesternNumerals = Extension.create({
  name: "westernNumerals",
  addProseMirrorPlugins() {
    return [new Plugin({ props: {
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
