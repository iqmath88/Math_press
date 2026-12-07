import { expect, it } from "vitest";
import { resolveFurnitureFields } from "./furnitureFields";

it("resolves the active chapter without changing the document title or page fields", () => {
  expect(resolveFurnitureFields("{{title}} · {{chapter}} · {{page}}/{{total}}",
    { title: "الرياضيات", chapter: "التكامل", page: 3, total: 7 }))
    .toBe("الرياضيات · التكامل · 3/7");
  expect(resolveFurnitureFields("{{chapter}}", { page: 1 })).toBe("");
});

it("resolves lesson and chapter-number placeholders without interpreting markup", () => {
  expect(resolveFurnitureFields("{{chapterNumber}} · {{lesson}} · {{chapter}}", {
    page: 9, chapterNumber: 2, chapter: "التكامل", lesson: "<درس>"
  })).toBe("2 · <درس> · التكامل");
});
