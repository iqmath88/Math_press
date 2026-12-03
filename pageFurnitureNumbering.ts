export const pageNumberFormats = [
  ["decimal", "1، 2، 3"], ["arabic-indic", "١، ٢، ٣"], ["roman", "I، II، III"],
  ["alphabetic", "أ، ب، ج"], ["page", "صفحة 1"], ["page-total", "صفحة 1 من 100"],
  ["fraction", "1 / 100"], ["prefix", "بادئة مخصصة"]
] as const;

export type PageNumbering = {
  format?: typeof pageNumberFormats[number][0];
  prefix?: string;
  hideFirst?: boolean;
};

export function readPageNumbering(value: unknown): PageNumbering | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const { format, prefix, hideFirst } = value as PageNumbering;
  if ((format !== undefined && !pageNumberFormats.some(([id]) => id === format)) ||
      (prefix !== undefined && (typeof prefix !== "string" || prefix.length > 30)) ||
      (hideFirst !== undefined && typeof hideFirst !== "boolean")) return;
  return { ...(format && { format }), ...(prefix !== undefined && { prefix }), ...(hideFirst !== undefined && { hideFirst }) };
}

export function pageNumberLabel(page: number, total: number, settings: PageNumbering) {
  switch (settings.format) {
    case "decimal": return String(page);
    case "arabic-indic": return String(page).replace(/[0-9]/g, digit => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
    case "roman": {
      const symbols = [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],
        [40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]] as const;
      let label = "";
      for (const [value, symbol] of symbols) {
        label += symbol.repeat(Math.floor(page / value));
        page %= value;
      }
      return label;
    }
    case "alphabetic": {
      const letters = "أ ب ج د هـ و ز ح ط ي ك ل م ن س ع ف ص ق ر ش ت ث خ ذ ض ظ غ".split(" ");
      let label = "";
      while (page > 0) {
        page--;
        label = letters[page % letters.length] + label;
        page = Math.floor(page / letters.length);
      }
      return label;
    }
    case "page": return `صفحة ${page}`;
    case "fraction": return `${page} / ${total}`;
    case "prefix": return [settings.prefix, page].filter(Boolean).join(" ");
    case "page-total":
    default: return `صفحة ${page} من ${total}`;
  }
}
