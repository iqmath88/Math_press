import { expect, it } from "vitest";
import { Schema, type Node } from "@tiptap/pm/model";
import { chapterRanges, swapAdjacentChapters } from "./chapterRanges";

const schema = new Schema({ nodes: {
  doc: { content: "block+" },
  paragraph: { group: "block", content: "text*" },
  fixedPage: { group: "block", atom: true, attrs: { id: {}, role: {}, title: { default: null } } },
  text: {}
} });
const paragraph = (text: string) => schema.node("paragraph", null, schema.text(text));
const fixed = (id: string, role: string) => schema.node("fixedPage", { id, role });
const signature = (doc: Node) => {
  const values: string[] = [];
  doc.forEach(node => values.push(node.attrs.id ?? node.textContent));
  return values;
};

it("moves complete top-level chapters without moving the preface or back cover", () => {
  const source = schema.node("doc", null, [
    paragraph("المقدمة"), fixed("a", "chapter"), paragraph("التفاضل"), fixed("figure", "design"),
    fixed("b", "chapter"), paragraph("التكامل"), fixed("back", "back")
  ]);
  const ranges = chapterRanges(source);
  expect(ranges.map(chapter => chapter.id)).toEqual(["a", "b"]);
  const move = swapAdjacentChapters(source, "a", "b");
  expect(move).not.toBeNull();
  if (!move) return;
  const result = source.copy(source.content.cut(0, move.from).append(move.content).append(source.content.cut(move.to)));
  expect(signature(result)).toEqual(["المقدمة", "b", "التكامل", "a", "التفاضل", "figure", "back"]);
  expect(signature(source)).toEqual(["المقدمة", "a", "التفاضل", "figure", "b", "التكامل", "back"]);
  expect(swapAdjacentChapters(source, "a", "back")).toBeNull();
});
