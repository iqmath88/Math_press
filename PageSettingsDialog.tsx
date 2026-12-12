import PublishingProfiles from "./PublishingProfiles";
import { publishingSettings, type PublishingSettings } from "./publishingProfiles";
import { defaultPageFrame, frameKinds, frameSafeInset, pageFrameUrl, decorationThemes } from "./pageFrame";
import { westernDigits } from "./numerals";
import {defaultFurniture,readPageFurniture,furniturePresets,numberStyles,pageNumber,defaultFurnitureDesign,furnitureStyle,readFurnitureDesign,type FurnitureDesign} from "./pageFurniture";
import WatermarkSettings from "./WatermarkSettings";
import {readWatermark} from "./watermark";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { fileToDataUrl } from "./imageUtil";
import type { MathPressDocument } from "./types";

export type PageDesignSection = "layout" | "background" | "watermark" | "furniture";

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
    if (target && section !== "layout") target.scrollIntoView?.({ block: "start" });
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
  const design=furniture?.design??defaultFurnitureDesign;
  const updateDesign=(patch:Partial<FurnitureDesign>)=>setFurniture(prev=>({...defaultFurniture,...prev,design:{...(prev?.design??defaultFurnitureDesign),...patch}}));
  const [designName,setDesignName]=useState("");
  const [savedDesigns,setSavedDesigns]=useState<Record<string,FurnitureDesign>>(()=>{try{const raw=JSON.parse(localStorage.getItem("mathpress:furniture-designs:1")??"{}");return Object.fromEntries(Object.entries(raw).filter(([,v])=>!!readFurnitureDesign(v)).slice(0,50)) as Record<string,FurnitureDesign>;}catch{return {};}});
  const [designError,setDesignError]=useState("");
  const saveDesign=()=>{const name=designName.trim().slice(0,60);if(!name)return;const next={...savedDesigns,[name]:design};if(Object.keys(next).length>50){setDesignError("الحد الأقصى 50 تصميماً.");return;}try{localStorage.setItem("mathpress:furniture-designs:1",JSON.stringify(next));setSavedDesigns(next);setDesignError("");}catch{setDesignError("تعذر حفظ التصميم.");}};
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
      <div ref={dialogRef} className="modal page-design-dialog" role="dialog" aria-modal="true" aria-label="إعدادات الصفحة" onClick={e => e.stopPropagation()}>
        <strong>تصميم وإعدادات الصفحة</strong>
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

        <div className="setting-block" data-page-design="background">
          <span className="setting-title">إطار الصفحة / خلفية شخصية</span>
          <strong>معرض زخارف الصفحة</strong>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:8}}>
            {decorationThemes.map(([id,label,color,kind,preset])=>{
              const sample={...defaultPageFrame,color,kind};
              return <button type="button" key={id} aria-pressed={frame?.kind===kind && frame?.color===color && furniture?.preset===preset}
                onClick={()=>{setFrame(sample);setFurniture({...defaultFurniture,...furniture,preset,rule:furniturePresets.find(item=>item[0]===preset)?.[2] ?? false});}}
                style={{display:"grid",justifyItems:"center",gap:6,padding:8}}>
                <span aria-hidden="true" style={{display:"block",width:70,aspectRatio:`${previewWidth} / ${previewHeight}`,backgroundColor:"#fff",backgroundImage:pageFrameUrl(sample,previewWidth,previewHeight),backgroundSize:"100% 100%",boxShadow:"0 1px 4px #0003"}}/>
                <span>{label}</span>
              </button>;
            })}
          </div>
          <p className="muted">اختيار الهوية ينسق الإطار وقالب الرأس والتذييل مع الحفاظ على النصوص الحالية.</p>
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

        <details className="setting-block" data-page-design="furniture" open={section === "furniture" || undefined}>
          <summary>خيارات الرأس والتذييل والترقيم</summary>
          <div className="hf-studio" dir="rtl">
          <h3>استوديو الرأس والتذييل</h3>
          <div className="hf-gallery" aria-label="معرض قوالب الرأس والتذييل">{furniturePresets.map(([id,label,rule])=><button type="button" key={id} aria-pressed={furniture?.preset===id} onClick={()=>setFurniture({...defaultFurniture,...furniture,preset:id,rule})}>
            <span className="hf-mini" data-furniture-preset={id}><span className="hf-mini-head" style={{borderBottom:rule?"2px solid currentColor":"none"}}>الفصل الثالث　 الرياضيات</span><span className="hf-mini-lines"/><span className="hf-mini-foot" style={{borderTop:rule?"1px solid currentColor":"none"}}>مدرس المادة　 1</span></span><span>{label}</span>
          </button>)}</div>
          <button type="button" onClick={()=>{setFurniture({...defaultFurniture,...furniture,preset:"academic",numberStyle:"academic",rule:true,design:{...defaultFurnitureDesign}});setNumbers(true);}}>اعتماد تنسيق الملزمة الأكاديمية</button>
          <p className="muted">يغيّر التصميم والترقيم دون استبدال النصوص الحالية.</p>
          <div className="hf-fields hf-text-fields">
          <h4>رأس الصفحة — يمين، وسط، يسار</h4>
          <label><span>رأس الصفحة (اسم المدرسة، المادة، التاريخ…)</span><input value={header} onChange={e=>setHeader(westernDigits(e.target.value))} placeholder="الجانب الأيمن"/></label>
          <label>وسط الرأس <input maxLength={140} value={furniture?.headerCenter ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,headerCenter:westernDigits(e.target.value)})}/></label>
          <label>النص المقابل في الرأس <input maxLength={140} value={furniture?.headerEnd ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,headerEnd:westernDigits(e.target.value)})}/></label>
          <h4>تذييل الصفحة — يمين، وسط، يسار</h4>
          <label><span>تذييل الصفحة</span><input value={footer} onChange={e=>setFooter(westernDigits(e.target.value))} placeholder="الجانب الأيمن"/></label>
          <label>وسط التذييل <input maxLength={140} value={furniture?.footerCenter ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,footerCenter:westernDigits(e.target.value)})}/></label>
          <label>النص المقابل في التذييل <input maxLength={140} value={furniture?.footerEnd ?? ""} onChange={e=>setFurniture({...defaultFurniture,...furniture,footerEnd:westernDigits(e.target.value)})}/></label>
          </div>
          <label>قالب الرأس والتذييل <select aria-label="قالب الرأس والتذييل" value={furniture?.preset ?? ""} onChange={event=>{
            const theme=furniturePresets.find(item=>item[0]===event.target.value);
            setFurniture({...defaultFurniture,...furniture,preset:theme?.[0],rule:theme?.[2] ?? furniture?.rule ?? false});
          }}>
            <option value="">افتراضي</option>
            {furniturePresets.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          <div className="hf-preview" aria-label="معاينة حية للرأس والتذييل" data-furniture-preset={furniture?.preset} style={furnitureStyle(furniture) as CSSProperties}>
            <div className="hf-preview-row" style={{borderBottom:furniture?.rule?"var(--hf-header-rule, 1px) solid currentColor":"none"}}><span>{header}</span><span>{furniture?.headerCenter}</span><span>{furniture?.headerEnd}</span></div>
            <div className="hf-preview-body">مساحة المحتوى الرياضي</div>
            <div className="hf-preview-row" style={{borderTop:furniture?.rule?"var(--hf-footer-rule, 1px) solid currentColor":"none"}}><span>{footer}</span><span>{furniture?.footerCenter}</span><span>{furniture?.footerEnd}{numbers&&<span className="pg-footer-num" data-number-style={furniture?.numberStyle??"classic"}>{pageNumber(1,12,furniture)}</span>}</span></div>
          </div>
          <div className="hf-fields">
          <label>شكل رقم الصفحة <select aria-label="شكل رقم الصفحة" value={furniture?.numberStyle ?? "classic"} onChange={e=>{const style=numberStyles.find(item=>item[0]===e.target.value);if(style)setFurniture({...defaultFurniture,...furniture,numberStyle:style[0]});}}>
            {numberStyles.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          </div><label className="check"><input type="checkbox" checked={numbers} onChange={e=>setNumbers(e.target.checked)}/> إظهار ترقيم الصفحات</label><div className="furniture-sample" data-furniture-preset={furniture?.preset}><span className="pg-footer-num" data-number-style={furniture?.numberStyle ?? "classic"}>{pageNumber(1,12,furniture)}</span></div>
          <label>بداية ترقيم الصفحات <input type="number" min="1" max="9999" value={furniture?.numberStart ?? 1}
            onChange={e=>{if(Number.isInteger(e.target.valueAsNumber)) setFurniture({...defaultFurniture,...furniture,numberStart:Math.max(1,Math.min(9999,e.target.valueAsNumber))});}} /></label>
          {doc.pageFurniture?.arabicDigits && <label><input type="checkbox" checked={furniture?.arabicDigits ?? false}
            onChange={e=>setFurniture({...defaultFurniture,...furniture,arabicDigits:e.target.checked})}/> الإبقاء على ترقيم المستند القديم</label>}
          <label><input type="checkbox" checked={furniture?.rule ?? false} onChange={e=>setFurniture({...defaultFurniture,...furniture,rule:e.target.checked})}/> خط فاصل للرأس والتذييل</label>
          <h4>تخصيص الخط والفواصل</h4>
          <label className="check"><input type="checkbox" checked={!!furniture?.design} onChange={e=>setFurniture(prev=>({...defaultFurniture,...prev,design:e.target.checked?{...defaultFurnitureDesign}:undefined}))}/> تخصيص مظهر الرأس والتذييل</label>
          {furniture?.design&&<div className="hf-fields">
            <label>لون النص والفواصل <input type="color" value={design.color} onChange={e=>updateDesign({color:e.target.value})}/></label>
            <label>نوع الخط <select value={design.font} onChange={e=>updateDesign({font:e.target.value})}>{["Noto Naskh Arabic","Cairo","Amiri"].map(font=><option key={font}>{font}</option>)}</select></label>
            <label>حجم الخط ({design.size} نقطة)<input type="range" min={8} max={16} step={0.5} value={design.size} onChange={e=>updateDesign({size:e.target.valueAsNumber})}/></label>
            <label>سماكة خط الرأس ({design.headerRule} px)<input type="range" min={0.5} max={4} step={0.5} value={design.headerRule} onChange={e=>updateDesign({headerRule:e.target.valueAsNumber})}/></label>
            <label>سماكة خط التذييل ({design.footerRule} px)<input type="range" min={0.5} max={4} step={0.5} value={design.footerRule} onChange={e=>updateDesign({footerRule:e.target.valueAsNumber})}/></label>
            <label>المسافة بين عناصر الرأس والتذييل ({design.gap} px)<input type="range" min={0} max={12} value={design.gap} onChange={e=>updateDesign({gap:e.target.valueAsNumber})}/></label>
          </div>}
          <div className="hf-fields">
            <label>اسم التصميم المخصص<input maxLength={60} value={designName} onChange={e=>setDesignName(e.target.value)}/></label>
            <button type="button" disabled={!designName.trim()} onClick={saveDesign}>حفظ تصميم الرأس والتذييل</button>
            <label>التصاميم المحفوظة<select value="" onChange={e=>{const d=savedDesigns[e.target.value];if(d){updateDesign(d);setDesignName(e.target.value);}}}><option value="">اختر تصميماً</option>{Object.keys(savedDesigns).map(name=><option key={name}>{name}</option>)}</select></label>
          </div>
          {designError&&<p role="alert">{designError}</p>}
          <button type="button" onClick={()=>setFurniture(undefined)}>استعادة الإعداد البسيط</button>
          </div>
        </details>
        <div data-page-design="watermark"><WatermarkSettings key={watermarkRevision} value={watermark} onChange={setWatermark}/></div>
        <div className="setting-block">
          <strong>معاينة تقريبية لتصميم الصفحة</strong>
          <label><input type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)} /> إظهار أدلة مساحة الكتابة</label>
          <div className="page-design-sample" aria-label="معاينة الإطار والعلامة المائية والهوامش"
            style={{aspectRatio: `${previewWidth} / ${previewHeight}`, backgroundImage: [frame && pageFrameUrl(frame, previewWidth, previewHeight), background && `url("${background}")`].filter(Boolean).join(", ") || undefined}}>
            <div className="page-design-safe" style={{borderColor: guides ? undefined : "transparent", top:`${(t ?? m.top)/previewHeight*100}%`,bottom:`${(b ?? m.bottom)/previewHeight*100}%`,left:`${(l ?? m.left)/previewWidth*100}%`,right:`${(r ?? m.right)/previewWidth*100}%`}}>
              <small>{header}</small>{guides && <span>مساحة الكتابة</span>}<small>{footer} {numbers && <span className="pg-footer-num" data-number-style={furniture?.numberStyle ?? "classic"}>{pageNumber(1,12,furniture)}</span>}</small>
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
        <div className="modal-actions">
          <button type="button" className="primary-action" disabled={!valid} onClick={apply}>تطبيق</button>
          <button type="button" onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}
