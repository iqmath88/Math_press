import { DEFAULT_PRINT_DPI, PRINT_RESOLUTIONS, canvasPixelLimit, pagePixels, printTileEdge, printTiles, pdfPageDimensions, validatePdfPageSizes } from "./printEditionQuality";
import type { PrintOptions } from "./PrintPreview";
import { useEffect, useRef, useState } from "react";

type Props = {
  paper: HTMLElement;
  pages: number;
  widthMm: number;
  heightMm: number;
  paperSize: string;
  options: PrintOptions;
  onOptions: (options: PrintOptions) => void;
  documentName: string;
  currentPage: number;
  hasWatermark: boolean;
  coverImage?: string;
  blocked: boolean;
  onClose: () => void;
};

export default function PrintEditionDialog({ paper, pages, widthMm, heightMm, paperSize, options, onOptions, documentName, currentPage, hasWatermark, coverImage, blocked, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController>();
  const [includeCover,setIncludeCover]=useState(!!coverImage);
  const [first, setFirst] = useState(1);
  const [last, setLast] = useState(pages);
  const [dpi, setDpi] = useState(DEFAULT_PRINT_DPI);
  const [lossless,setLossless]=useState(false);
  const [filename, setFilename] = useState(documentName || "MathPress");
  const [progress, setProgress] = useState<number>();
  const [result, setResult] = useState<{ file: File; url: string; count: number; dpi: number; elapsed: number; tiles: number; unique: number; reused: number; cover: boolean; lossless:boolean }>();
  const [error, setError] = useState("");
  const busy = progress !== undefined;
  const valid = Number.isInteger(first) && Number.isInteger(last) && first >= 1 && last >= first && last <= pages;

  const pixels = pagePixels(widthMm, heightMm, dpi);
  const edge = printTileEdge(pixels.width, pixels.height, dpi, canvasPixelLimit(navigator));
  const tiled = edge < Math.max(pixels.width, pixels.height);
  const tileCount = [...printTiles(pixels.width, pixels.height, edge)].length;
  const rawMiB = pixels.width * pixels.height * 4 / 1048576;
  const bufferMiB = Math.min(pixels.width, edge + 16) * Math.min(pixels.height, edge + 16) * 4 / 1048576;
  const mode = options.economical ? "economy" : options.grayscale ? "gray" : "color";

  useEffect(() => {
    dialog.current?.showModal();
    return () => job.current?.abort();
  }, []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  async function generate() {
    if (!valid || blocked || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setProgress(0);
    setError("");
    setResult(undefined);
    const started = performance.now();
    let stats = { tiles: 0, unique: 0, reused: 0 };
    try {
      const { renderPrintEdition } = await import("./printEditionRaster");
      let blob = await renderPrintEdition(paper, {
        widthMm, heightMm, first, last, dpi, lossless, grayscale: !!options.grayscale, signal: controller.signal, onProgress: setProgress,
        onStats: value => { stats = value; },
        onTimings: timings => window.dispatchEvent(new CustomEvent("mathpress-pdf-timings", { detail: timings })),
      });
      controller.signal.throwIfAborted();
      if(coverImage&&includeCover){const {PDFDocument}=await import("pdf-lib");const pdf=await PDFDocument.load(await blob.arrayBuffer());const image=await pdf.embedPng(coverImage);const page=pdf.insertPage(0,[210/25.4*72,297/25.4*72]);page.drawImage(image,{x:0,y:0,width:page.getWidth(),height:page.getHeight()});blob=new Blob([new Uint8Array(await pdf.save()).buffer],{type:"application/pdf"});controller.signal.throwIfAborted();}
      const {PDFDocument:VerifyPDF}=await import("pdf-lib");
      const verified=await VerifyPDF.load(await blob.arrayBuffer());
      const expected=Array.from({length:last-first+1},()=>pdfPageDimensions(widthMm,heightMm));
      if(coverImage&&includeCover)expected.unshift(pdfPageDimensions(210,297));
      if(!validatePdfPageSizes(verified.getPages().map(p=>p.getSize()),expected))throw new Error("لم يجتز PDF التحقق من عدد الصفحات وأبعاد الورق.");
      controller.signal.throwIfAborted();
      const name = filename.trim().replace(/[\\/:*?"<>|]/g, "-").replace(/\.pdf$/i, "") || "MathPress";
      const file = new File([blob], name + ".pdf", { type: blob.type });
      setResult({ file, url: URL.createObjectURL(file), count: verified.getPageCount(), lossless, dpi, elapsed: (performance.now()-started)/1000, ...stats, cover: !!(coverImage&&includeCover) });
    } catch (cause) {
      setError(controller.signal.aborted ? "أُلغي التصدير." : cause instanceof Error ? cause.message : "تعذر إنشاء PDF.");
    } finally {
      job.current = undefined;
      setProgress(undefined);
    }
  }

  return <dialog ref={dialog} className="build-information print-edition-dialog no-print"
    aria-labelledby="print-edition-title" onClose={onClose}>
    <h2 id="print-edition-title">تصدير PDF · جودة الطباعة</h2>
    <p>{pages} صفحة {paperSize} · {widthMm > heightMm ? "أفقي" : "عمودي"} · {widthMm} × {heightMm} مم</p>
    <p>تتحول الصفحات إلى صور داخل PDF. البحث ونسخ النص غير متاحين. قد تختلف بعض التأثيرات البصرية.</p>
    {coverImage&&<label><input type="checkbox" checked={includeCover} disabled={busy} onChange={e=>setIncludeCover(e.target.checked)}/> إضافة الغلاف المستقل A4 (300 DPI، دون ترقيم، بالألوان الأصلية)</label>}
    {blocked && <p role="alert">عالج تحذيرات المعاينة قبل التصدير.</p>}
    <div className="grow-row">
      <label>اسم الملف <input value={filename} onChange={e => setFilename(e.target.value)} disabled={busy} /></label>
      <label>من <input type="number" min={1} max={pages} value={first} onChange={e => setFirst(+e.target.value)} disabled={busy} /></label>
      <label>إلى <input type="number" min={first} max={pages} value={last} onChange={e => setLast(+e.target.value)} disabled={busy} /></label>
      <label>الدقة <select value={dpi} onChange={e => setDpi(+e.target.value)} disabled={busy}>
        {PRINT_RESOLUTIONS.map(value => <option key={value} value={value}>{value} DPI</option>)}
      </select></label>
    </div>
    <div className="grow-row">
      <button type="button" disabled={busy} onClick={() => { setFirst(1); setLast(pages); }}>كل الصفحات</button>
      <button type="button" disabled={busy} onClick={() => { setFirst(currentPage); setLast(currentPage); }}>الصفحة الحالية</button>
      <label>مظهر <select value={mode} disabled={busy} onChange={e => {
        onOptions({ ...options, economical: e.target.value === "economy", grayscale: e.target.value === "gray" });
      }}><option value="color">ملون</option><option value="gray">رمادي</option><option value="economy">حبر اقتصادي</option></select></label>
      <label><input type="checkbox" checked={options.furniture !== false} disabled={busy}
        onChange={e => onOptions({ ...options, furniture: e.target.checked })} /> الرأس والتذييل</label>
      <label><input type="checkbox" checked={options.numbers} disabled={busy}
        onChange={e => onOptions({ ...options, numbers: e.target.checked })} /> ترقيم الصفحات</label>
      {hasWatermark && <label><input type="checkbox" checked={options.watermark !== false && !options.economical}
        disabled={busy || options.economical} onChange={e => onOptions({ ...options, watermark: e.target.checked })} /> العلامة المائية</label>}
    </div>
    <label><input type="checkbox" checked={lossless} disabled={busy} onChange={e=>setLossless(e.target.checked)}/> حفظ التفاصيل الدقيقة دون فقد (PNG؛ قد يزيد حجم الملف والذاكرة)</label>
    <section aria-label="تشخيص جودة PDF" style={{border:"1px solid #a9b8ca",borderRadius:8,padding:12,marginBlock:12}}>
      <h3>معلومات الدقة والذاكرة</h3>
      <p>أبعاد الصفحة: <bdi>{pixels.width} × {pixels.height}</bdi> بكسل · {dpi} DPI</p>
      <p>ذاكرة الصفحة الخام نظرياً: {rawMiB.toFixed(1)} MiB</p>
      <p>الحد التقريبي لمخزن الرسم الواحد: {bufferMiB.toFixed(1)} MiB</p>
      <p>نمط الرسم: {tiled ? "مجزّأ" : "صفحة كاملة"} · {tileCount} جزء لكل صفحة</p>
      <small>هذه تقديرات لمخزن البكسلات وليست حجم PDF أو إجمالي ذاكرة التطبيق. حجم الملف يُحسب بعد التصدير.</small>
    </section>
    {result && <section aria-live="polite" aria-label="تقرير التصدير" style={{border:"1px solid #a9b8ca",borderRadius:8,padding:12,marginBlock:12}}>
      <h3>تقرير التصدير المكتمل</h3>
      <p>تم التحقق من عدد صفحات PDF وأبعادها الفعلية · {result.lossless?"PNG دون فقد":"JPEG عالي الجودة"}</p>
      <p>حجم الملف النهائي: {(result.file.size / 1048576).toFixed(2)} MiB · {result.file.size.toLocaleString()} بايت</p>
      <p>عدد الصفحات: {result.count} · دقة الرسم المطلوبة: {result.dpi} DPI · الزمن: {result.elapsed.toFixed(1)} ثانية</p>
      <p>الأجزاء المرسومة: {result.tiles} · الصور الفريدة: {result.unique} · الأجزاء المعاد استخدامها: {result.reused}</p>
      {result.cover && <small>الغلاف مستقل عن إحصاءات الرسم وقد تختلف دقته.</small>}
      <p><small>الإحصاءات تصف عملية الرسم ولا تثبت وحدها سلامة المحتوى أو الدقة الفعلية لكل صورة داخل الملف.</small></p>
    </section>}
    {busy && <div aria-live="polite">
      <progress max={last - first + 1} value={progress} aria-label="تقدم التصدير" />
      <p>{progress === 0 ? "جارٍ تجهيز التصدير…" : progress === last - first + 1
        ? "جارٍ إنهاء ملف PDF…" : `جارٍ تصدير الصفحة ${first + Math.floor(progress ?? 0)} من ${last}…`}</p>
    </div>}
    {error && <p role="alert">{error}</p>}
    <div className="grow-row">
      <button type="button" onClick={() => void generate()} disabled={busy || !valid || blocked}>إنشاء PDF</button>
      {busy && <button type="button" onClick={() => job.current?.abort()}>إلغاء التصدير</button>}
      {result && <>
        <a href={result.url} download={result.file.name}>تنزيل PDF</a>
        <a href={result.url} target="_blank" rel="noopener">فتح PDF للطباعة</a>
        {navigator.canShare?.({ files: [result.file] }) && <button type="button" onClick={() => {
          void navigator.share({ files: [result.file] }).catch(cause => {
            if (!(cause instanceof DOMException && cause.name === "AbortError")) setError("تعذرت المشاركة. يمكنك تنزيل الملف.");
          });
        }}>مشاركة الملف</button>}
      </>}
      <form method="dialog"><button type="submit">إغلاق</button></form>
    </div>
    {result && <iframe title={`معاينة PDF الناتج · ${result.count} صفحة`} src={result.url} />}
  </dialog>;
}
