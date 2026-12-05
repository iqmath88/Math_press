import { Fragment, type Node } from "@tiptap/pm/model";

export type ChapterRange = { id: string; title: string; from: number; to: number };

export function chapterRanges(doc: Node): ChapterRange[] {
  const chapters: ChapterRange[] = [];
  let active: ChapterRange | undefined;
  doc.forEach((node, from) => {
    if (node.type.name !== "fixedPage") return;
    const { role, id, title } = node.attrs;
    if (role !== "chapter" && role !== "back") return;
    if (active) active.to = from;
    active = undefined;
    if (role === "chapter") {
      active = { id, title: title || `الفصل ${chapters.length + 1}`, from, to: doc.content.size };
      chapters.push(active);
    }
  });
  return chapters;
}

export function swapAdjacentChapters(doc: Node, firstId: string, secondId: string) {
  const ranges = chapterRanges(doc);
  const a = ranges.findIndex(chapter => chapter.id === firstId);
  const b = ranges.findIndex(chapter => chapter.id === secondId);
  if (a < 0 || b < 0 || Math.abs(a - b) !== 1) return null;
  const first = ranges[Math.min(a, b)], second = ranges[Math.max(a, b)];
  if (first.to !== second.from) return null;
  const leading = doc.slice(first.from, first.to).content;
  const trailing = doc.slice(second.from, second.to).content;
  return { from: first.from, to: second.to, content: Fragment.empty.append(trailing).append(leading) };
}
