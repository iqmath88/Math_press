import { processWatermark } from "./watermarkCleanup";
import { westernDigits } from "./numerals";
import { fileToDataUrl } from "./imageUtil";
import { defaultWatermark, type Watermark } from "./watermark";
import { useRef, useState } from "react";

export default function WatermarkSettings({value,onChange}:{value?:Watermark;onChange:(w?:Watermark)=>void}) {
  const [error,setError]=useState("");
  const [source, setSource] = useState("");
  const [comparison, setComparison] = useState<{ transparent:boolean; removed:number; png:string }>();
  const [color, setColor] = useState("#ffffff");
  const [tolerance, setTolerance] = useState(24);
  const operation = useRef(0);
  const inspect = async (remove: boolean) => {
    const asset = value?.original || source || value?.value;
    if (!asset) return;
    const version = ++operation.current;
    try {
      const result = await processWatermark(asset, remove ? color : undefined, tolerance);
      if (operation.current === version) {
        setSource(asset);
        setComparison(result);
        setError("");
      }
    } catch {
      if (operation.current === version) setError("تعذّرت معاينة الشعار.");
    }
  };
  const set=(patch:Partial<Watermark>)=>onChange({...value ?? defaultWatermark,...patch});
  return <fieldset className="setting-block">
    <legend>العلامة المائية</legend>
    <label>النوع <select aria-label="نوع العلامة المائية" value={value?.kind ?? ""} onChange={e=>{
      operation.current++;
      setSource("");
      setComparison(undefined);
      if (!e.target.value) onChange(undefined);
      else set({kind:e.target.value==="image"?"image":"text",value:"",original:undefined,rotation:e.target.value==="image"?0:defaultWatermark.rotation});
    }}><option value="">بلا علامة</option><option value="text">نص</option><option value="image">صورة أو شعار</option></select></label>
    {value && <>
      {value.kind==="text" ? <>
        <label>نص العلامة المائية <input value={value.value} maxLength={160} onChange={e=>set({value:westernDigits(e.target.value)})}/></label>
        <label>لون العلامة <input type="color" value={value.color} onChange={e=>set({color:e.target.value})}/></label>
      </> : <label>صورة العلامة المائية <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
        const file=e.currentTarget.files?.[0];
        if(!file) return;
        const version = ++operation.current;
        try {
          if(!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size>12_000_000) throw new Error();
          const data=await fileToDataUrl(file,800);
          if(data.length>2_000_000) throw new Error();
          if (operation.current !== version) return;
          setSource(data);setComparison(undefined);
          set({value:data,original:undefined});setError("");
        } catch {setError("تعذّر تحميل الصورة. اختر PNG أو JPEG أو WebP أصغر.");}
      }}/></label>}
      {value.kind === "image" && value.value && <details>
        <summary>تنظيف خلفية الشعار</summary>
        <p>تزيل الأداة اللون المتصل بحواف الصورة. افحص النتيجة قبل اعتمادها.</p>
        <label>لون خلفية الشعار <input type="color" value={color} onChange={e => setColor(e.target.value)} /></label>
        <label>حساسية الإزالة <input type="range" min="0" max="100" value={tolerance} onChange={e => setTolerance(e.target.valueAsNumber)} /></label>
        <div className="grow-row">
          <button type="button" onClick={() => void inspect(false)}>فحص الشفافية</button>
          <button type="button" onClick={() => void inspect(true)}>معاينة إزالة الخلفية</button>
        </div>
        {comparison && <div>
          <p role="status">{comparison.transparent ? "في المصدر شفافية حقيقية." : "المصدر معتم."} {comparison.removed > 0 && `أزيل ${comparison.removed} بكسل في المعاينة.`}</p>
          {comparison.removed > 0 && <>
            <div className="watermark-comparison"><img src={source} alt="قبل إزالة الخلفية" /><img src={comparison.png} alt="بعد إزالة الخلفية" /></div>
            <button type="button" onClick={() => {
              if (comparison.png.length > 2_000_000) { setError("النسخة المعالجة أكبر من حد حفظ العلامة."); return; }
              set({ value: comparison.png, original: source });
            }}>اعتماد الشعار المعالج</button>
            <a download="watermark.png" href={comparison.png}>تنزيل PNG شفاف</a>
          </>}

        </div>}
        {value.original && <button type="button" onClick={() => { set({ value: value.original, original: undefined }); setComparison(undefined); }}>استعادة الشعار الأصلي</button>}
      </details>}
      <label>شفافية العلامة ({Math.round(value.opacity*100)}%) <input type="range" min=".01" max=".65" step=".01" value={value.opacity} onChange={e=>set({opacity:e.target.valueAsNumber})}/></label>
      <label>دوران العلامة ({value.rotation}°) <input type="range" min="-180" max="180" value={value.rotation} onChange={e=>set({rotation:e.target.valueAsNumber})}/></label>
      <label>حجم العلامة ({value.size}) <input type="range" min="12" max="90" value={value.size} onChange={e=>set({size:e.target.valueAsNumber})}/></label>
      <div className="grow-row"><button type="button" onClick={()=>set({rotation:0})}>استقامة 0°</button><button type="button" onClick={()=>set({position:"center",repeat:false})}>توسيط</button><button type="button" onClick={()=>set({opacity:defaultWatermark.opacity,size:defaultWatermark.size,rotation:value.kind==="image"?0:defaultWatermark.rotation,position:"center",repeat:false})}>استعادة الضبط</button></div>
      {value.kind==="image" && <p className="muted">استخدم PNG بخلفية شفافة حقيقية. المربعات الرمادية المرسومة داخل الصورة ستظهر في التصدير أيضاً.</p>}
      <label>موضع العلامة <select value={value.position} onChange={e=>set({position:e.target.value as Watermark["position"]})}>
        <option value="top">أعلى</option><option value="center">وسط</option><option value="bottom">أسفل</option>
      </select></label>
      <label>الصفحات المستهدفة <select value={value.pages} onChange={e=>set({pages:e.target.value as Watermark["pages"]})}>
        <option value="all">الكل</option><option value="first">الأولى</option><option value="odd">الفردية</option><option value="even">الزوجية</option>
      </select></label>
      <label><input type="checkbox" checked={value.repeat} onChange={e=>set({repeat:e.target.checked})}/> تكرار داخل الصفحة</label>
    </>}
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
