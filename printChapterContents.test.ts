// @vitest-environment jsdom
import { expect, it } from "vitest";
import { insertPrintChapterContents } from "./printChapterContents";

it("uses final sheet order and numbering for chapter and lesson entries", () => {
  const target = document.createElement("div");
  const add = (title: string, lesson: string) => {
    const cover = document.createElement("section");
    cover.className = "print-sheet";
    cover.dataset.chapterTitle = title;
    const art = document.createElement("div");
    art.dataset.fixedRole = "chapter";
    cover.append(art);
    const sheet = document.createElement("section");
    sheet.className = "print-sheet";
    const body = document.createElement("div");
    body.className = "print-sheet-content";
    const heading = document.createElement("h2");
    heading.textContent = lesson;
    body.append(heading);
    sheet.append(body);
    target.append(cover, sheet);
    return [cover, sheet];
  };
  const first = add("الأول", "درس أ");
  const second = add("الثاني", "درس ب");
  const labels = () => [...target.querySelectorAll("li")].map(row => row.textContent);
  const labelPage = (page: number) => `·${page + 10}`;
  const options = { lessons: true, alignment: "center" as const };
  expect(insertPrintChapterContents(target, 240, labelPage, options)).toBe(1);
  expect(labels()).toEqual(["الأول·12", "درس أ·12", "الثاني·13", "درس ب·13"]);
  target.querySelector("[data-chapter-contents]")?.remove();
  target.replaceChildren(...second, ...first);
  expect(insertPrintChapterContents(target, 240, labelPage, options)).toBe(1);
  expect(labels()).toEqual(["الثاني·12", "درس ب·12", "الأول·13", "درس أ·13"]);
});
