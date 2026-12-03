import { Extension } from "@tiptap/core";

type Alignment = "left" | "center" | "right" | "full";
export type IllustrationStyle = { align?: Alignment; percent?: number; gap?: number };

export function readIllustrationStyle(raw: unknown): IllustrationStyle | null {
  if (!raw || typeof raw !== "object") return null;
  const {align,percent,gap} = raw as Record<string,unknown>;
  const validAlign = align === "left" || align === "center" || align === "right" || align === "full";
  if (align !== undefined && !validAlign) return null;
  if (percent !== undefined && (typeof percent !== "number" || !Number.isFinite(percent) || percent < 10 || percent > 100)) return null;
  if (gap !== undefined && (typeof gap !== "number" || !Number.isFinite(gap) || gap < 0 || gap > 32)) return null;
  return {
    ...(validAlign ? {align} : {}),
    ...(typeof percent === "number" ? {percent} : {}),
    ...(typeof gap === "number" ? {gap} : {}),
  };
}

export function positionIllustration(element: HTMLElement, raw: unknown, fallbackWidth: string) {
  const style = readIllustrationStyle(raw);
  element.style.width = style?.align === "full" ? "100%" : style?.percent ? style.percent + "%" : fallbackWidth;
  element.style.marginLeft = style?.align ? (style.align === "left" ? "0" : "auto") : "";
  element.style.marginRight = style?.align ? (style.align === "right" ? "0" : "auto") : "";
  element.style.marginBlock = style?.gap === undefined ? "" : style.gap + "px";
}

export function illustrationAfterResize(raw: unknown) {
  const style = readIllustrationStyle(raw);
  if (!style) return null;
  const {align,gap} = style;
  return align && align !== "full" || gap !== undefined
    ? { ...(align && align !== "full" ? {align} : {}), ...(gap === undefined ? {} : {gap}) }
    : null;
}

export const IllustrationStyleAttributes = Extension.create({
  name:"illustrationStyleAttributes",
  addGlobalAttributes() {
    return [{types:["graph","studioShape","inkDrawing"], attributes:{
      illustrationStyle:{
        default:null,
        parseHTML: element=>{
          try { return readIllustrationStyle(JSON.parse(element.dataset.illustrationStyle ?? "null")); }
          catch { return null; }
        },
        renderHTML: attrs=>attrs.illustrationStyle ? {"data-illustration-style":JSON.stringify(attrs.illustrationStyle)} : {},
      },
    }}];
  },
});
