import { designVariables } from "./creativeDesign";
import { chapterSheetNumbers, readChapterPublishing, type ChapterPublishing } from "./chapterPublishing";
import { indexFonts, insertPrintChapterContents, printedLessonHeadings, type PrintedIndexOptions } from "./printChapterContents";
import { breakReasons, type PaginationBreak } from "./paginationDiagnostics";
import { printAdvisories, type PrintAdvisory } from "./printPreflight";
import { updateFurnitureFields } from "./furnitureFields";
import PrintEditionDialog from "./PrintEditionDialog";
import {pageNumber, type PageFurniture} from "./pageFurniture";
import type { Watermark } from "./watermark";
import { pendingStudioImages, studioPrintSources } from "./StudioImage";
import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import type { Editor } from "@tiptap/core";
import { paginateForPrint } from "./PrintPagination";
import { loadJXG } from "./graph";

export type PrintOptions = { backgrounds: boolean; numbers: boolean; economical: boolean; grayscale?: boolean; watermark?: boolean; furniture?: boolean; chapterContents?: boolean; printedIndex?: PrintedIndexOptions; density?: "comfortable" | "balanced" | "compact" };

function nextFrame() {
  return new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
}

export function findPrintIssues(paper: HTMLElement, usableHeightMm: number): string[] {
  const issues: string[] = [];
  const editor = paper.querySelector<HTMLElement>(".print-pages");
  if (!editor) return issues;
  const box = editor.getBoundingClientRect();
  const css = getComputedStyle(editor.querySelector(".print-sheet-content") ?? editor);
  const left = box.left + parseFloat(css.paddingLeft);
  const right = box.right - parseFloat(css.paddingRight);
  const maxHeight = usableHeightMm * 96 / 25.4;
  const tooWide = (element: Element) => {
    if (element.closest(".fixed-page")) return false;
    const rect = element.getBoundingClientRect();
    return rect.left < left - 2 || rect.right > right + 2 || element.scrollWidth > element.clientWidth + 2;
  };
  if ([...editor.querySelectorAll("table")].some(tooWide)) issues.push("قد يتجاوز جدول عرض مساحة الطباعة.");
  if ([...editor.querySelectorAll("math-field")].some(tooWide)) issues.push("قد تتجاوز معادلة طويلة هامش الطباعة.");
  if ([...editor.querySelectorAll("img")].some(img => tooWide(img) || img.getBoundingClientRect().height > maxHeight))
    issues.push("تتجاوز صورة مساحة الطباعة المتاحة.");
  if ([...editor.querySelectorAll<HTMLElement>(".paper-header,.pg-footer")].some(zone =>
    zone.scrollHeight > zone.clientHeight+1 || zone.scrollWidth > zone.clientWidth+1))
    issues.push("يتجاوز محتوى الرأس أو التذييل المساحة المخصصة. زد الهامش أو اختصر النص.");
  if ([...editor.querySelectorAll<HTMLElement>("[data-frame-placed]:is(.furniture-lead,.furniture-center,.furniture-trail,.pg-footer-num)")].some(element =>
    element.scrollWidth > element.clientWidth + 2 || element.scrollHeight > element.clientHeight + 2))
    issues.push("مساحة عنصر في الإطار البصري أصغر من النص. وسّع العنصر أو قلّل حجم الخط.");
  return issues;
}

type Props = {
  paper: RefObject<HTMLElement>;
  editor: Editor;
  options: PrintOptions;
  onChange: (options: PrintOptions) => void;
  watermark?: Watermark;
  coverImage?: string;
  paperSize?: string;
  documentName: string;
  paperGeometry: { width: number; height: number; top: number; right: number; bottom: number; left: number };
  onClose: () => void;
  onPrint: () => void;
  selectedBlock?: Element | null;
  selectedOffset?: number;
};

export default function PrintPreview({ paper, editor, options, onChange, watermark, coverImage, paperSize = "A4", documentName, paperGeometry, onClose, onPrint, selectedBlock, selectedOffset }: Props) {
  const { width, height, top, right, bottom, left } = paperGeometry;
  const usableHeightMm = height - top - bottom;
  const [exportOpen, setExportOpen] = useState(false);
  const [pages, setPages] = useState(1);
  const [chapterIndex, setChapterIndex] = useState<{ title: string; page: number }[]>([]);
  const [pageBreaks, setPageBreaks] = useState<PaginationBreak[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [advisories, setAdvisories] = useState<PrintAdvisory[]>([]);
  const [layoutPending, setLayoutPending] = useState(true);
  const printWatermark = options.watermark === false || options.economical ? undefined : watermark;
  useEffect(() => {
    let active = true;
    const prepare = async () => {
      setLayoutPending(true);
      const element = paper.current;
      if (!element) return;
      const source = editor.view.dom;
      const images = [...source.querySelectorAll("img")].filter(image =>
        !image.closest(".no-print, .graph-box, .ProseMirror-separator, math-field"));
      const graph = source.querySelector(".graph-node");
      const furniture: PageFurniture | undefined = editor.storage.pagination.layout.furniture;
      const fonts = new Set(
        Object.values(furniture?.typography ?? {}).flatMap(({ font, bold }) =>
          font ? [`${bold ? 700 : 400} 10pt "${font}"`] : [])
      );
      const chapters = new Map<string, ChapterPublishing>();
      editor.state.doc.forEach(node => {
        if (node.type.name !== "fixedPage" || node.attrs.role !== "chapter") return;
        const settings = readChapterPublishing(node.attrs.chapterPublishing);
        if (settings) chapters.set(node.attrs.id, settings);
      });
      for (const settings of chapters.values()) {
        const font = designVariables(settings.identity)["--creative-font"];
        if (font) for (const weight of [400, 700]) fonts.add(`${weight} 10pt "${font}"`);
      }
      if (options.chapterContents && options.printedIndex?.font)
        fonts.add(`${options.printedIndex.size ?? 12}pt "${options.printedIndex.font}"`);
      const [, ...resourceResults] = await Promise.allSettled([
        document.fonts.ready,
        ...[...fonts].map(font => document.fonts.load(font, "الرياضيات 123")),
        ...(printWatermark?.kind==="image" ? [(() => {
          const image=new Image();
          image.src=printWatermark.value;
          return image.decode();
        })()] : []),
        ...(graph ? [loadJXG()] : []),
        ...images.map(async image => {
          await pendingStudioImages.get(image);
          const original = studioPrintSources.get(image);
          if (original) {
            const full = new Image();
            full.src = original;
            await full.decode();
          } else await image.decode();
        })
      ]);
      if (!active || editor.isDestroyed) return;
      await nextFrame();
      await nextFrame();
      if (!active) return;
      const target = element.querySelector<HTMLElement>(".print-pages");
      if (!target) return;
      target.dataset.printDensity = options.density ?? "original";
      const { headerText } = editor.storage.pagination.layout;
      const result = paginateForPrint(source, target, {
        headerText, footerText: editor.storage.pagination.footerText, selectedBlock, selectedOffset, watermark:printWatermark, hideFurniture:options.furniture===false, furniture, chapters
      });
      const bodySheets = [...target.querySelectorAll<HTMLElement>(".print-sheet")];
      let indexNumbers: ReturnType<typeof chapterSheetNumbers> | undefined;
      const contentsPages = options.chapterContents ? insertPrintChapterContents(target, usableHeightMm,
        (page, total) => pageNumber(page, total, furniture), options.printedIndex,
        (sheet, count) => (indexNumbers ??= chapterSheetNumbers(bodySheets, furniture, count)).get(sheet)?.label) : 0;
      const totalPages = result.pages + contentsPages;
      const sheets = [...target.querySelectorAll<HTMLElement>(".print-sheet")];
      const numbered = chapterSheetNumbers(sheets, furniture);
      let chapterNumber = 0;
      let lesson: string | undefined;
      let chapterActive = false;
      for (const sheet of sheets) {
        if (sheet.querySelector('[data-fixed-role="chapter"]')) {
          chapterNumber++;
          chapterActive = true;
          lesson = undefined;
        } else if (sheet.querySelector('[data-fixed-role="back"]')) {
          chapterActive = false;
          lesson = undefined;
        }
        const number = numbered.get(sheet);
        if (!number) continue;
        const headings = sheet.hasAttribute("data-chapter-contents") ? [] : printedLessonHeadings(sheet);
        updateFurnitureFields(sheet, {
          title: documentName, chapter: sheet.dataset.chapterTitle,
          chapterNumber: chapterActive ? chapterNumber : undefined, lesson: headings[0] ?? lesson,
          page: number.page, total: number.total
        });
        if (headings.length) lesson = headings.at(-1);
      }
      // Safari can defer decoding the actual print nodes even when the source
      // thumbnail and the separate original-image probe are already decoded.
      // Inserting the index can activate font faces that the original editor and
      // the font probe did not use. Flush the new layout before reading ready so
      // WebKit observes the font loads for those sheets.
      target.getBoundingClientRect();
      const [printedImages] = await Promise.all([
        Promise.allSettled([...target.querySelectorAll("img")].map(image => image.decode())),
        document.fonts.ready
      ]);
      if (!active) return;
      setPages(totalPages);
      setPageBreaks(result.breaks.map(item => ({ ...item, afterPage: item.afterPage + contentsPages })));
      setChapterIndex([...target.querySelectorAll<HTMLElement>(".print-sheet")].flatMap((sheet, index) =>
        sheet.querySelector('[data-fixed-role="chapter"]') ? [{ title: sheet.dataset.chapterTitle || "فصل", page: index + 1 }] : []));
      const warnings = findPrintIssues(element, usableHeightMm);
      if (target.querySelector(".print-sheet-fixed") && (width !== 210 || height !== 297))
        warnings.push("تتطلب صفحات التصميم الثابتة ورق A4 عمودياً. أعد مقاس الورق قبل تصدير PDF.");
      if ([...target.querySelectorAll(".fixed-frame")].some(frame => frame.scrollWidth > frame.clientWidth + 2 ||
        frame.scrollHeight > frame.clientHeight + 2)) warnings.push("يتجاوز محتوى إطار حدود صفحة التصميم. وسّع الإطار قبل تصدير PDF.");
      if ([...target.querySelectorAll(".print-sheet[data-chapter-contents] .print-sheet-content")].some(body => body.scrollHeight > body.clientHeight + 2))
        warnings.push("يتجاوز فهرس الفصول مساحة الصفحة. اختصر عناوين الفصول قبل التصدير.");
      if (result.overflow && !target.querySelector(".print-sheet-overflow")) warnings.push("توجد كتلة يتعذر تقسيمها ضمن مساحة صفحة واحدة.");
      if (resourceResults.some(result => result.status === "rejected")) warnings.push("تعذر تحميل بعض موارد الطباعة.");
      if ([...document.fonts].some(font => font.status === "error")) warnings.push("تعذر تحميل بعض خطوط الطباعة.");
      else if (document.fonts.status !== "loaded") warnings.push("تحميل الخطوط مستمر.");
      if (graph && [...element.querySelectorAll(".graph-node .graph-box")].some(box => !box.querySelector("svg")))
        warnings.push("لم يكتمل عرض بعض الرسوم.");
      if (printedImages.some(result => result.status === "rejected") &&
        ![...target.querySelectorAll("img")].some(image => !image.complete || !image.naturalWidth))
        warnings.push("تعذر تجهيز صورة داخل صفحات الطباعة.");
      setIssues(warnings);
      setAdvisories(printAdvisories(target, width, height, !!coverImage));
      setLayoutPending(false);
      if (selectedBlock) target.querySelector("[data-studio-print-anchor]")?.closest(".print-sheet")?.scrollIntoView({ block: "nearest" });
    };
    void prepare();
    return () => { active = false; };
  }, [editor, paper, usableHeightMm, selectedBlock, selectedOffset, printWatermark, options.furniture, options.density, options.chapterContents, options.printedIndex, documentName, width, height, coverImage]);

  useLayoutEffect(() => {
    if (layoutPending) return;
    const sheets = [...(paper.current?.querySelectorAll<HTMLElement>(".print-pages .print-sheet") ?? [])];
    for (const num of paper.current?.querySelectorAll(".print-pages .pg-footer-num") ?? []) num.textContent = "";
    const numbered = chapterSheetNumbers(sheets, editor.storage.pagination.layout.furniture);
    numbered.forEach(({ label }, sheet) => {
      const num = sheet.querySelector(".pg-footer-num");
      if (num && options.numbers) num.textContent = label;
    });
  }, [layoutPending, options.numbers, pages, paper, editor]);

  return (
    <section className="print-preview-tools no-print" aria-label="معاينة الطباعة">
      <div className="grow-row">
        <strong>معاينة الطباعة</strong>
        <span aria-live="polite">{layoutPending ? "جارٍ تجهيز الصفحات…" : `${pages} صفحة ${paperSize}`}</span>
        <button type="button" className="primary-action" disabled={layoutPending} onClick={() => setExportOpen(true)}>تصدير PDF تجريبي</button>
        <button type="button" disabled={layoutPending} onClick={onPrint} title="طباعة HTML مباشرة؛ قد تتجزأ الصفحات في Safari">طباعة / PDF</button>
        <button type="button" onClick={onClose}>العودة للتحرير</button>
      </div>
      <div className="grow-row">
        <label>كثافة تخطيط الطباعة
          <select aria-label="كثافة تخطيط الطباعة" value={options.density ?? "original"}
            onChange={event => {
              const density = event.target.value;
              onChange({ ...options, density: density === "comfortable" || density === "balanced" || density === "compact" ? density : undefined });
            }}>
            <option value="original">تنسيق المستند</option>
            <option value="comfortable">مريح</option>
            <option value="balanced">متوازن</option>
            <option value="compact">مدمج</option>
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={options.backgrounds}
          onChange={e => onChange({ ...options, backgrounds: e.target.checked })} /> خلفية الورق</label>
        <label className="check"><input type="checkbox" checked={options.numbers}
          onChange={e => onChange({ ...options, numbers: e.target.checked })} /> ترقيم الصفحات</label>
        <label className="check"><input type="checkbox" checked={options.economical}
          onChange={e => onChange({ ...options, economical: e.target.checked })} /> حبر اقتصادي</label>
        <label className="check"><input type="checkbox" checked={options.grayscale ?? false}
          onChange={e=>onChange({...options,grayscale:e.target.checked})}/> تدرج رمادي</label>
        <label className="check"><input type="checkbox" checked={options.furniture !== false}
          onChange={e=>onChange({...options,furniture:e.target.checked})}/> الرأس والتذييل</label>
        {watermark && !options.economical && <label className="check"><input type="checkbox" checked={options.watermark !== false}
          onChange={e=>onChange({...options,watermark:e.target.checked})}/> العلامة المائية</label>}
        <span className="muted">عطّل رؤوس المتصفح وتذييلاته من نافذة الطباعة إذا ظهرت خياراتها.</span>
        <span className="muted">المسار الموصى به: تصدير PDF المستقل ثم طباعته من عارض PDF. الطباعة المباشرة تجريبية وقد تضاعف الصفحات في Safari.</span>
      </div>
      <details className="print-diagnostics">
        <summary>تشخيص الطباعة</summary>
        <dl>
          <dt>الإصدار والبناء</dt><dd><bdi>{import.meta.env.VITE_APP_VERSION} · {import.meta.env.VITE_APP_BUILD}</bdi></dd>
          <dt>أبعاد الورقة</dt><dd><bdi>{width} × {height}</bdi> مم</dd>
          <dt>الهوامش</dt><dd>أعلى {top}، يمين {right}، أسفل {bottom}، يسار {left} مم</dd>
          <dt>ارتفاع المتن المتاح</dt><dd>{usableHeightMm} مم</dd>
          <dt>مساحة الرأس والتذييل</dt><dd>{top} مم للرأس · {bottom} مم للتذييل</dd>
          <dt>الصفحات المحسوبة</dt><dd>{layoutPending ? "جارٍ الحساب…" : pages}</dd>
          <dt>تحذيرات المعاينة</dt><dd>{layoutPending ? "جارٍ الفحص…" : issues.length}</dd>
        </dl>
        {!layoutPending && pageBreaks.length > 0 && <table aria-label="أسباب فواصل الصفحات">
          <thead><tr><th>بعد الصفحة</th><th>السبب</th><th>المتاح</th><th>المستخدم</th><th>ارتفاع التالي</th><th>العنصر والسياسة</th></tr></thead>
          <tbody>{pageBreaks.map(item => <tr key={item.afterPage}>
            <td>{item.afterPage}</td><td>{breakReasons[item.reason]}</td>
            <td>{Math.round(item.available)} px</td><td>{Math.round(item.used)} px</td>
            <td>{item.nextHeight === null ? "غير مقاس" : `${Math.round(item.nextHeight)} px`}</td>
            <td>{[item.element, item.policy].filter(Boolean).join(" · ") || "تلقائي"}</td>
          </tr>)}</tbody>
        </table>}
      </details>
      {chapterIndex.length > 0 && <details>
        <summary>فهرس الفصول في المعاينة</summary>
        <label><input type="checkbox" checked={!!options.chapterContents}
          onChange={event => onChange({ ...options, chapterContents: event.target.checked })}/> إدراج فهرس الفصول في PDF</label>
        {options.chapterContents && <fieldset>
          <legend>تنسيق الفهرس المطبوع</legend>
          <label><input type="checkbox" checked={!!options.printedIndex?.lessons}
            onChange={event => onChange({ ...options, printedIndex: { ...options.printedIndex, lessons: event.target.checked } })}/> إدراج عناوين الدروس</label>
          <label>خط الفهرس <select value={options.printedIndex?.font ?? ""} onChange={event => {
            const font = indexFonts.find(item => item === event.target.value);
            onChange({ ...options, printedIndex: { ...options.printedIndex, font } });
          }}><option value="">خط المستند</option>{indexFonts.map(font => <option key={font}>{font}</option>)}</select></label>
          <label>حجم خط الفهرس <input type="range" min={10} max={20} value={options.printedIndex?.size ?? 12}
            onChange={event => onChange({ ...options, printedIndex: { ...options.printedIndex, size: event.target.valueAsNumber } })}/></label>
          <label>محاذاة الفهرس <select value={options.printedIndex?.alignment ?? "start"} onChange={event => {
            const value = event.target.value;
            onChange({ ...options, printedIndex: { ...options.printedIndex, alignment: value === "center" || value === "end" ? value : "start" } });
          }}><option value="start">البداية</option><option value="center">الوسط</option><option value="end">النهاية</option></select></label>
          <label>تباعد الفهرس <input type="range" min={0} max={5} value={options.printedIndex?.spacing ?? 1}
            onChange={event => onChange({ ...options, printedIndex: { ...options.printedIndex, spacing: event.target.valueAsNumber } })}/></label>
        </fieldset>}
        <ol>{chapterIndex.map(chapter => <li key={chapter.page}>
          <button type="button" disabled={layoutPending} onClick={() => paper.current?.querySelectorAll(".print-sheet")[chapter.page - 1]?.scrollIntoView({ block: "start" })}>
            {chapter.title} · صفحة المعاينة {chapter.page}
          </button>
        </li>)}</ol>
      </details>}
      {exportOpen && paper.current && <PrintEditionDialog paper={paper.current} pages={pages}
        widthMm={width} heightMm={height} paperSize={paperSize} documentName={documentName}
        options={options} onOptions={onChange} hasWatermark={!!watermark} coverImage={coverImage}
        currentPage={Math.max(1, [...paper.current.querySelectorAll(".print-sheet")].findIndex(sheet =>
          sheet.querySelector("[data-studio-print-anchor]")) + 1)}
        blocked={layoutPending || issues.length > 0 || advisories.some(issue => issue.severity === "error")} onClose={() => setExportOpen(false)} />}
      {!layoutPending && (issues.length > 0 || advisories.length > 0) && <ul className="print-issues" aria-live="polite">
        {issues.map(issue => <li key={issue}>مانع لتصدير PDF: {issue}</li>)}
        {advisories.map(({ message, severity, page }) => <li key={`${page}-${message}`}>
          {severity === "error" ? "مانع لتصدير PDF: " : severity === "warning" ? "تحذير: " : "معلومة: "}{message}
          {page && <button type="button" onClick={() => paper.current?.querySelectorAll(".print-sheet")[page - 1]?.scrollIntoView({ block: "start" })}>
            الانتقال إلى الصفحة {page}
          </button>}
        </li>)}
      </ul>}
    </section>
  );
}
