import { numberedPrintSheets } from "./fixedPageRoles";

export function insertPrintChapterContents(target: HTMLElement, size: number, numberStart = 1) {
  const bodySheets = [...target.querySelectorAll<HTMLElement>(".print-sheet")];
  const numbered = new Set(numberedPrintSheets(bodySheets));
  let logical = 0;
  const entries: { title: string; number: number | null }[] = [];
  let active: typeof entries[number] | undefined;
  for (const sheet of bodySheets) {
    if (sheet.querySelector('[data-fixed-role="chapter"]')) {
      active = { title: sheet.dataset.chapterTitle || "فصل", number: null };
      entries.push(active);
    } else if (sheet.querySelector('[data-fixed-role="back"]')) {
      active = undefined;
    }
    if (numbered.has(sheet)) {
      logical++;
      if (active && active.number === null) active.number = logical;
    }
  }
  if (!entries.length || !bodySheets[0]) return 0;
  // Allocate a conservative fixed row budget so page numbers cannot repaginate the index.
  const rowsPerSheet = Math.max(1, Math.floor((size - 26) / 20));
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
    for (const entry of entries.slice(index * rowsPerSheet, (index + 1) * rowsPerSheet)) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = entry.title;
      const number = document.createElement("bdi");
      number.textContent = entry.number === null ? "—" : String(entry.number + count + numberStart - 1);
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
