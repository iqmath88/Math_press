import { readFramePlacement, type FramePlacement } from "./frameGeometry.ts";
export const academicFrameTemplates = [
  ["capsule", "شارة مستديرة"], ["semicircle", "نصف دائرة"], ["floating", "شارة عائمة"],
  ["dual", "خط مزدوج"], ["angular", "نهاية مائلة"], ["ribbon", "شريط أكاديمي"],
  ["minimal", "خط ونقطة"], ["signature", "توقيع ذهبي"], ["math", "هوية رياضية"],
  ["editorial", "تحريري حديث"], ["open", "إطار مفتوح"], ["economy", "اقتصادي للطباعة"]
] as const;

export const academicPalettes = [
  ["بنفسجي أكاديمي", "#7044a0", "#efaa25", "#eee5f6", "#51316f"],
  ["أزرق ملكي", "#204777", "#c4a15d", "#e5edf7", "#173553"],
  ["أخضر أكاديمي", "#206654", "#b8a063", "#e0f0e9", "#164738"],
  ["عنابي تحريري", "#80344e", "#d5aa78", "#f4e6eb", "#592638"],
  ["عاجي وذهبي", "#896621", "#bf9c4d", "#faf2df", "#4e3a11"],
  ["أزرق أكاديمي", "#315683", "#6292b8", "#edf5fd", "#254260"],
  ["رمادي أردوازي", "#4c5e73", "#8292a4", "#eff2f5", "#273747"],
  ["اقتصادي للطباعة", "#292929", "#bcbcbc", "#ffffff", "#191919"]
] as const;

export const academicColors = [
  ["line", "الخط"], ["dot", "النقطة"], ["surface", "خلفية الشارة"], ["cap", "النهاية الهندسية"],
  ["ink", "نص الشارة"], ["border", "الحدود الاختيارية"], ["detail", "العناصر الإضافية"]
] as const;
export const academicMeasures = [
  ["borderWidth", "سماكة الحدود", 0, 1, .05], ["height", "الحد الأدنى لارتفاع الشارة", 3, 14, .5],
  ["width", "الحد الأدنى لعرض الشارة", 0, 50, 1], ["radius", "استدارة الشارة", 0, 10, .5],
  ["capWidth", "عرض النهاية", 0, 12, .5], ["lineWidth", "سماكة الخط", .15, 1.5, .05],
  ["dotSize", "حجم النقطة", 0, 5, .25], ["gap", "المسافة بين العناصر", 0, 6, .25],
  ["padding", "حشوة النص", 1, 6, .25], ["inset", "الإزاحة من الهوامش", 0, 6, .25]
] as const;
export type AcademicTemplate = typeof academicFrameTemplates[number][0];
export type AcademicColors = Record<typeof academicColors[number][0], string>;
type AcademicMeasures = Record<typeof academicMeasures[number][0], number>;
export type AcademicBand = AcademicMeasures & {
  template: AcademicTemplate;
  colors: AcademicColors;
  opacity: number;
  mirrored: boolean;
  showLine: boolean;
  showDot: boolean;
  showBadge: boolean;
  lineStyle: "solid" | "dashed" | "dotted";
  lineLength: number;
  placement?: FramePlacement;
  logo?: string;
  qr?: { text: string; image: string };
};
export type AcademicFrame = { header: AcademicBand; footer: AcademicBand; scope: "all" | "first" | "odd" | "even" | "range"; from: number; to: number; linked: boolean };

export function paletteColors(palette: typeof academicPalettes[number]): AcademicColors {
  const [, main, accent, surface, ink] = palette;
  return { line: main, dot: main, surface, cap: accent, ink, border: main, detail: ink };
}

export function defaultAcademicFrame(): AcademicFrame {
  const band = {
    template: "capsule", colors: paletteColors(academicPalettes[0]), borderWidth: 0, height: 7, width: 0, radius: 5,
    capWidth: 5, lineWidth: .25, dotSize: 1.5, gap: 2, padding: 3, inset: 0, opacity: 1,
    mirrored: false, showLine: true, showDot: true, showBadge: true, lineStyle: "solid", lineLength: 100
  } as const;
  return { header: { ...band }, footer: { ...band, mirrored: true }, scope: "all", from: 1, to: 1, linked: true };
}

export function readAcademicFrame(value: unknown): AcademicFrame | undefined {
  if (!value || typeof value !== "object") return;
  const frame = value as AcademicFrame;
  if (!["all","first","odd","even","range"].includes(frame.scope) || typeof frame.linked !== "boolean" ||
      ![frame.from, frame.to].every(n => Number.isInteger(n) && n >= 1 && n <= 9999) || frame.from > frame.to) return;
  function readBand(band: AcademicBand) {
    if (!band || !academicFrameTemplates.some(([id]) => id === band.template) || !band.colors ||
        !academicColors.every(([key]) => typeof band.colors[key] === "string" && /^#[0-9a-f]{6}$/i.test(band.colors[key])) ||
        !academicMeasures.every(([key, , min, max]) => Number.isFinite(band[key]) && band[key] >= min && band[key] <= max) ||
        !Number.isFinite(band.opacity) || band.opacity < 0 || band.opacity > 1 ||
        (band.logo !== undefined && (typeof band.logo !== "string" || band.logo.length > 500_000 ||
          !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(band.logo))) ||
        (band.qr !== undefined && (!band.qr || typeof band.qr.text !== "string" || !band.qr.text.trim() ||
          band.qr.text.length > 240 || typeof band.qr.image !== "string" || band.qr.image.length > 100_000 ||
          !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(band.qr.image))) ||
        !Number.isFinite(band.lineLength) || band.lineLength < 10 || band.lineLength > 100 ||
        !["solid", "dashed", "dotted"].includes(band.lineStyle) ||
        ![band.mirrored,band.showLine,band.showDot,band.showBadge].every(flag => typeof flag === "boolean")) return;
    const placement = readFramePlacement(band.placement);
    if (band.placement !== undefined && !placement) return;
    const base = defaultAcademicFrame().header;
    return { ...base, ...Object.fromEntries(Object.keys(base).map(key => [key, band[key as keyof AcademicBand]])),
      ...(placement && { placement }),
      ...(band.logo && { logo: band.logo }),
      ...(band.qr && { qr: { text: band.qr.text, image: band.qr.image } }),
      colors: Object.fromEntries(academicColors.map(([key]) => [key, band.colors[key]])) as AcademicColors };
  }
  const header = readBand(frame.header), footer = readBand(frame.footer);
  return header && footer ? { header, footer, scope: frame.scope, from: frame.from, to: frame.to, linked: frame.linked } : undefined;
}

export function academicFrameOnPage(frame: AcademicFrame, page: number) {
  switch (frame.scope) {
    case "first": return page === 1;
    case "odd": return page % 2 === 1;
    case "even": return page % 2 === 0;
    case "range": return page >= frame.from && page <= frame.to;
    default: return true;
  }
}

export function decorateAcademicBand(container: HTMLElement, band: AcademicBand, group: "header" | "footer") {
  container.dataset.academicBand = band.template;
  container.dataset.academicGroup = group;
  if (band.mirrored) container.dataset.academicMirrored = "";
  if (!band.showBadge) container.dataset.academicPlain = "";
  for (const [key] of academicColors) container.style.setProperty(`--af-${key}`, band.colors[key]);
  for (const [key] of academicMeasures) container.style.setProperty(`--af-${key}`, `${band[key]}mm`);
  const rgb = band.colors.surface.slice(1).match(/../g)!.map(byte => parseInt(byte, 16));
  container.style.setProperty("--af-surface-mix", `rgba(${rgb.join(",")},${band.opacity})`);
  container.style.setProperty("--af-length", `${band.lineLength}%`);
  container.style.setProperty("--af-line-style", band.lineStyle);
  const rule = container.ownerDocument.createElement("span");
  rule.className = "academic-band-rule";
  rule.setAttribute("aria-hidden", "true");
  if (band.showLine) rule.dataset.line = "";
  if (band.showDot) {
    const dot = container.ownerDocument.createElement("span");
    dot.className = "academic-band-dot";
    if (band.template === "math") dot.textContent = "∑";
    rule.append(dot);
  }
  container.append(rule);
}
