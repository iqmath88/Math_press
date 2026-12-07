// @vitest-environment jsdom
import { expect, it } from "vitest";
import { chapterSheetNumbers, readChapterPublishing } from "./chapterPublishing";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";

it("protects chapter-only publication settings from older readers", () => {
  const chapterPublishing = { header: "{{chapter}}", footer: "{{page}}", identity: "emerald", start: 7 };
  const content = { type: "doc", content: [{ type: "fixedPage", attrs: { role: "chapter", chapterPublishing } }] };
  const old = { ...createDocument("test"), schemaVersion: 15 as const, content };
  expect(parseDocument(old)).toBeNull();
  const updated = protectEducationalDocument(old);
  expect(updated.schemaVersion).toBe(16);
  expect(parseDocument(updated)?.content).toEqual(content);
  expect(readChapterPublishing({ start: 0 })).toBeNull();
  expect(readChapterPublishing({ linked: "yes" })).toBeNull();
});

it("continues a linked series and keeps independent starts stable when an index is added", () => {
  const [first, linked, next, flowing] = Array.from({ length: 4 }, () => document.createElement("section"));
  Object.assign(first.dataset, { chapterSeries: "one", chapterStart: "7" });
  Object.assign(linked.dataset, first.dataset);
  Object.assign(next.dataset, { chapterSeries: "two", chapterStart: "20" });
  const result = chapterSheetNumbers([first, linked, next, flowing], undefined, 2);
  expect([...result.values()].map(value => value.page)).toEqual([7, 8, 20, 6]);
});
