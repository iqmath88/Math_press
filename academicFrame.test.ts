import { expect, it } from "vitest";
import { academicFrameOnPage, academicFrameTemplates, academicPalettes, defaultAcademicFrame, readAcademicFrame } from "./academicFrame";
import { defaultFurniture, readPageFurniture } from "./pageFurniture";

it("retains the colored borderless default and independent bands", () => {
  const frame = defaultAcademicFrame();
  expect(academicFrameTemplates).toHaveLength(12);
  expect(academicPalettes).toHaveLength(8);
  expect(frame.header).toMatchObject({ borderWidth: 0, template: "capsule", colors: { surface: "#eee5f6", cap: "#efaa25" } });
  const custom = { ...frame, footer: { ...frame.footer, borderWidth: .4, template: "dual" as const }, linked: false };
  expect(readPageFurniture({ ...defaultFurniture, preset: "academic-frame", academic: custom })?.academic).toEqual(custom);
  expect(readPageFurniture({ ...defaultFurniture, preset: "academic-frame" })).toBeUndefined();
  expect(readAcademicFrame({ ...frame, header: { ...frame.header, colors: { ...frame.header.colors, line: "url(x)" } } })).toBeUndefined();
});

it("filters physical page scopes without changing pagination", () => {
  const frame = defaultAcademicFrame();
  expect([1,2,3,4].filter(page => academicFrameOnPage({ ...frame, scope:"even" }, page))).toEqual([2,4]);
  expect([1,2,3,4].filter(page => academicFrameOnPage({ ...frame, scope:"range", from:2, to:3 }, page))).toEqual([2,3]);
});

it("keeps dynamic fields scoped to known tokens and substitutes document text literally", async () => {
  const { resolveFurnitureFields } = await import("./furnitureFields");
  expect(resolveFurnitureFields("{{title}} · {{page}}/{{total}} · {{unknown}}", { title: "<b>عنوان</b>", page: 2, total: 7 }))
    .toBe("<b>عنوان</b> · 2/7 · {{unknown}}");
});
