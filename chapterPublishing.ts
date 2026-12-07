import { designs } from "./creativeDesign";
import { numberedPrintSheets } from "./fixedPageRoles";
import { defaultFurniture, pageNumber, type PageFurniture } from "./pageFurniture";

export type ChapterPublishing = {
  linked?: boolean;
  header?: string;
  footer?: string;
  identity?: string;
  start?: number;
};

export function readChapterPublishing(value: unknown): ChapterPublishing | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const settings = value as ChapterPublishing;
  if (Object.keys(settings).some(key => !["linked", "header", "footer", "identity", "start"].includes(key)) ||
      (settings.linked !== undefined && typeof settings.linked !== "boolean") ||
      [settings.header, settings.footer].some(text => text !== undefined && (typeof text !== "string" || text.length > 240)) ||
      (settings.identity !== undefined && !designs.some(([id]) => id === settings.identity)) ||
      (settings.start !== undefined && (!Number.isInteger(settings.start) || settings.start < 1 || settings.start > 9999))) return null;
  return settings;
}

export function chapterSheetNumbers(sheets: HTMLElement[], furniture?: PageFurniture, frontCount = 0) {
  const numbered = numberedPrintSheets(sheets);
  const counts = new Map<string, number>();
  for (const sheet of numbered) {
    const key = sheet.dataset.chapterSeries;
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const progress = new Map<string, number>();
  return new Map(numbered.map((sheet, index) => {
    const key = sheet.dataset.chapterSeries;
    if (!key) return [sheet, {
      page: index + 1 + frontCount, total: numbered.length + frontCount,
      label: pageNumber(index + 1 + frontCount, numbered.length + frontCount, furniture)
    }] as const;
    const within = (progress.get(key) ?? 0) + 1;
    progress.set(key, within);
    const numberStart = Number(sheet.dataset.chapterStart);
    const total = counts.get(key) ?? within;
    return [sheet, { page: within + numberStart - 1, total: total + numberStart - 1,
      label: pageNumber(within, total, { ...(furniture ?? defaultFurniture), numberStart }) }] as const;
  }));
}
