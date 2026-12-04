export const fixedPageRoles = {
  design: "صفحة تصميم",
  front: "غلاف أمامي",
  back: "غلاف خلفي",
  chapter: "غلاف فصل",
  introduction: "مقدمة",
  poster: "ملصق تعليمي",
  blank: "صفحة فارغة",
  divider: "فاصل"
} as const;
export type FixedPageRole = keyof typeof fixedPageRoles;
export const isFixedPageRole = (value: unknown): value is FixedPageRole =>
  typeof value === "string" && Object.hasOwn(fixedPageRoles, value);

export function numberedPrintSheets(sheets: HTMLElement[]) {
  return sheets.filter(sheet => !sheet.querySelector('[data-fixed-role="front"], [data-fixed-role="back"], [data-fixed-role="chapter"]'));
}
