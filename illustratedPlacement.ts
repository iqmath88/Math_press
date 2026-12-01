import { Fragment, type Node } from "@tiptap/pm/model";
import { canSplit } from "@tiptap/pm/transform";
import { NodeSelection, Selection, type EditorState, type Transaction } from "@tiptap/pm/state";

export function insertIllustration(state: EditorState, selection: Selection, node: Node): Transaction | null {
  const { $from, $to } = selection;
  let section = $from.depth;
  while (section > 0 && $from.node(section).type.name !== "educationBlock") section--;
  const tr = state.tr;
  if (selection instanceof NodeSelection && selection.node.type.name === "educationBlock") {
    if (!selection.node.canReplaceWith(0,0,node.type)) return null;
    const target = selection.from+1;
    tr.insert(target,node);
    return tr.setSelection(NodeSelection.create(tr.doc,target)).scrollIntoView();
  }
  if (!section) return selection instanceof NodeSelection
    ? tr.insert(selection.to, node).scrollIntoView()
    : tr.setSelection(selection).replaceSelectionWith(node, false).scrollIntoView();
  if ($to.depth < section || $to.start(section) !== $from.start(section)) return null;

  let depth = $from.depth;
  let pos = selection instanceof NodeSelection ? selection.to : selection.from;
  if ($from.parent.isTextblock) {
    depth--;
    if ($from.parentOffset === 0) pos = $from.before();
    else if ($from.parentOffset === $from.parent.content.size) pos = $from.after();
    else if (canSplit(tr.doc, pos) && $from.node(depth).canReplaceWith($from.indexAfter(depth), $from.indexAfter(depth), node.type)) {
      tr.split(pos);
      pos++;
    } else pos = $from.after();
  }
  while (depth >= section) {
    const $pos = tr.doc.resolve(pos);
    if ($pos.parent.canReplace($pos.index(), $pos.index(), Fragment.from(node))) {
      tr.insert(pos, node);
      return tr.setSelection(NodeSelection.create(tr.doc, pos)).scrollIntoView();
    }
    pos = $pos.after(depth);
    depth--;
  }
  return null;
}

const isIllustration = (selection: Selection): selection is NodeSelection =>
  selection instanceof NodeSelection && ["graph", "image", "studioShape", "inkDrawing"].includes(selection.node.type.name);

function moveTo(state: EditorState, selection: NodeSelection, destination: number) {
  const tr = state.tr;
  if (selection.$from.parent.childCount === 1)
    tr.replaceWith(selection.from, selection.to, state.schema.nodes.paragraph.create());
  else tr.delete(selection.from, selection.to);
  const target = tr.mapping.map(destination);
  tr.insert(target, selection.node);
  return tr.setSelection(NodeSelection.create(tr.doc, target)).scrollIntoView();
}

export function moveIllustrationToColumn(state: EditorState, direction: -1 | 1): Transaction | null {
  const { selection } = state;
  if (!isIllustration(selection)) return null;
  const $pos = selection.$from;
  for (let depth = $pos.depth; depth > 0; depth--) {
    if ($pos.node(depth).type.name !== "column") continue;
    const row = $pos.node(depth - 1);
    const next = $pos.index(depth - 1) + direction;
    if (next < 0 || next >= row.childCount) return null;
    let destination = $pos.start(depth - 1) + 1;
    for (let i = 0; i < next; i++) destination += row.child(i).nodeSize;
    return moveTo(state,selection,destination);
  }
  return null;
}

export function moveIllustrationToSection(state: EditorState, direction: -1 | 1): Transaction | null {
  const { selection } = state;
  if (!isIllustration(selection)) return null;
  const $pos = selection.$from;
  for (let depth = $pos.depth; depth > 1; depth--) {
    if ($pos.node(depth).type.name !== "educationBlock" || $pos.node(depth - 1).type.name !== "educationBlock") continue;
    const parent = $pos.node(depth - 1);
    const next = $pos.index(depth - 1) + direction;
    if (next < 0 || next >= parent.childCount || parent.child(next).type.name !== "educationBlock") return null;
    let destination = $pos.start(depth - 1) + 1;
    for (let i = 0; i < next; i++) destination += parent.child(i).nodeSize;
    return moveTo(state,selection,destination);
  }
  return null;
}
