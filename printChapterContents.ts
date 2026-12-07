import { numberedPrintSheets } from "./fixedPageRoles";

export const indexFonts = ["Amiri", "Cairo", "Noto Naskh Arabic"] as const;
export type PrintedIndexOptions = {
  lessons?: boolean;
  font?: typeof indexFonts[number];
  size?: number;
  alignment?: "start" | "center" | "end";
  spacing?: number;
};

export function printedLessonHeadings(sheet: HTMLElement) {
  return [...sheet.querySelectorAll(".print-sheet-content > :is(h2,h3)")]
    .map(heading => heading.textContent?.trim() ?? "").filter(Boolean);
}

export function insertPrintChapterContents(target: HTMLElement, size: number,
  labelPage: (page: number, total: number) => string, options: PrintedIndexOptions = {}, labelSheet?: (sheet: HTMLElement, frontCount: number) => string | undefined) {
  const bodySheets = [...target.querySelectorAll<HTMLElement>(".print-sheet")];
  const numbered = new Set(numberedPrintSheets(bodySheets));
  let logical = 0;
  const entries: { title: string; number: number | null; lesson?: boolean; sheet?: HTMLElement }[] = [];
  let active: typeof entries[number] | undefined;
  for (const sheet of bodySheets) {
    if (sheet.querySelector('[data-fixed-role="chapter"]')) {
      active = { title: sheet.dataset.chapterTitle || "فصل", number: null };
      entries.push(active);
    } else if (sheet.querySelector('[data-fixed-role="back"]')) {
      active = undefined;
    }
    if (!numbered.has(sheet)) continue;
    logical++;
    if (active && active.number === null) { active.number = logical; active.sheet = sheet; }
    if (active && options.lessons) {
      for (const title of printedLessonHeadings(sheet)) entries.push({ title, number: logical, lesson: true, sheet });
    }
  }
  if (!entries.length || !bodySheets[0]) return 0;
  // Allocate a conservative fixed row budget so page numbers cannot repaginate the index.
  const fontSize = Math.min(20, Math.max(10, options.size ?? 12));
  const spacing = Math.min(5, Math.max(0, options.spacing ?? 1));
  const rowsPerSheet = Math.max(1, Math.floor((size - 26) / Math.max(20, fontSize * .7 + spacing + 7)));
  const count = Math.ceil(entries.length / rowsPerSheet);
  for (let index = 0; index < count; index++) {
    const sheet = document.createElement("section");
    sheet.className = "print-sheet";
    sheet.dataset.chapterContents = "";
    const header = document.createElement("header");
    header.className = "paper-header";
    const body = document.createElement("div");
    body.className = "print-sheet-content";
    const title = document.createElement("h2");
    title.textContent = index ? "فهرس الفصول · تابع" : "فهرس الفصول";
    const list = document.createElement("ol");
    list.className = "print-chapter-contents";
    if (options.font) list.style.fontFamily = options.font;
    list.style.fontSize = `${fontSize}pt`;
    list.style.setProperty("--index-row-spacing", `${spacing}mm`);
    list.style.setProperty("--index-title-alignment", options.alignment ?? "start");
    for (const entry of entries.slice(index * rowsPerSheet, (index + 1) * rowsPerSheet)) {
      const row = document.createElement("li");
      if (entry.lesson) row.dataset.indexLesson = "";
      const label = document.createElement("span");
      label.textContent = entry.title;
      const number = document.createElement("bdi");
      number.textContent = entry.number === null ? "—" : (entry.sheet && labelSheet?.(entry.sheet, count)) ?? labelPage(entry.number + count, numbered.size + count);
      row.append(label, number);
      list.append(row);
    }
    body.append(title, list);
    const footer = document.createElement("footer");
    footer.className = "pg-footer";
    const page = document.createElement("span");
    page.className = "pg-footer-num";
    footer.append(page);
    sheet.append(header, body, footer);
    target.insertBefore(sheet, bodySheets[0]);
  }
  return count;
}
