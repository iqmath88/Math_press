import { expect, it } from "vitest";
import { defaultFurniture, pageNumber, readPageFurniture } from "./pageFurniture";
import { footerTemplates, headerTemplates, studioFurniturePreset } from "./pageFurnitureTemplates";

it("validates each independently selected page furniture template and preserves legacy presets", () => {
  expect(headerTemplates).toHaveLength(24);
  expect(footerTemplates).toHaveLength(24);
  for (const [id] of headerTemplates) {
    const preset = studioFurniturePreset(id);
    expect(readPageFurniture({ ...defaultFurniture, preset })?.preset).toBe(preset);
  }
  for (const [id] of footerTemplates) {
    const preset = studioFurniturePreset(undefined, id);
    expect(readPageFurniture({ ...defaultFurniture, preset })?.preset).toBe(preset);
  }
  expect(readPageFurniture({ ...defaultFurniture, preset: "studio:invalid:circle-number" })).toBeUndefined();
  expect(readPageFurniture({ ...defaultFurniture, preset: "academic" })?.preset).toBe("academic");
});

it("keeps page badges compact while respecting the starting number and chosen digits", () => {
  const preset = studioFurniturePreset("navy-gold", "circle-number");
  expect(pageNumber(2, 4, { ...defaultFurniture, preset, numberStart: 9, arabicDigits: true })).toBe("١٠");
  expect(pageNumber(2, 4)).toBe("صفحة 2 من 4");
});

it("round-trips independent header and page-number typography safely", () => {
  const preset = studioFurniturePreset("navy-gold", "circle-number");
  const typography = {
    headerCenter: { font: "IBM Plex Sans Arabic", size: 14.5, bold: true },
    pageNumber: { font: "Source Serif 4", color: "#123456" }
  };
  expect(readPageFurniture({ ...defaultFurniture, preset, typography })?.typography).toEqual(typography);
  expect(readPageFurniture({ ...defaultFurniture, preset: "academic", typography })).toBeUndefined();
  expect(readPageFurniture({ ...defaultFurniture, preset, typography: { headerCenter: { size: 97 } } })).toBeUndefined();
  expect(readPageFurniture({ ...defaultFurniture, preset, typography: { pageNumber: { color: "url(a)" } } })).toBeUndefined();
});

it("renders explicit numbering formats and can suppress the first number", () => {
  const preset = studioFurniturePreset("navy-gold", "circle-number");
  const using = (numbering: NonNullable<ReturnType<typeof readPageFurniture>>["numbering"]) =>
    ({ ...defaultFurniture, preset, numberStart: 8, numbering });
  expect(pageNumber(1, 3, using({ format: "roman", hideFirst: true }))).toBe("");
  expect(pageNumber(2, 3, using({ format: "roman", hideFirst: true }))).toBe("IX");
  expect(pageNumber(2, 3, using({ format: "arabic-indic" }))).toBe("٩");
  expect(pageNumber(2, 3, using({ format: "fraction" }))).toBe("9 / 10");
  expect(pageNumber(2, 3, using({ format: "prefix", prefix: "ورقة" }))).toBe("ورقة 9");
});
