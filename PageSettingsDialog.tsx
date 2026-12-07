import { defaultAcademicFrame } from "./academicFrame";
import { pageNumberFormats, type PageNumbering } from "./pageFurnitureNumbering";
import PageFurnitureTypographyControls from "./PageFurnitureTypographyControls";
import PageFurnitureGallery from "./PageFurnitureGallery";
import PublishingProfiles from "./PublishingProfiles";
import { publishingSettings, type PublishingSettings } from "./publishingProfiles";
import { defaultPageFrame, frameKinds, frameSafeInset, pageFrameUrl } from "./pageFrame";
import { westernDigits } from "./numerals";
import {defaultFurniture,readPageFurniture,furniturePresets} from "./pageFurniture";
import WatermarkSettings from "./WatermarkSettings";
import {readWatermark} from "./watermark";
import { lazy, Suspense, useMemo, useEffect, useRef, useState } from "react";
import { fileToDataUrl } from "./imageUtil";
import type { MathPressDocument } from "./types";

const AcademicFrameStudio = lazy(() => import("./AcademicFrameStudio"));
export type PageDesignSection = "layout" | "background" | "watermark" | "furniture" | "academic";

type Props = {
  section?: PageDesignSection;
  doc: MathPressDocument;
  onApply: (patch: PublishingSettings) => void;
  onClose: () => void;
};

const MIN = 5;
const MAX = 40;

function parseMm(value: string): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n >= MIN && n <= MAX ? n : null;
}

export default function PageSettingsDialog({ doc, onApply, onClose, section = "layout" }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = dialogRef.current?.querySelector<HTMLElement>(`[data-page-design="${section}"]`);
    if (target && section !== "layout" && section !== "academic") target.scrollIntoView?.({ block: "start" });
  }, [section]);
  const m = doc.page.marginsMm;
  const [orientation, setOrientation] = useState(doc.page.orientation);
  const [top, setTop] = useState(String(m.top));
  const [bottom, setBottom] = useState(String(m.bottom));
  const [size, setSize] = useState(doc.page.size);
  const [left, setLeft] = useState(String(m.left));
  const [right, setRight] = useState(String(m.right));
  const [header, setHeader] = useState(doc.headerText);
  const [footer, setFooter] = useState(doc.footerText);
  const [numbers, setNumbers] = useState(doc.showPageNumbers);
  const [background, setBackground] = useState<string | null>(doc.background);
  const [frame, setFrame] = useState(doc.pageFrame);
  const [appearance, setAppearance] = useState(() => publishingSettings(doc));
  const [guides, setGuides] = useState(true);
  const [furniture,setFurniture]=useState(doc.pageFurniture);
  const designFurniture = useMemo(() => furniture?.academic ? furniture : {
    ...defaultFurniture, ...furniture, preset:"academic-frame" as const, academic:defaultAcademicFrame()
  }, [furniture]);
  const [watermarkRevision, setWatermarkRevision] = useState(0);
  const [watermark,setWatermark] = useState(doc.watermark);
  const [bgError, setBgError] = useState("");

  const pickBackground = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { setBgError("استخدم صورة PNG أو JPG."); return; }
    try { setBackground(await fileToDataUrl(file, 2000)); setBgError(""); } catch { setBgError("تعذر قراءة الصورة."); }
  };

  const t = parseMm(top), b = parseMm(bottom), l = parseMm(left), r = parseMm(right);
  const paperSizes: Record<string, [number, number]> = { A4:[210,297], A5:[148,210], A3:[297,420], Letter:[215.9,279.4], Legal:[215.9,355.6] };
  const dimensions = paperSizes[size] ?? paperSizes.A4;
  const [previewWidth, previewHeight] = orientation === "portrait" ? dimensions : [dimensions[1], dimensions[0]];
  const dragMark = useRef<{ x:number; y:number; size:number; mode:"size"|"position" } | null>(null);
  const valid = t !== null && b !== null && l !== null && r !== null && (!watermark || !!readWatermark(watermark));

  const currentSettings = (): PublishingSettings | undefined => {
    if (!valid) return;
    return {
      ...appearance,
      page: { size, orientation, marginsMm: { top: t, bottom: b, left: l, right: r } },
      headerText: header, footerText: footer, showPageNumbers: numbers, background,
      pageFrame: frame, watermark: readWatermark(watermark), pageFurniture: readPageFurniture(furniture)
    };
  };

  const apply = () => {
    const settings = currentSettings();
    if (settings) onApply(settings);
  };

  const previewProfile = (settings: PublishingSettings) => {
    const { page, headerText, footerText, showPageNumbers, background, watermark, pageFrame, pageFurniture } = settings;
    setAppearance(settings);
    setSize(page.size);
    setOrientation(page.orientation);
    setTop(String(page.marginsMm.top));
    setRight(String(page.marginsMm.right));
    setBottom(String(page.marginsMm.bottom));
    setLeft(String(page.marginsMm.left));
    setHeader(headerText);
    setFooter(footerText);
    setNumbers(showPageNumbers);
    setBackground(background);
    setWatermark(watermark);
    setWatermarkRevision(value => value + 1);
    setFurniture(pageFurniture);
    setFrame(pageFrame);
  };

  const preset = (mm: number) => {
    const value = String(mm);
    setTop(value);
    setBottom(value);
    setLeft(value);
    setRight(value);
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div ref={dialogRef} className={`modal page-design-dialog${section === "academic" ? " visual-frame-dialog" : ""}`} role="dialog" aria-modal="true" aria-label="إعدادات الصفحة" onClick={e => e.stopPropagation()}>
        <strong>تصميم وإعدادات الصفحة</strong>
        {section === "academic" && <div data-page-design="academic">
          <Suspense fallback={<p role="status">جارٍ تحميل الاستوديو…</p>}>
            <AcademicFrameStudio furniture={designFurniture} title={doc.title} dimensions={[previewWidth,previewHeight]} margins={[t??m.top,r??m.right,b??m.bottom,l??m.left]}
              applyMargins={([top,right,bottom,left]) => {
                setTop(String(top)); setRight(String(right)); setBottom(String(bottom)); setLeft(String(left));
              }}
              editText={(zone, value) => {
                const text = westernDigits(value);
                if (zone === "headerLead") setHeader(text);
                else if (zone === "footerLead") setFooter(text);
                else setFurniture({...designFurniture,[zone]:text});
              }}
              textFormat={(zone, value) => setFurniture({...designFurniture,typography:{...designFurniture.typography,[zone]:value}})} teacher={header} setTeacher={text => {setHeader(text); if (!furniture?.academic) setFurniture(designFurniture);}} footer={footer}
              update={academic => setFurniture(previous => ({...defaultFurniture,...previous,preset:academic.header.placement || academic.footer.placement ? "academic-frame-visual" : "academic-frame",academic}))}/>
          </Suspense>
        </div>}
        <details className="page-design-precision" open={section !== "academic" || undefined}>
          <summary>إعدادات الصفحة الدقيقة</summary>
        <label data-page-design="layout">حجم الورق <select value={size} onChange={event=>setSize(event.target.value as typeof size)}>
          <option>A4</option><option>A5</option><option>A3</option><option>Letter</option><option>Legal</option>
        </select></label>

        <div className="setting-block">
          <span className="setting-title">الاتجاه</span>
          <div className="seg">
            <button type="button" className={orientation === "portrait" ? "on" : ""} onClick={() => setOrientation("portrait")}>عمودي</button>
            <button type="button" className={orientation === "landscape" ? "on" : ""} onClick={() => setOrientation("landscape")}>أفقي</button>
          </div>
        </div>

        <div className="setting-block">
          <span className="setting-title">الهوامش (مم)</span>
          <div className="grow-row">
            <label className="gfield"><span>أعلى</span><input dir="ltr" className="num" inputMode="decimal" value={top} onChange={e => setTop(westernDigits(e.target.value))} /></label>
            <label className="gfield"><span>أسفل</span><input dir="ltr" className="num" inputMode="decimal" value={bottom} onChange={e => setBottom(westernDigits(e.target.value))} /></label>
            <label className="gfield"><span>يمين</span><input dir="ltr" className="num" inputMode="decimal" value={right} onChange={e => setRight(westernDigits(e.target.value))} /></label>
            <label className="gfield"><span>يسار</span><input dir="ltr" className="num" inputMode="decimal" value={left} onChange={e => setLeft(westernDigits(e.target.value))} /></label>
          </div>
          <div className="grow-row">
            <button type="button" onClick={() => preset(12)}>ضيقة 12</button>
            <button type="button" onClick={() => preset(18)}>متوسطة 18</button>
            <button type="button" onClick={() => preset(25)}>واسعة 25</button>
          </div>
          {!valid && <div className="gerror" role="alert">الهوامش يجب أن تكون بين {MIN} و{MAX} مم.</div>}
        </div>

        <label className="gfield grow"><span>رأس الصفحة (اسم المدرسة، المادة، التاريخ…)</span>
          <input value={header} onChange={e => setHeader(westernDigits(e.target.value))} placeholder="يظهر أعلى كل صفحة" />
        </label>
        <label className="gfield grow"><span>تذييل الصفحة</span>
          <input value={footer} onChange={e => setFooter(westernDigits(e.target.value))} placeholder="يظهر أسفل كل صفحة" />
        </label>
        <label className="check"><input type="checkbox" checked={numbers} onChange={e => setNumbers(e.target.checked)} /> إظهار ترقيم الصفحات</label>

        <div className="setting-block" data-page-design="background">
          <span className="setting-title">إطار الصفحة / خلفية شخصية</span>
          <label>نمط إطار الصفحة <select value={frame?.kind ?? ""} onChange={event => {
            const kind = frameKinds.find(([id]) => id === event.target.value)?.[0];
            setFrame(kind ? { ...defaultPageFrame, ...frame, kind } : undefined);
          }}>
            <option value="">بلا إطار</option>
            {frameKinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          {frame && <div className="grow-row">
            <label>لون الإطار <input type="color" value={frame.color} onChange={e => setFrame({ ...frame, color: e.target.value })} /></label>
            <label>سماكة الإطار (مم) <input type="range" min=".15" max="2" step=".05" value={frame.thickness}
              onChange={e => setFrame({ ...frame, thickness: e.target.valueAsNumber })} /> {frame.thickness}</label>
            <label>بعد الإطار عن الحافة (مم) <input type="range" min="2" max="25" step=".5" value={frame.inset}
              onChange={e => setFrame({ ...frame, inset: e.target.valueAsNumber })} /> {frame.inset}</label>
            <label>شفافية الإطار <input type="range" min=".1" max="1" step=".05" value={frame.opacity}
              onChange={e => setFrame({ ...frame, opacity: e.target.valueAsNumber })} /> {Math.round(frame.opacity * 100)}%</label>
          </div>}
          {frame && Math.min(t ?? m.top, b ?? m.bottom, l ?? m.left, r ?? m.right) < frameSafeInset(frame) &&
            <p role="status">قد يقترب المتن أو رقم الصفحة من الإطار. راجع الهوامش ومعاينة الطباعة.</p>}
          <div className="grow-row">
            <label className="file-btn">
              {background ? "تغيير الصورة" : "اختيار صورة"}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => { void pickBackground(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {background && <button type="button" onClick={() => setBackground(null)}>إزالة الخلفية</button>}
          </div>
          {background && <img className="bg-thumb" src={background} alt="معاينة الخلفية" />}
          <p className="muted">تُمدَّد صورة الإطار على كامل الصفحة وتتكرر في كل صفحة. اختر صورة بنسبة الورق، واضبط الهوامش أعلاه لتجنب الزخارف. يمكنك إيقاف الترقيم إذا تداخل مع الإطار.</p>
          {bgError && <div className="gerror" role="alert">{bgError}</div>}
        </div>

        <details className="setting-block" data-page-design="furniture" open={section === "furniture" || section === "academic" || undefined}>
          <summary>خيارات الرأس والتذييل والترقيم</summary>
          <label>قالب الرأس والتذييل <select aria-label="قالب الرأس والتذييل" value={(furniture?.preset?.startsWith("studio:") || furniture?.academic) ? "" : furniture?.preset ?? ""} onChange={event=>{
            const theme=furniturePresets.find(item=>item[0]===event.target.value);
            setFurniture({...defaultFurniture,...furniture,preset:theme?.[0],academic:undefined,typography:undefined,numbering:undefined,rule:theme?.[2] ?? furniture?.rule ?? false});
          }}>
            <option value="">افتراضي</option>
            {furniturePresets.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          {furniture?.preset && !furniture.preset.startsWith("studio:") && <div className="furniture-sample" data-furniture-preset={furniture.preset}
            data-furniture-rule={furniture.rule || undefined}>
            <span>{header || "رأس الصفحة"}</span><span>{furniture.headerCenter || "عنوان الملزمة"}</span><span>{furniture.headerEnd || "الرياضيات"}</span>
          </div>}
          <PageFurnitureGallery preset={furniture?.preset} header={[header,furniture?.headerCenter,furniture?.headerEnd]}
            footer={[footer,furniture?.footerCenter,furniture?.footerEnd]} rule={furniture?.rule ?? false} typography={furniture?.typography}
            select={preset => setFurniture({...defaultFurniture,...furniture,preset,academic:undefined,typography:preset ? furniture?.typography : undefined,numbering:preset ? furniture?.numbering : undefined})}/>
          {(furniture?.preset?.startsWith("studio:") || furniture?.academic) && <PageFurnitureTypographyControls value={furniture.typography}
            onChange={typography => setFurniture({...defaultFurniture,...furniture,typography})}/>}
          {furniture?.academic && <p className="muted">حقول النص المتغيرة في الرأس والتذييل <code dir="ltr">{"{{title}}, {{chapter}}, {{chapterNumber}}, {{lesson}}, {{page}}, {{total}}"}</code></p>}
          <label>وسط الرأس <input maxLength={140} value={furniture?.headerCenter ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,headerCenter:westernDigits(e.target.value)})}/></label>
          <label>وسط التذييل <input maxLength={140} value={furniture?.footerCenter ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,footerCenter:westernDigits(e.target.value)})}/></label>
          <label>النص المقابل في الرأس <input maxLength={140} value={furniture?.headerEnd ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,headerEnd:westernDigits(e.target.value)})}/></label>
          <label>النص المقابل في التذييل <input maxLength={140} value={furniture?.footerEnd ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,footerEnd:westernDigits(e.target.value)})}/></label>
          <label>بداية ترقيم الصفحات <input type="number" min="1" max="9999" value={furniture?.numberStart ?? 1}
            onChange={e=>{if(Number.isInteger(e.target.valueAsNumber)) setFurniture({...defaultFurniture,...furniture,numberStart:Math.max(1,Math.min(9999,e.target.valueAsNumber))});}} /></label>
          {(furniture?.preset?.startsWith("studio:") || furniture?.academic) && <>
            <label>صيغة رقم الصفحة <select value={furniture.numbering?.format ?? ""} onChange={event => setFurniture({
              ...furniture, numbering: {...furniture.numbering, format:(event.target.value || undefined) as PageNumbering["format"]}
            })}>
              <option value="">صيغة القالب</option>
              {pageNumberFormats.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </select></label>
            {furniture.numbering?.format === "prefix" && <label>بادئة رقم الصفحة
              <input maxLength={30} value={furniture.numbering.prefix ?? ""} onChange={event => setFurniture({
                ...furniture, numbering:{...furniture.numbering, prefix:event.target.value}
              })}/>
            </label>}
            <label><input type="checkbox" checked={furniture.numbering?.hideFirst ?? false} onChange={event => setFurniture({
              ...furniture, numbering:{...furniture.numbering, hideFirst:event.target.checked}
            })}/> إخفاء رقم الصفحة الأولى</label>
          </>}
          {doc.pageFurniture?.arabicDigits && <label><input type="checkbox" checked={furniture?.arabicDigits ?? false}
            onChange={e=>setFurniture({...defaultFurniture,...furniture,arabicDigits:e.target.checked})}/> الإبقاء على ترقيم المستند القديم</label>}
          <label><input type="checkbox" checked={furniture?.rule ?? false} onChange={e=>setFurniture({...defaultFurniture,...furniture,rule:e.target.checked})}/> خط فاصل للرأس والتذييل</label>
          <button type="button" onClick={()=>setFurniture(undefined)}>استعادة الإعداد البسيط</button>
        </details>
        <div data-page-design="watermark"><WatermarkSettings key={watermarkRevision} value={watermark} onChange={setWatermark}/></div>
        <div className="setting-block">
          <strong>معاينة تقريبية لتصميم الصفحة</strong>
          <label><input type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)} /> إظهار أدلة مساحة الكتابة</label>
          <div className="page-design-sample" aria-label="معاينة الإطار والعلامة المائية والهوامش"
            style={{aspectRatio: `${previewWidth} / ${previewHeight}`, backgroundImage: [frame && pageFrameUrl(frame, previewWidth, previewHeight), background && `url("${background}")`].filter(Boolean).join(", ") || undefined}}>
            <div className="page-design-safe" style={{borderColor: guides ? undefined : "transparent", top:`${(t ?? m.top)/previewHeight*100}%`,bottom:`${(b ?? m.bottom)/previewHeight*100}%`,left:`${(l ?? m.left)/previewWidth*100}%`,right:`${(r ?? m.right)/previewWidth*100}%`}}>
              <small>{header}</small>{guides && <span>مساحة الكتابة</span>}<small>{footer} {numbers ? "1" : ""}</small>
              {watermark?.value && <div className="page-design-watermark-control" style={{width:watermark.kind==="image"?`${watermark.size}%`:"90%",top:watermark.position==="top"?"16%":watermark.position==="bottom"?"84%":"50%"}}>
                <div className="page-design-watermark-art" style={{opacity:watermark.opacity,transform:`rotate(${watermark.rotation}deg)`,color:watermark.color,fontSize:watermark.kind==="text"?`${watermark.size*.32}px`:undefined}}>
                  {watermark.kind === "image" ? <img src={watermark.value} alt="" draggable={false}/> : watermark.value}
                </div>
                <button type="button" className="watermark-move-grip" aria-label="نقل العلامة بين أعلى ووسط وأسفل" title="اسحب لتغيير موضع العلامة"
                  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);dragMark.current={x:e.clientX,y:e.clientY,size:watermark.size,mode:"position"};}}
                  onPointerMove={e=>{if(dragMark.current?.mode!=="position")return;const rect=e.currentTarget.closest(".page-design-safe")?.getBoundingClientRect();if(!rect?.height)return;const ratio=(e.clientY-rect.top)/rect.height;setWatermark(w=>w?{...w,position:ratio<.33?"top":ratio>.67?"bottom":"center"}:w);}}
                  onPointerUp={()=>{dragMark.current=null;}} onPointerCancel={()=>{dragMark.current=null;}} onLostPointerCapture={()=>{dragMark.current=null;}}>↕</button>
                <button type="button" className="watermark-size-grip" aria-label="تغيير حجم العلامة المائية بالسحب" title="اسحب لتغيير الحجم"
                  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);dragMark.current={x:e.clientX,y:e.clientY,size:watermark.size,mode:"size"};}}
                  onPointerMove={e=>{const drag=dragMark.current;if(drag?.mode!=="size")return;const rect=e.currentTarget.closest(".page-design-safe")?.getBoundingClientRect();if(!rect?.width)return;const size=Math.max(12,Math.min(90,Math.round(drag.size+(e.clientX-drag.x)*200/rect.width)));setWatermark(w=>w?{...w,size}:w);}}
                  onPointerUp={()=>{dragMark.current=null;}} onPointerCancel={()=>{dragMark.current=null;}} onLostPointerCapture={()=>{dragMark.current=null;}}>↔</button>
              </div>}
            </div>
          </div>
          <p className="muted">اسحب ↕ لاختيار أعلى أو وسط أو أسفل، واسحب ↔ لتغيير الحجم مع حفظ التناسب. المعاينة تقريبية؛ راجع معاينة الطباعة للأبعاد النهائية.</p>
        </div>

        {orientation === "landscape" && (
          <p className="muted">ملاحظة: بعض المتصفحات (خصوصًا Safari على الآيباد) قد تتجاهل الاتجاه الأفقي عند الطباعة؛ إن حدث ذلك اختر الاتجاه الأفقي من نافذة الطباعة نفسها.</p>
        )}

        <PublishingProfiles current={currentSettings} apply={previewProfile} />
        </details>
        <div className="modal-actions">
          <button type="button" className="primary-action" disabled={!valid} onClick={apply}>تطبيق</button>
          <button type="button" onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}
