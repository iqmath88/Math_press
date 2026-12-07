import { readChapterPublishing } from "./chapterPublishing";
import { readFreeLayout } from "./freeLayout";
import { hasCustomBoxPagination } from "./boxPagination";
import { readCoverDesign } from "./coverDesign";
import { boxGeometryFields, readBoxGeometry, readBoxWidth } from "./boxStudio";
import { MAX_MATHDOC_VERSION } from "./mathDocVersion";
import {readColumnWidths} from "./layoutStudio";
import { readPageFrame } from "./pageFrame";
import {readPageFurniture} from "./pageFurniture";
import {readWatermark} from "./watermark";
import { designs, readDocumentIdentity } from "./creativeDesign";
import type { JSONContent } from "@tiptap/core";
import type { MathPressDocument, PageSettings } from "./types";

import { readEducationalStyles } from "./educationalStyles";

export const DEFAULT_PAGE: PageSettings = {
  size: "A4",
  orientation: "portrait",
  marginsMm: { top: 20, right: 18, bottom: 20, left: 18 }
};

export function starterContent(): JSONContent {
  return {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "عنوان الدرس" }] },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "اكتب الشرح هنا. مثال على معادلة داخل السطر: " },
          { type: "mathInline", attrs: { latex: "f(x)=x^2-4" } },
          { type: "text", text: "." }
        ]
      },
      { type: "mathBlock", attrs: { latex: "x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}" } },
      { type: "paragraph" }
    ]
  };
}

export function createDocument(title = "ملزمة رياضيات"): MathPressDocument {
  return {
    format: "mathpress",
    schemaVersion: 3,
    id: crypto.randomUUID(),
    title,
    language: "ar",
    direction: "rtl",
    page: structuredClone(DEFAULT_PAGE),
    headerText: "",
    footerText: "",
    showPageNumbers: true,
    background: null,
    content: starterContent(),
    updatedAt: new Date().toISOString()
  };
}

function isDocJson(value: unknown): value is JSONContent {
  if (!value || typeof value !== "object") return false;
  const v = value as { type?: unknown; content?: unknown };
  return v.type === "doc" && Array.isArray(v.content) && v.content.length > 0;
}

function textParagraph(line: string): JSONContent {
  return line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" };
}

/** تحويل مستند النسخة 1 (كتل بسيطة) إلى نموذج TipTap (الإصدار الحالي). */
function migrateV1(d: Record<string, unknown>): MathPressDocument | null {
  if (!Array.isArray(d.content)) return null;
  const nodes: JSONContent[] = [];
  const title = typeof d.title === "string" ? d.title : "";
  if (title) nodes.push({ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: title }] });
  for (const raw of d.content as unknown[]) {
    if (!raw || typeof raw !== "object") continue;
    const block = raw as { type?: unknown; text?: unknown; latex?: unknown };
    if (block.type === "paragraph") {
      const text = typeof block.text === "string" ? block.text : "";
      for (const line of text.split("\n")) nodes.push(textParagraph(line));
    } else if (block.type === "math") {
      nodes.push({ type: "mathBlock", attrs: { latex: typeof block.latex === "string" ? block.latex : "" } });
    }
  }
  if (nodes.length === 0) nodes.push({ type: "paragraph" });
  return {
    format: "mathpress",
    schemaVersion: 3,
    id: d.id as string,
    title,
    language: "ar",
    direction: "rtl",
    page: structuredClone(DEFAULT_PAGE),
    headerText: "",
    footerText: "",
    showPageNumbers: true,
    background: null,
    content: { type: "doc", content: nodes },
    updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : new Date().toISOString()
  };
}

function hasDesignGroups(content: MathPressDocument["content"], cover: MathPressDocument["coverDesign"]) {
  return !!cover?.draft.groups?.length || !!content.content?.some(node =>
    node.type === "fixedPage" && node.attrs?.design?.version === 2);
}

/** يقرأ أي مستند MathPress (النسخة 1 أو 2 أو 3) ويعيده بصيغة النسخة 3، أو null إن كان غير صالح. */
export function parseDocument(raw: unknown): MathPressDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (d.format !== "mathpress" || typeof d.id !== "string" || typeof d.title !== "string") return null;
  if (d.schemaVersion === 1) return migrateV1(d);
  if ((typeof d.schemaVersion !== "number" || !Number.isInteger(d.schemaVersion) || d.schemaVersion < 2 || d.schemaVersion > MAX_MATHDOC_VERSION) || !isDocJson(d.content)) return null;
  if (d.schemaVersion < 14 && hasCustomBoxPagination(d.content)) return null;
  if (d.schemaVersion < 13 && d.content.content?.some(node => node.type === "fixedPage" && (node.attrs?.role != null || node.attrs?.title != null))) return null;
  if (d.schemaVersion < 12 && d.content.content?.some(node => node.type === "fixedPage")) return null;
  const page = d.page as Partial<PageSettings> | undefined;
  const m = page?.marginsMm;
  const margins = m && [m.top, m.right, m.bottom, m.left].every(n => typeof n === "number" && n >= 0 && n < 60)
    ? m : DEFAULT_PAGE.marginsMm;
  if (d.coverImage !== undefined && (d.schemaVersion < 6 || typeof d.coverImage !== "string" || d.coverImage.length > 12_000_000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(d.coverImage))) return null;
  const coverDesign = readCoverDesign(d.coverDesign);
  if (d.coverDesign !== undefined && (d.schemaVersion < 11 || !coverDesign || !d.coverImage)) return null;
  if (d.content.content?.some(node => node.type === "fixedPage" && node.attrs?.chapterPublishing != null &&
      (Number(d.schemaVersion) < 16 || node.attrs.role !== "chapter" || !readChapterPublishing(node.attrs.chapterPublishing)))) return null;
  if (d.schemaVersion < 15 && hasDesignGroups(d.content, coverDesign ?? undefined)) return null;
  if (d.content.content?.some(node => node.type === "fixedPage" && node.attrs?.design?.version === 2 &&
      !readFreeLayout(node.attrs.design))) return null;
  const pageFrame = readPageFrame(d.pageFrame);
  if (d.pageFrame !== undefined && (!pageFrame || d.schemaVersion < 6)) return null;
  const furniture = readPageFurniture(d.pageFurniture);
  if(d.pageFurniture!==undefined && (!furniture || d.schemaVersion<6)) return null;
  const watermark = readWatermark(d.watermark);
  if (d.watermark !== undefined && (!watermark || d.schemaVersion < 6)) return null;
  const identity = readDocumentIdentity(d.publishingIdentity);
  if (d.publishingIdentity !== undefined && !identity) return null;
  return {
    format: "mathpress",
    schemaVersion: d.schemaVersion === 16 ? 16 : d.schemaVersion === 15 ? 15 : d.schemaVersion === 14 ? 14 : d.schemaVersion === 13 ? 13 : d.schemaVersion === 12 ? 12 : d.schemaVersion === 11 ? 11 : d.schemaVersion === 10 ? 10 : d.schemaVersion === 9 ? 9 : d.schemaVersion === 8 ? 8 : d.schemaVersion === 7 ? 7 : d.schemaVersion === 6 ? 6 : d.schemaVersion === 5 ? 5 : d.schemaVersion === 4 ? 4 : 3,
    id: d.id,
    title: d.title,
    language: "ar",
    direction: "rtl",
    page: {
      size: page?.size === "A3" || page?.size === "A5" || page?.size === "Letter" || page?.size === "Legal" ? page.size : "A4",
      orientation: page?.orientation === "landscape" ? "landscape" : "portrait",
      marginsMm: { ...margins }
    },
    headerText: typeof d.headerText === "string" ? d.headerText : "",
    footerText: typeof d.footerText === "string" ? d.footerText : "",
    showPageNumbers: d.showPageNumbers !== false,
    background: typeof d.background === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(d.background) ? d.background : null,
    ...(typeof d.numberingStart === "number" && Number.isInteger(d.numberingStart) && d.numberingStart >= 1 && d.numberingStart <= 9999
      ? { numberingStart: d.numberingStart } : {}),
    ...(typeof d.creativeDesign === "string" && designs.some(([id])=>id===d.creativeDesign) ? {creativeDesign:d.creativeDesign} : {}),
    ...(coverDesign ? { coverDesign } : {}),
    ...(typeof d.coverImage === "string" ? {coverImage:d.coverImage} : {}),
    ...(furniture ? {pageFurniture:furniture} : {}),
    ...(watermark ? {watermark} : {}),
    ...(pageFrame ? {pageFrame} : {}),
    ...(identity ? {publishingIdentity:identity} : {}),
    ...(d.educationalStyles === undefined ? {} : { educationalStyles: readEducationalStyles(d.educationalStyles) }),
    content: d.content,
    updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : new Date().toISOString()
  };
}


export const advancedGlassFields = ["surface","shadow"] as const;
export const publishingBoxFields = ["frame","font","size","exampleNumber",...advancedGlassFields] as const;

/** Protect additions from readers that cannot preserve their attributes. */
export function protectEducationalDocument(doc: MathPressDocument): MathPressDocument {
  if (doc.schemaVersion === 16) return doc;
  if (doc.content.content?.some(node => node.type === "fixedPage" && node.attrs?.chapterPublishing != null))
    return { ...doc, schemaVersion: 16 };
  if (doc.schemaVersion === 15) return doc;
  if (hasDesignGroups(doc.content, doc.coverDesign)) return { ...doc, schemaVersion: 15 };
  if (doc.schemaVersion === 14) return doc;
  if (hasCustomBoxPagination(doc.content)) return { ...doc, schemaVersion: 14 };
  if (doc.schemaVersion === 13) return doc;
  if (doc.content.content?.some(node => node.type === "fixedPage" && (node.attrs?.role != null || node.attrs?.title != null)))
    return { ...doc, schemaVersion: 13 };
  if (doc.schemaVersion === 12) return doc;
  if (doc.content.content?.some(node => node.type === "fixedPage")) return { ...doc, schemaVersion: 12 };
  if (doc.schemaVersion === 11) return doc;
  if (doc.coverDesign) return { ...doc, schemaVersion: 11 };
  if (doc.schemaVersion === 10) return doc;
  const layoutNodes = [doc.content];
  let hasCustomColumns = false;
  let hasBoxWidth = false;
  while (layoutNodes.length) {
    const node = layoutNodes.pop()!;
    if (node.type === "educationBlock") {
      if (boxGeometryFields.some(field => readBoxGeometry(field, node.attrs?.[field]) !== null))
        return { ...doc, schemaVersion: 10 };
      if (readBoxWidth(node.attrs?.widthPct) !== null) hasBoxWidth = true;
    }
    if (node.type === "columns" && readColumnWidths(node.attrs?.widths, node.content?.length))
      hasCustomColumns = true;
    if (node.content) for (const child of node.content) layoutNodes.push(child);
  }
  if (doc.schemaVersion === 9) return doc;
  if (hasBoxWidth) return { ...doc, schemaVersion: 9 };
  if (doc.schemaVersion === 8) return doc;
  if (hasCustomColumns) return { ...doc, schemaVersion: 8 };
  if (doc.schemaVersion === 7) return doc;
  const illustrated = [doc.content];
  while (illustrated.length) {
    const node = illustrated.pop()!;
    if (node.type === "inkDrawing" || node.attrs?.illustrationStyle != null || (node.type === "studioShape" && node.attrs?.triangleRightRatio != null) ||
      (node.type === "educationBlock" && node.content?.some(child => child.type === "columns")) ||
      (node.type === "columns" && /^(?:stack-|figure-comparison$|question-side$|solution-side$|step-figure$)/.test(String(node.attrs?.layout))))
      return { ...doc, schemaVersion: 7 };
    if (node.content) for (const child of node.content) illustrated.push(child);
  }
  if (doc.schemaVersion === 6) return doc;
  if (doc.coverImage || doc.pageFrame || doc.watermark || doc.pageFurniture || doc.page.size==="Letter" || doc.page.size==="Legal") return {...doc,schemaVersion:6};

  let version = doc.publishingIdentity || doc.page.size !== "A4" ? 5 : doc.schemaVersion;
  const nodes = [doc.content];
  while(nodes.length) {
    const node = nodes.pop()!;
    if (["graph", "image", "studioShape"].includes(node.type ?? "") &&
      (node.attrs?.heightMm != null || node.attrs?.lockAspect != null || (node.type === "graph" && node.attrs?.widthMm != null)))
      return {...doc,schemaVersion:6};
    if ((node.type==="tableCell" || node.type==="tableHeader") && ["fill","borderInk","cellAlign"].some(key=>node.attrs?.[key]!=null)) return {...doc,schemaVersion:6};
    if (node.type==="educationBlock" && advancedGlassFields.some(key=>node.attrs?.[key]!=null)) return {...doc,schemaVersion:6};
    if (node.type === "studioShape" ||
      (node.type === "educationBlock" && publishingBoxFields.some(key=>node.attrs?.[key]!=null)) || node.type === "image" &&
      (String(node.attrs?.src ?? "").startsWith("mathpress-asset:") ||
        ["widthMm","rotation","opacity","border","align","crop","cropTop","cropRight","cropBottom","cropLeft","caption"].some(key=>node.attrs?.[key]!=null)))
      version=5;
    if(node.content) for(const child of node.content) nodes.push(child);
  }
  if (version===5) return doc.schemaVersion===5 ? doc : {...doc,schemaVersion:5};
  if (doc.schemaVersion === 4) return doc;
  if (doc.creativeDesign) return { ...doc, schemaVersion: 4 };
  if (doc.educationalStyles?.some(style => style.templateTitle || style.templateTitleColor ||
    style.templateTitleBold !== undefined || style.templateNumbered !== undefined)) {
    return { ...doc, schemaVersion: 4 };
  }
  const pending = [doc.content];
  while (pending.length) {
    const node = pending.pop()!;
    const attrs = node.attrs;
    if (node.type === "educationBlock" || attrs?.educationalList || attrs?.listNumbering || attrs?.points != null ||
      attrs?.solutionRelation || attrs?.templateHeading || attrs?.educationalSequence === "template") {
      return { ...doc, schemaVersion: 4 };
    }
    if (node.content) for (const child of node.content) pending.push(child);
  }
  return doc;
}
