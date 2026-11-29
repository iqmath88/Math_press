import JSZip from "jszip";
import type { JSONContent } from "@tiptap/core";
import { ommlToLatex } from "./omml";

const MAX_ARCHIVE_SIZE = 32 * 1024 * 1024;
const MAX_PART_SIZE = 16 * 1024 * 1024;
const MAX_INFLATED_SIZE = 96 * 1024 * 1024;
const archiveBytes = new WeakMap<JSZip, number>();

type ZipByteStream = {
  on(event: "data", listener: (chunk: Uint8Array) => void): void;
  on(event: "error", listener: (error: Error) => void): void;
  on(event: "end", listener: () => void): void;
  resume(): void;
  pause(): void;
};

function readPart(zip: JSZip, file: JSZip.JSZipObject, kind: "text" | "base64"): Promise<string> {
  return new Promise((resolve, reject) => {
    // JSZip documents internalStream for browsers, but its bundled declarations omit it.
    const streamed = file as JSZip.JSZipObject & { internalStream(type: "uint8array"): ZipByteStream };
    const stream = streamed.internalStream("uint8array");
    const parts: Uint8Array[] = [];
    let bytes = 0;
    stream.on("data", chunk => {
      bytes += chunk.byteLength;
      const total = (archiveBytes.get(zip) ?? 0) + chunk.byteLength;
      if (bytes > MAX_PART_SIZE || total > MAX_INFLATED_SIZE) {
        stream.pause();
        reject(new Error("يتجاوز الحجم بعد فك ضغط ملف Word حدود الاستيراد."));
        return;
      }
      archiveBytes.set(zip, total);
      parts.push(chunk);
    });
    stream.on("error", reject);
    stream.on("end", () => {
      const buffer = new Uint8Array(bytes);
      let offset = 0;
      for (const part of parts) { buffer.set(part, offset); offset += part.byteLength; }
      if (kind === "text") {
        // TextDecoder handles UTF-8 and UTF-16 BOMs used by some Word producers.
        const encoding = buffer[0] === 0xff && buffer[1] === 0xfe ? "utf-16le"
          : buffer[0] === 0xfe && buffer[1] === 0xff ? "utf-16be" : "utf-8";
        resolve(new TextDecoder(encoding).decode(buffer));
      } else {
        const segments: string[] = [];
        for (let i = 0; i < buffer.length; i += 0x8000)
          segments.push(String.fromCharCode(...buffer.subarray(i, i + 0x8000)));
        resolve(btoa(segments.join("")));
      }
    });
    stream.resume();
  });
}

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const M = "http://schemas.openxmlformats.org/officeDocument/2006/math";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";

export type ImportStats = {
  paragraphs: number; headings: number; lists: number; tables: number; images: number; equations: number; mathType: number; unresolvedImages: number;
};
export type ImportResult = {
  content: JSONContent;
  stats: ImportStats;
  warnings: string[];
  /** أكبر صورة في رأس الصفحة (ورق رسمي/إطار) كـ data URL، أو null. */
  background: string | null;
  page: { orientation: "portrait" | "landscape"; marginsMm: { top: number; right: number; bottom: number; left: number } } | null;
};

const kids = (el: Element): Element[] => Array.from(el.children);
const isW = (el: Element, name: string) => el.namespaceURI === W && el.localName === name;
const isM = (el: Element, name: string) => el.namespaceURI === M && el.localName === name;
const wChild = (el: Element | null | undefined, name: string) => (el ? kids(el).find(c => isW(c, name)) : undefined);
const wVal = (el: Element | null | undefined) => el?.getAttributeNS(W, "val") ?? null;
const wFlag = (el: Element | null | undefined): boolean => {
  if (!el) return false;
  const v = wVal(el);
  return !(v === "0" || v === "false" || v === "off" || v === "none");
};

type StyleInfo = { name: string; outline: number | null; num: { numId: string; level: number } | null; basedOn: string | null };

type Ctx = {
  styles: Map<string, StyleInfo>;
  numbering: Map<string, ListNumbering>;
  nextListNumber: Map<string, number>;
  rels: Map<string, string>;
  zip: JSZip;
  baseSz: number; // نقطة
  baseCs: number;
  stats: ImportStats;
  warnings: Set<string>;
  images: Map<string, Promise<string | null>>;
};

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿ]/;
const LATIN = /[A-Za-z]/;
const SIZES = [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40];
const HIGHLIGHT: Record<string, string> = {
  yellow: "#fff2a8", green: "#b9f6ca", cyan: "#b2ebf2", magenta: "#f8bbd0", blue: "#bbdefb", red: "#ffcdd2",
  darkBlue: "#90caf9", darkCyan: "#80deea", darkGreen: "#a5d6a7", darkMagenta: "#e1bee7", darkRed: "#ef9a9a",
  darkYellow: "#fff59d", lightGray: "#e0e0e0", darkGray: "#bdbdbd"
};

function parseXml(text: string): Document {
  if (/<!DOCTYPE/i.test(text)) throw new Error("ملف Word يحتوي تعريف XML غير مدعوم.");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("ملف Word تالف أو غير مدعوم (تعذّر قراءة XML).");
  return doc;
}

async function readXml(zip: JSZip, path: string): Promise<Document | null> {
  const f = zip.file(path);
  return f ? parseXml(await readPart(zip, f, "text")) : null;
}

function snapSize(pt: number): number {
  return SIZES.reduce((best, s) => (Math.abs(s - pt) < Math.abs(best - pt) ? s : best), SIZES[0]);
}

/* ----------------------------- الأنماط والترقيم ----------------------------- */

function readStyles(doc: Document | null) {
  const map = new Map<string, StyleInfo>();
  let baseSz = 12, baseCs = 12;
  if (!doc) return { map, baseSz, baseCs };
  const root = doc.documentElement;
  const defaults = wChild(wChild(wChild(root, "docDefaults"), "rPrDefault"), "rPr");
  const sz = wVal(wChild(defaults, "sz")), szCs = wVal(wChild(defaults, "szCs"));
  if (sz) baseSz = Number(sz) / 2 || baseSz;
  baseCs = szCs ? Number(szCs) / 2 || baseSz : baseSz;
  for (const s of kids(root).filter(c => isW(c, "style"))) {
    const id = s.getAttributeNS(W, "styleId");
    if (!id) continue;
    const ol = wVal(wChild(wChild(s, "pPr"), "outlineLvl"));
    const np = wChild(wChild(s, "pPr"), "numPr");
    const nid = wVal(wChild(np, "numId"));
    map.set(id, {
      name: wVal(wChild(s, "name")) ?? id,
      outline: ol !== null ? Number(ol) : null,
      num: nid ? { numId: nid, level: Number(wVal(wChild(np, "ilvl")) ?? 0) || 0 } : null,
      basedOn: wVal(wChild(s, "basedOn"))
    });
  }
  return { map, baseSz, baseCs };
}

const W15 = "http://schemas.microsoft.com/office/word/2012/wordml";
type ListNumbering = { ordered: boolean; start: number; restartAt: number; restartAfterSection: boolean; format: string; compound: boolean };

function readNumbering(doc: Document | null): Map<string, ListNumbering> {
  const out = new Map<string, ListNumbering>();
  if (!doc) return out;
  const root = doc.documentElement;
  const abstracts = new Map<string, Element>();
  for (const a of kids(root).filter(c => isW(c, "abstractNum"))) abstracts.set(a.getAttributeNS(W, "abstractNumId") ?? "", a);
  for (const n of kids(root).filter(c => isW(c, "num"))) {
    const numId = n.getAttributeNS(W, "numId") ?? "";
    const abs = abstracts.get(wVal(wChild(n, "abstractNumId")) ?? "");
    if (!abs) continue;
    const restartAfterSection = ["1", "true", "on"].includes(abs.getAttributeNS(W15, "restartNumberingAfterBreak") ?? "");
    const levels = new Map(kids(abs).filter(c => isW(c, "lvl"))
      .map(lvl => [lvl.getAttributeNS(W, "ilvl") ?? "0", { lvl, start: null as string | null }]));
    for (const override of kids(n).filter(c => isW(c, "lvlOverride"))) {
      const level = override.getAttributeNS(W, "ilvl") ?? "0";
      const lvl = wChild(override, "lvl") ?? levels.get(level)?.lvl;
      if (lvl) levels.set(level, { lvl, start: wVal(wChild(override, "startOverride")) });
    }
    for (const [level, { lvl, start }] of levels) {
      const value = Number(start ?? wVal(wChild(lvl, "start")) ?? 1);
      const restart = Number(wVal(wChild(lvl, "lvlRestart")) ?? level);
      const format = wVal(wChild(lvl, "numFmt")) ?? "decimal";
      const label = wVal(wChild(lvl, "lvlText")) ?? "";
      out.set(`${numId}:${level}`, {
        ordered: format !== "bullet", format, compound: (label.match(/%[1-9]/g)?.length ?? 0) > 1,
        start: Number.isSafeInteger(value) && value >= 0 ? value : 1,
        restartAfterSection,
        restartAt: Number.isInteger(restart) && restart >= 0 && restart <= Number(level) ? restart : Number(level)
      });
    }
  }
  return out;
}

/* --------------------------------- الصور --------------------------------- */

const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml"
};

function loadImage(ctx: Ctx, relId: string): Promise<string | null> {
  const cached = ctx.images.get(relId);
  if (cached) return cached;
  const p = (async () => {
    const target = ctx.rels.get(relId);
    if (!target) return null;
    const path = target.startsWith("/") ? target.slice(1) : `word/${target}`.replace(/\/\.\//g, "/");
    const ext = path.split(".").pop()?.toLowerCase() ?? "";
    if (!(ext in MIME)) {
      ctx.warnings.add(`صور بصيغة ${ext.toUpperCase()} (غالبًا معادلات MathType أو رسوم قديمة) لا يعرضها المتصفح، فاستُبدلت بعلامة.`);
      return null;
    }
    const f = ctx.zip.file(path);
    if (!f) return null;
    return `data:${MIME[ext]};base64,${await readPart(ctx.zip, f, "base64")}`;
  })();
  ctx.images.set(relId, p);
  return p;
}

/* ---------------------------------- النص ---------------------------------- */

type Inline = JSONContent;
type Piece = { kind: "inline"; node: Inline } | { kind: "block"; node: JSONContent };

type Mark = { type: string; attrs?: Record<string, any> };

function marksFor(run: Element, text: string, ctx: Ctx): Mark[] {
  const rPr = wChild(run, "rPr");
  if (!rPr) return [];
  const cs = !!wChild(rPr, "rtl") || (ARABIC.test(text) && !LATIN.test(text));
  const marks: Mark[] = [];
  if (wFlag(wChild(rPr, cs ? "bCs" : "b"))) marks.push({ type: "bold" });
  if (wFlag(wChild(rPr, cs ? "iCs" : "i"))) marks.push({ type: "italic" });
  if (wFlag(wChild(rPr, "u"))) marks.push({ type: "underline" });
  const va = wVal(wChild(rPr, "vertAlign"));
  if (va === "superscript") marks.push({ type: "superscript" });
  if (va === "subscript") marks.push({ type: "subscript" });

  const attrs: Record<string, string> = {};
  const color = wVal(wChild(rPr, "color"));
  if (color && color !== "auto" && /^[0-9a-fA-F]{6}$/.test(color) && color.toLowerCase() !== "000000") attrs.color = `#${color}`;
  const szEl = wVal(wChild(rPr, cs ? "szCs" : "sz"));
  if (szEl) {
    const base = cs ? ctx.baseCs : ctx.baseSz;
    const snapped = snapSize((Number(szEl) / 2) * (14 / base));
    if (snapped !== 14) attrs.fontSize = String(snapped);
  }
  if (Object.keys(attrs).length) marks.push({ type: "textStyle", attrs });

  const hl = wVal(wChild(rPr, "highlight"));
  if (hl && hl !== "none") marks.push({ type: "highlight", attrs: { color: HIGHLIGHT[hl] ?? "#fff2a8" } });
  else {
    const fill = wChild(rPr, "shd")?.getAttributeNS(W, "fill");
    if (fill && /^[0-9a-fA-F]{6}$/.test(fill) && fill.toLowerCase() !== "ffffff") marks.push({ type: "highlight", attrs: { color: `#${fill}` } });
  }
  return marks;
}

async function runPieces(run: Element, ctx: Ctx, allowLayout: boolean): Promise<Piece[]> {
  const out: Piece[] = [];
  const textOf = (): string => kids(run).filter(c => isW(c, "t")).map(c => c.textContent ?? "").join("");
  const marks = marksFor(run, textOf(), ctx);
  const text = (s: string) => {
    if (!s) return;
    out.push({ kind: "inline", node: { type: "text", text: s, ...(marks.length ? { marks } : {}) } });
  };
  for (const c of kids(run)) {
    if (c.namespaceURI !== W) continue;
    switch (c.localName) {
      case "t": text(c.textContent ?? ""); break;
      case "tab": text(" "); break;
      case "noBreakHyphen": text("\u2011"); break;
      case "softHyphen": text("\u00ad"); break;
      case "sym": {
        const char = c.getAttributeNS(W, "char");
        const code = char && /^[0-9a-f]{4}$/i.test(char) ? parseInt(char, 16) : 0;
        if (code >= 32 && !(code >= 0xd800 && code <= 0xf8ff)) text(String.fromCharCode(code));
        else {
          ctx.warnings.add("بعض رموز Word تعتمد على خط خاص. راجع مواضع [رمز Word] في المستند.");
          text("[رمز Word]");
        }
        break;
      }
      case "br": {
        const type = c.getAttributeNS(W, "type");
        if (type === "page" && allowLayout) out.push({ kind: "block", node: { type: "pageBreak" } });
        else if (!type || type === "textWrapping") out.push({ kind: "inline", node: { type: "hardBreak" } });
        break;
      }
      case "drawing": {
        const blip = c.getElementsByTagNameNS(A, "blip")[0];
        const rid = blip?.getAttributeNS(R, "embed");
        const ext = c.getElementsByTagNameNS(WP, "extent")[0];
        const cx = Number(ext?.getAttribute("cx") ?? 0);
        const src = rid ? await loadImage(ctx, rid) : null;
        if (src) {
          ctx.stats.images++;
          const pct = cx > 0 ? Math.max(10, Math.min(100, Math.round((cx / 6264000) * 100))) : 60;
          out.push({ kind: "block", node: { type: "image", attrs: { src, width: `${pct}%` } } });
        } else {
          ctx.stats.unresolvedImages++;
          out.push({ kind: "inline", node: { type: "text", text: "[صورة]", marks: [{ type: "highlight", attrs: { color: "#fde68a" } }] } });
        }
        break;
      }
      case "pict":
      case "object": {
        const isOle = c.getElementsByTagNameNS("urn:schemas-microsoft-com:office:office", "OLEObject").length > 0 || c.localName === "object";
        const img = c.getElementsByTagNameNS("urn:schemas-microsoft-com:vml", "imagedata")[0];
        const rid = img?.getAttributeNS(R, "id");
        if (isOle) {
          ctx.stats.mathType++;
          out.push({ kind: "inline", node: { type: "text", text: "[معادلة MathType]", marks: [{ type: "highlight", attrs: { color: "#fde68a" } }] } });
        } else if (rid) {
          const src = await loadImage(ctx, rid);
          if (src) ctx.stats.images++; else ctx.stats.unresolvedImages++;
          out.push(src
            ? { kind: "block", node: { type: "image", attrs: { src } } }
            : { kind: "inline", node: { type: "text", text: "[صورة]", marks: [{ type: "highlight", attrs: { color: "#fde68a" } }] } });
        }
        break;
      }
      default: break;
    }
  }
  return out;
}

async function inlineChildren(parent: Element, ctx: Ctx, allowLayout: boolean): Promise<Piece[]> {
  const out: Piece[] = [];
  for (const c of kids(parent)) {
    if (isW(c, "r")) out.push(...await runPieces(c, ctx, allowLayout));
    else if (isW(c, "hyperlink") || isW(c, "ins") || isW(c, "smartTag") || isW(c, "fldSimple") || isW(c, "customXml")) {
      out.push(...await inlineChildren(c, ctx, allowLayout));
    } else if (isW(c, "sdt")) {
      const content = wChild(c, "sdtContent");
      if (content) out.push(...await inlineChildren(content, ctx, allowLayout));
    } else if (isM(c, "oMath")) {
      const latex = ommlToLatex(c);
      if (latex) { ctx.stats.equations++; out.push({ kind: "inline", node: { type: "mathInline", attrs: { latex } } }); }
    } else if (isM(c, "oMathPara")) {
      for (const m of kids(c).filter(x => isM(x, "oMath"))) {
        const latex = ommlToLatex(m);
        if (latex) { ctx.stats.equations++; out.push({ kind: "block", node: { type: "mathBlock", attrs: { latex } } }); }
      }
    }
  }
  return out;
}

function mergeText(nodes: Inline[]): Inline[] {
  const out: Inline[] = [];
  for (const n of nodes) {
    const prev = out[out.length - 1];
    if (prev && prev.type === "text" && n.type === "text" && JSON.stringify(prev.marks ?? []) === JSON.stringify(n.marks ?? [])) {
      prev.text = (prev.text ?? "") + (n.text ?? "");
    } else out.push({ ...n });
  }
  return out;
}

/* ------------------------------- الفقرات ------------------------------- */

type ParaInfo = {
  blocks: JSONContent[];
  heading: number | null;
  list: { numId: string; level: number } | null;
  direction: "rtl" | "ltr";
};

async function convertParagraph(p: Element, ctx: Ctx, allowLayout: boolean): Promise<ParaInfo> {
  const pPr = wChild(p, "pPr");
  const styleId = wVal(wChild(pPr, "pStyle"));
  const style = styleId ? ctx.styles.get(styleId) : undefined;
  const styleName = (style?.name ?? styleId ?? "").toLowerCase();
  let heading: number | null = null;
  const hm = /^(?:heading|عنوان)\s*(\d)/.exec(styleName) ?? /^heading(\d)/.exec((styleId ?? "").toLowerCase());
  if (hm) heading = Math.min(3, Math.max(1, Number(hm[1])));
  else if (styleName === "title" || styleName === "العنوان") heading = 1;
  else {
    const ol = wVal(wChild(pPr, "outlineLvl"));
    const lvl = ol !== null ? Number(ol) : style?.outline ?? null;
    if (lvl !== null && lvl >= 0 && lvl <= 2) heading = lvl + 1;
  }

  const numPr = wChild(pPr, "numPr");
  const numId = wVal(wChild(numPr, "numId"));
  // الترقيم قد يأتي من الفقرة مباشرة أو من نمطها (List Bullet…) أو من نمط موروث.
  let inherited: { numId: string; level: number } | null = null;
  for (let id = styleId, hops = 0; id && hops < 8 && !inherited; hops++) {
    const s = ctx.styles.get(id);
    inherited = s?.num ?? null;
    id = s?.basedOn ?? null;
  }
  const direct = numPr && numId ? { numId, level: Number(wVal(wChild(numPr, "ilvl")) ?? 0) || 0 } : null;
  const chosen = direct ?? inherited;
  const list = !heading && chosen && chosen.numId !== "0" ? { ...chosen, level: Math.max(0, Math.min(8, Math.trunc(chosen.level))) } : null;

  const pieces = await inlineChildren(p, ctx, allowLayout);
  const blocks: JSONContent[] = [];
  if (wFlag(wChild(pPr, "pageBreakBefore")) && allowLayout) blocks.push({ type: "pageBreak" });

  const plain = pieces.filter(x => x.kind === "inline").map(x => x.node.text ?? "").join("");
  const bidi = wFlag(wChild(pPr, "bidi"));
  const arabic = (plain.match(new RegExp(ARABIC.source, "g")) ?? []).length;
  const latin = (plain.match(/[A-Za-z]/g) ?? []).length;
  const rtl = bidi || (arabic > 0 && arabic >= latin);

  const jc = wVal(wChild(pPr, "jc"));
  let visual: string | null = null;
  if (jc === "center") visual = "center";
  else if (jc === "both" || jc === "distribute" || jc === "lowKashida" || jc === "mediumKashida" || jc === "highKashida") visual = "justify";
  else if (jc === "left" || jc === "start") visual = bidi ? "right" : "left";
  else if (jc === "right" || jc === "end") visual = bidi ? "left" : "right";
  const natural = rtl ? "right" : "left";

  const attrs: Record<string, unknown> = {};
  if (!rtl) attrs.dir = "ltr";
  if (visual && visual !== natural) attrs.textAlign = visual;

  let cur: Inline[] = [];
  const flush = (force: boolean) => {
    const content = mergeText(cur);
    cur = [];
    if (!content.length && !force) return;
    const node: JSONContent = heading
      ? { type: "heading", attrs: { level: heading, ...attrs } }
      : { type: "paragraph", ...(Object.keys(attrs).length ? { attrs } : {}) };
    if (content.length) node.content = content;
    blocks.push(node);
  };

  let sawBlock = false;
  for (const piece of pieces) {
    if (piece.kind === "inline") cur.push(piece.node);
    else {
      if (piece.node.type === "pageBreak" && !allowLayout) continue;
      flush(false);
      blocks.push(piece.node);
      sawBlock = true;
    }
  }
  flush(!sawBlock && !blocks.some(b => b.type !== "pageBreak"));

  // فقرة لا تحوي إلا معادلة واحدة: تُعرض كمعادلة مستقلة (كما في Word).
  if (blocks.length === 1 && blocks[0].type === "paragraph") {
    const c = (blocks[0].content ?? []).filter(n => !(n.type === "text" && !(n.text ?? "").trim()));
    if (c.length === 1 && c[0].type === "mathInline") blocks[0] = { type: "mathBlock", attrs: { latex: c[0].attrs?.latex ?? "" } };
  }

  if (heading) ctx.stats.headings++; else if (!list) ctx.stats.paragraphs++;
  return { blocks, heading, list, direction: rtl ? "rtl" : "ltr" };
}

/* -------------------------------- القوائم -------------------------------- */

type ListItem = { level: number; ordered: boolean; numId: string; direction: "rtl" | "ltr"; start?: number; hideNumber?: boolean; blocks: JSONContent[] };

function buildList(items: ListItem[]): JSONContent {
  type Frame = { item: ListItem; list: JSONContent };
  const mk = (item: ListItem): JSONContent => ({ type: item.ordered ? "orderedList" : "bulletList", attrs: { dir: item.direction, ...(item.ordered ? { start: item.start ?? 1 } : {}), ...(item.hideNumber ? { listNumbering: "none" } : {}) }, content: [] });
  const stack: Frame[] = [];
  for (const it of items) {
    while (stack.length > 1) {
      const previous = stack[stack.length - 1].item;
      if (it.level > previous.level || (it.level === previous.level && it.ordered === previous.ordered &&
        it.numId === previous.numId && it.direction === previous.direction)) break;
      stack.pop();
    }
    if (!stack.length) stack.push({ item: it, list: mk(it) });
    else if (it.level > stack[stack.length - 1].item.level) {
      const parent = stack[stack.length - 1].list;
      const last = parent.content![parent.content!.length - 1];
      const nested = mk(it);
      if (last) last.content!.push(nested);
      stack.push({ item: it, list: nested });
    }
    const blocks = it.blocks.length ? [...it.blocks] : [{ type: "paragraph" }];
    if (blocks[0].type !== "paragraph") blocks.unshift({ type: "paragraph" });
    stack[stack.length - 1].list.content!.push({ type: "listItem", content: blocks });
  }
  return stack[0].list;
}

/* --------------------------------- الجداول --------------------------------- */

async function convertTable(tbl: Element, ctx: Ctx): Promise<JSONContent | null> {
  const rowsEl = kids(tbl).filter(c => isW(c, "tr"));
  type Cell = { el: Element; col: number; span: number; vm: "restart" | "continue" | null };
  const grid: Cell[][] = rowsEl.map(tr => {
    let col = 0;
    return kids(tr).filter(c => isW(c, "tc")).map(tc => {
      const pr = wChild(tc, "tcPr");
      const span = Number(wVal(wChild(pr, "gridSpan")) ?? 1) || 1;
      const vmEl = wChild(pr, "vMerge");
      const vm = vmEl ? (wVal(vmEl) === "restart" ? "restart" : "continue") : null;
      const cell: Cell = { el: tc, col, span, vm };
      col += span;
      return cell;
    });
  });
  if (!grid.length) return null;
  ctx.stats.tables++;

  const rows: JSONContent[] = [];
  for (let r = 0; r < grid.length; r++) {
    const cells: JSONContent[] = [];
    for (const cell of grid[r]) {
      if (cell.vm === "continue") continue;
      let rowspan = 1;
      if (cell.vm === "restart") {
        for (let k = r + 1; k < grid.length; k++) {
          const below = grid[k].find(c => c.col === cell.col);
          if (below && below.vm === "continue") rowspan++; else break;
        }
      }
      const content = await convertBody(kids(cell.el), ctx, false);
      cells.push({
        type: "tableCell",
        attrs: { colspan: cell.span, rowspan },
        content: content.length ? content : [{ type: "paragraph" }]
      });
    }
    if (cells.length) rows.push({ type: "tableRow", content: cells });
  }
  return rows.length ? { type: "table", content: rows } : null;
}

/* --------------------------------- الجسم --------------------------------- */

function sectionStartsAfter(children: Element[]) {
  const boundaries = new Map<Element, string>();
  let nextSection: Element | null = null;
  for (let i = children.length - 1; i >= 0; i--) {
    const child = children[i];
    if (isW(child, "sectPr")) {
      nextSection = child;
      continue;
    }
    const end = isW(child, "p") ? wChild(wChild(child, "pPr"), "sectPr") : null;
    if (!end) continue;
    // The paragraph stores the section it closes. The following section
    // declares whether it starts on a new page or continues on this one.
    if (nextSection || i < children.length - 1)
      boundaries.set(child, wVal(wChild(nextSection, "type")) ?? "nextPage");
    nextSection = end;
  }
  return boundaries;
}

async function convertBody(children: Element[], ctx: Ctx, allowLayout: boolean): Promise<JSONContent[]> {
  const out: JSONContent[] = [];
  const sectionBoundaries = allowLayout ? sectionStartsAfter(children) : new Map<Element, string>();
  let pending: ListItem[] = [];
  const flushList = () => {
    if (pending.length) { ctx.stats.lists++; out.push(buildList(pending)); pending = []; }
  };
  for (const el of children) {
    if (isW(el, "p")) {
      const info = await convertParagraph(el, ctx, allowLayout);
      if (info.list) {
        const { numId, level } = info.list;
        const key = `${numId}:${level}`;
        const numbering = ctx.numbering.get(key);
        const ordered = numbering?.ordered ?? false;
        if (numbering && (numbering.compound || !["decimal", "bullet", "none"].includes(numbering.format)))
          ctx.warnings.add("بعض علامات القوائم المخصّصة أو المركّبة تُعرض كأرقام مستقلة؛ راجع ترقيم الفروع مع الأصل.");
        // Word uses one counter per numbering instance and level. A page
        // break ends a rendered list but does not create a new Word instance.
        for (let deeper = level + 1; deeper <= 8; deeper++) {
          const counter = `${numId}:${deeper}`;
          if (ctx.numbering.get(counter)?.restartAt === level + 1) ctx.nextListNumber.delete(counter);
        }
        const start = ordered ? ctx.nextListNumber.get(key) ?? numbering?.start ?? 1 : undefined;
        if (start !== undefined) ctx.nextListNumber.set(key, start + 1);
        // تغيّر نظام الترقيم عند المستوى الأعلى يبدأ قائمة جديدة (نقطية ثم مرقمة مثلًا).
        if (pending.length && info.list.level <= pending[0].level && (numId !== pending[0].numId || ordered !== pending[0].ordered || info.direction !== pending[0].direction)) flushList();
        const item = { level, ordered, numId, start, hideNumber: numbering?.format === "none", direction: info.direction };
        const breakAt = info.blocks.findIndex(block => block.type === "pageBreak");
        if (breakAt === -1) pending.push({ ...item, blocks: info.blocks });
        else {
          if (breakAt > 0) pending.push({ ...item, blocks: info.blocks.slice(0, breakAt) });
          flushList();
          out.push(info.blocks[breakAt]);
          const remainder = info.blocks.slice(breakAt + 1);
          if (breakAt === 0 && !remainder.some(block => block.type === "pageBreak"))
            pending.push({ ...item, blocks: remainder });
          else {
            out.push(...remainder);
            ctx.warnings.add("حُفظ فاصل داخل عنصر قائمة؛ راجع تسلسل الترقيم وتنسيق استمرار العنصر.");
          }
        }
      } else {
        flushList();
        out.push(...info.blocks);
      }
      const sectionStart = sectionBoundaries.get(el);
      if (sectionStart) {
        flushList();
        for (const key of ctx.nextListNumber.keys()) {
          if (ctx.numbering.get(key)?.restartAfterSection) ctx.nextListNumber.delete(key);
        }
        if (["nextPage", "oddPage", "evenPage"].includes(sectionStart) && out.at(-1)?.type !== "pageBreak")
          out.push({ type: "pageBreak" });
        if (["oddPage", "evenPage"].includes(sectionStart))
          ctx.warnings.add("نُقل فاصل القسم إلى صفحة جديدة دون فرض صفحة فردية أو زوجية.");
        if (sectionStart === "nextColumn")
          ctx.warnings.add("لم يُنقل فاصل عمود القسم لأن المستند يستخدم عمودًا واحدًا.");
        ctx.warnings.add("يستخدم MathPress إعدادات صفحة مشتركة للأقسام المستوردة.");
      }
    } else if (isW(el, "tbl")) {
      flushList();
      const t = await convertTable(el, ctx);
      if (t) out.push(t);
    } else if (isW(el, "sdt")) {
      flushList();
      const content = wChild(el, "sdtContent");
      if (content) out.push(...await convertBody(kids(content), ctx, allowLayout));
    }
  }
  flushList();
  return out;
}

/* ---------------------------------- الصفحة ---------------------------------- */

function readPage(body: Element): ImportResult["page"] {
  const sect = kids(body).find(c => isW(c, "sectPr")) ?? Array.from(body.getElementsByTagNameNS(W, "sectPr")).pop();
  if (!sect) return null;
  const sz = wChild(sect, "pgSz");
  const mar = wChild(sect, "pgMar");
  const w = Number(sz?.getAttributeNS(W, "w") ?? 0), h = Number(sz?.getAttributeNS(W, "h") ?? 0);
  const landscape = sz?.getAttributeNS(W, "orient") === "landscape" || (w > 0 && h > 0 && w > h);
  const mm = (name: string, dflt: number) => {
    const v = Number(mar?.getAttributeNS(W, name));
    return Number.isFinite(v) && v > 0 ? Math.min(40, Math.max(5, Math.round(v / 56.7))) : dflt;
  };
  return {
    orientation: landscape ? "landscape" : "portrait",
    marginsMm: { top: mm("top", 20), bottom: mm("bottom", 20), left: mm("left", 18), right: mm("right", 18) }
  };
}

/** أكبر صورة مرسومة في رؤوس الصفحات (الإطار/الورق الرسمي)؛ تُهمل الصور الصغيرة (الشعارات). */
async function readBackground(zip: JSZip): Promise<string | null> {
  let best: { area: number; dataUrl: string } | null = null;
  for (const hf of zip.file(/^word\/header\d*\.xml$/)) {
    const xml = parseXml(await readPart(zip, hf, "text"));
    const relFile = zip.file(hf.name.replace("word/", "word/_rels/") + ".rels");
    if (!relFile) continue;
    const rels = new Map<string, string>();
    for (const r of Array.from(parseXml(await readPart(zip, relFile, "text")).getElementsByTagName("Relationship"))) {
      const id = r.getAttribute("Id"), t = r.getAttribute("Target");
      if (id && t) rels.set(id, t);
    }
    for (const d of Array.from(xml.getElementsByTagNameNS(W, "drawing"))) {
      const ext = d.getElementsByTagNameNS(WP, "extent")[0];
      const blip = d.getElementsByTagNameNS(A, "blip")[0];
      const id = blip?.getAttributeNS(R, "embed");
      if (!ext || !id) continue;
      // 914400 EMU = بوصة؛ نتجاهل ما هو أصغر من ربع صفحة تقريبًا
      const wIn = Number(ext.getAttribute("cx")) / 914400, hIn = Number(ext.getAttribute("cy")) / 914400;
      const area = wIn * hIn;
      if (!(area > 0.25 * 8.27 * 11.69) || (best && best.area >= area)) continue;
      const target = rels.get(id);
      if (!target) continue;
      const path = target.startsWith("/") ? target.slice(1) : `word/${target}`.replace(/\/\.\//g, "/");
      const ext2 = path.split(".").pop()?.toLowerCase() ?? "";
      const mime = ext2 === "png" ? "image/png" : ext2 === "jpg" || ext2 === "jpeg" ? "image/jpeg" : ext2 === "webp" ? "image/webp" : null;
      const f = zip.file(path);
      if (!mime || !f) continue;
      best = { area, dataUrl: `data:${mime};base64,${await readPart(zip, f, "base64")}` };
    }
  }
  return best?.dataUrl ?? null;
}

/** يقرأ ملف .docx ويحوّله إلى محتوى المحرر (مع المعادلات) وتقرير بما تعذّر تحويله. */
export async function importDocx(buffer: ArrayBuffer): Promise<ImportResult> {
  if (buffer.byteLength > MAX_ARCHIVE_SIZE) throw new Error("ملف Word أكبر من 32 ميغابايت.");
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(buffer); } catch { throw new Error("الملف ليس بصيغة .docx صالحة (ملفات .doc القديمة غير مدعومة، احفظها من Word بصيغة docx)."); }
  if (Object.keys(zip.files).length > 5000) throw new Error("يحوي ملف Word عددًا كبيرًا من الأجزاء.");
  const docXml = await readXml(zip, "word/document.xml");
  if (!docXml) throw new Error("لم أجد محتوى المستند داخل الملف (word/document.xml).");

  const styles = readStyles(await readXml(zip, "word/styles.xml"));
  const numbering = readNumbering(await readXml(zip, "word/numbering.xml"));
  const rels = new Map<string, string>();
  const relDoc = await readXml(zip, "word/_rels/document.xml.rels");
  if (relDoc) {
    for (const r of Array.from(relDoc.getElementsByTagName("Relationship"))) {
      const id = r.getAttribute("Id"), target = r.getAttribute("Target");
      if (id && target) rels.set(id, target);
    }
  }

  const ctx: Ctx = {
    styles: styles.map, numbering, rels, zip, baseSz: styles.baseSz, baseCs: styles.baseCs,
    stats: { paragraphs: 0, headings: 0, lists: 0, tables: 0, images: 0, equations: 0, mathType: 0, unresolvedImages: 0 },
    warnings: new Set(), images: new Map(), nextListNumber: new Map()
  };

  const body = kids(docXml.documentElement).find(c => isW(c, "body"));
  if (!body) throw new Error("بنية المستند غير مفهومة (لا يوجد جسم).");
  let content = await convertBody(kids(body), ctx, true);
  if (!content.length) content = [{ type: "paragraph" }];

  if (ctx.stats.unresolvedImages > 0)
    ctx.warnings.add(`${ctx.stats.unresolvedImages} عنصر رسم أو صورة تعذّر نقله؛ تظهر علامة [صورة] في موضعه.`);
  if (ctx.stats.mathType > 0) {
    ctx.warnings.add(
      `${ctx.stats.mathType} معادلة بصيغة MathType لم تُحوَّل (وُضعت مكانها علامة [معادلة MathType]). في Word: من تبويب MathType اختر «Convert Equations» وحوّلها إلى «Office Math»، ثم احفظ الملف وأعد استيراده.`
    );
  }
  const footnotes = zip.file("word/footnotes.xml");
  if (footnotes && /<w:footnote\s[^>]*w:id="[1-9]/.test(await readPart(zip, footnotes, "text"))) {
    ctx.warnings.add("الحواشي السفلية لم تُستورد.");
  }
  if (Array.from(zip.file(/word\/(header|footer)\d*\.xml$/)).length) {
    ctx.warnings.add("رؤوس وتذييلات Word لم تُستورد؛ أضفها من «إعدادات الصفحة».");
  }
  const background = await readBackground(zip);
  if (background) ctx.warnings.add("صورة الرأس (الإطار/الورق الرسمي) استُوردت كخلفية لكل صفحة.");
  ctx.warnings.add("الخطوط الأصلية وتباعد الأسطر والأنماط المخصصة لا تُنقل؛ يُستخدم تنسيق المحرر.");

  return { content: { type: "doc", content }, stats: ctx.stats, warnings: Array.from(ctx.warnings), background, page: readPage(body) };
}
