import { readChapterPublishing } from "./chapterPublishing";
import { isBoxPaginationMode, isContinuationMode } from "./boxPagination";
import { isFixedPageRole } from "./fixedPageRoles";
import { readFreeLayout } from "./freeLayout";
import { boxGeometryFields, readBoxGeometry, readBoxWidth } from "./boxStudio";
import {readColumnWidths} from "./layoutStudio";
import { readIllustrationStyle } from "./illustrationStyle";
import { validInk } from "./InkDrawing";
import { getSchema, type JSONContent } from "@tiptap/core";
import { buildExtensions } from "./extensions";

export const MAX_IMPORT_BYTES = 32 * 1024 * 1024;
const excludedKeys = new Set(["__proto__", "constructor", "prototype"]);
const imageSource = /^(?:https?:\/\/[^\s]+|data:image\/(?:png|jpe?g|gif|webp|bmp|svg\+xml);base64,[a-z\d+/]+=*)$/i;
const cssColor = /^(?:#[a-f\d]{3,8}|rgba?\([\d.,%\s]+\)|hsla?\([\d.,%\s]+\)|[a-z]+)$/i;

let schema: ReturnType<typeof getSchema> | undefined;

// Compare supplied values only: defaults added by the editor are harmless.
export function preservesSuppliedContent(original: unknown, normalized: unknown): boolean {
  if (original === normalized) return true;
  if (Array.isArray(original)) return Array.isArray(normalized) && original.length === normalized.length &&
    original.every((value, index) => preservesSuppliedContent(value, normalized[index]));
  if (!original || !normalized || typeof original !== "object" || typeof normalized !== "object") return false;
  const result = normalized as Record<string, unknown>;
  return Object.entries(original).every(([key, value]) =>
    Object.hasOwn(result, key) && preservesSuppliedContent(value, result[key]));
}

export function validateImportedContent(input: unknown, preserve = false): JSONContent | null {
  let remainingNodes = 450_000;
  let remainingText = MAX_IMPORT_BYTES;

  const clean = (value: unknown, depth = 0): unknown => {
    if (--remainingNodes < 0 || depth > 48) throw new Error("Document nesting limit");
    if (typeof value === "string") {
      remainingText -= value.length;
      if (remainingText < 0) throw new Error("Document text limit");
      return value;
    }
    if (value === null || typeof value === "boolean" || typeof value === "number") return value;
    if (Array.isArray(value)) return value.map(item => clean(item, depth + 1));
    if (!value || typeof value !== "object") throw new Error("Invalid JSON value");
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!excludedKeys.has(key)) result[key] = clean(entry, depth + 1);
    }
    return result;
  };

  try {
    const raw = clean(input) as JSONContent;
    if (!raw || raw.type !== "doc" || !Array.isArray(raw.content)) return null;
    const sectionIds = new Set<string>();
    const check = (node: JSONContent, depth = 0) => {
      const attrs = node.attrs;
      if (node.type === "fixedPage") {
        if (depth !== 1 || typeof attrs?.id !== "string" || !/^[a-z0-9-]{1,64}$/i.test(attrs.id) ||
          sectionIds.has(attrs.id) || !readFreeLayout(attrs.design) || node.content?.length ||
          (attrs.role != null && !isFixedPageRole(attrs.role)) ||
          (attrs.chapterPublishing != null && (attrs.role !== "chapter" || !readChapterPublishing(attrs.chapterPublishing))) ||
          (attrs.title != null && (typeof attrs.title !== "string" || attrs.title.length > 120)))
          throw new Error("Invalid fixed-layout page");
        sectionIds.add(attrs.id);
      }
      if (node.type === "inkDrawing" && (!attrs || !validInk(attrs.strokes) ||
          typeof attrs.caption !== "string" || attrs.caption.length > 120 ||
          typeof attrs.widthMm !== "number" || !Number.isFinite(attrs.widthMm) || attrs.widthMm < 20 || attrs.widthMm > 190))
        throw new Error("Invalid vector drawing");
      if (attrs?.illustrationStyle != null) {
        const placement = readIllustrationStyle(attrs.illustrationStyle);
        if (!placement || !preservesSuppliedContent(attrs.illustrationStyle,placement)) throw new Error("Invalid illustration placement");
      }
      if (node.type === "columns" && attrs?.widths != null && !readColumnWidths(attrs.widths,node.content?.length)) throw new Error("Invalid column widths");
      if (node.type === "educationBlock" && ((attrs?.boxPagination != null && !isBoxPaginationMode(attrs.boxPagination)) ||
        (attrs?.boxContinuation != null && !isContinuationMode(attrs.boxContinuation)))) throw new Error("Invalid box pagination policy");
      if (node.type === "educationBlock" && attrs?.widthPct != null && readBoxWidth(attrs.widthPct) === null)
        throw new Error("Invalid educational box width");
      if (node.type === "educationBlock" && boxGeometryFields.some(field => attrs?.[field] != null &&
        readBoxGeometry(field, attrs[field]) === null)) throw new Error("Invalid educational box geometry");
      if (attrs) {
        if (["graph", "image", "studioShape"].includes(node.type ?? "")) {
          if (attrs.heightMm != null && (typeof attrs.heightMm !== "number" || !Number.isFinite(attrs.heightMm) || attrs.heightMm < 5 || attrs.heightMm > 400))
            throw new Error("Invalid media height");
          if (attrs.lockAspect != null && typeof attrs.lockAspect !== "boolean") throw new Error("Invalid media aspect lock");
        }
        if (node.type === "image" && (typeof attrs.src !== "string" || !imageSource.test(attrs.src))) throw new Error("Invalid image source");
        if (node.type === "image" && attrs.width && !/^\d+(?:\.\d+)?%?$/.test(String(attrs.width))) attrs.width = null;
        if (node.type === "mathBlock" || node.type === "mathInline") {
          if (attrs.latex != null && (typeof attrs.latex !== "string" || attrs.latex.length > 40_000)) throw new Error("Invalid LaTeX source");
        }
        if (attrs.textAlign && !["left", "right", "center", "justify", "start", "end"].includes(attrs.textAlign)) attrs.textAlign = null;
        if (attrs.dir && attrs.dir !== "rtl" && attrs.dir !== "ltr") attrs.dir = null;
      }
      for (const mark of node.marks ?? []) {
        if (!mark.attrs) continue;
        if (mark.attrs.color && !cssColor.test(String(mark.attrs.color))) mark.attrs.color = null;
        if (mark.attrs.fontFamily && !/^[\p{L}\p{N}\s,'"-]{1,100}$/u.test(String(mark.attrs.fontFamily))) mark.attrs.fontFamily = null;
        if (mark.attrs.fontSize && !/^\d{1,3}(?:\.\d{1,2})?$/.test(String(mark.attrs.fontSize))) mark.attrs.fontSize = null;
      }
      node.content?.forEach(child => check(child, depth + 1));
    };
    check(raw);
    schema ??= getSchema(buildExtensions());
    const document = schema.nodeFromJSON(raw);
    document.check();
    const output = document.toJSON();
    return preserve && !preservesSuppliedContent(input, output) ? null : output;
  } catch { return null; }
}
