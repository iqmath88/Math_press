export const furnitureZones = [
  ["headerLead", "يمين الرأس"], ["headerCenter", "وسط الرأس"], ["headerEnd", "يسار الرأس"],
  ["footerLead", "يمين التذييل"], ["footerCenter", "وسط التذييل"], ["footerEnd", "يسار التذييل"],
  ["pageNumber", "رقم الصفحة"]
] as const;

export const furnitureFonts = ["Amiri", "Cairo", "Noto Naskh Arabic", "IBM Plex Sans Arabic", "Source Serif 4", "Tajawal", "Noto Sans Arabic", "Inter", "Source Sans 3"] as const;
export type FurnitureZone = typeof furnitureZones[number][0];
type FurnitureFont = typeof furnitureFonts[number];
export type FurnitureTextFormat = { font?: FurnitureFont; size?: number; color?: string; bold?: boolean };
export type FurnitureTypography = Partial<Record<FurnitureZone, FurnitureTextFormat>>;

export function readFurnitureTypography(input: unknown): FurnitureTypography | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const output: FurnitureTypography = {};
  for (const [key, value] of Object.entries(input)) {
    if (!furnitureZones.some(([zone]) => zone === key) || !value || typeof value !== "object" || Array.isArray(value)) return;
    const { font, size, color, bold } = value as FurnitureTextFormat;
    if ((font !== undefined && !furnitureFonts.includes(font)) ||
        (size !== undefined && (typeof size !== "number" || !Number.isFinite(size) || size < 6 || size > 96)) ||
        (color !== undefined && (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color))) ||
        (bold !== undefined && typeof bold !== "boolean")) return;
    output[key as FurnitureZone] = {
      ...(font && { font }), ...(size !== undefined && { size }),
      ...(color && { color }), ...(bold !== undefined && { bold })
    };
  }
  return output;
}

export function furnitureTextStyle(format: FurnitureTextFormat | undefined) {
  if (!format) return undefined;
  const { font, size, bold, color } = format;
  return {
    ...(font && { fontFamily: `"${font}", "Noto Naskh Arabic", serif` }),
    ...(size !== undefined && { fontSize: `${size}pt` }),
    ...(color && { color }),
    ...(bold !== undefined && { fontWeight: bold ? 700 : 400 })
  };
}
