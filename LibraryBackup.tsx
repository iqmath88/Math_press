import { useRef, useState } from "react";
import { exportArchive } from "./recoveryData";
import { inspectArchive, type RestorePlan } from "./archiveRestore";
import { restoreDocumentCopies } from "./storage";

export default function LibraryBackup({flush,refresh,download}:{
  flush:()=>Promise<boolean>; refresh:()=>Promise<void>; download:(blob:Blob,name:string)=>void
}) {
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const [status,setStatus] = useState("");
  const [plan,setPlan] = useState<RestorePlan|null>(null);
  async function run(action:()=>Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await action(); }
    catch { setStatus("تعذّرت العملية. لم تُستبدل أي مستندات أصلية. تحقّق من الملف والمساحة المتاحة."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <fieldset aria-label="النسخ الاحتياطي والاستعادة" style={{margin:"10px 0",padding:12,border:"1px solid #a89c8a",borderRadius:8}}>
    <legend>النسخ الاحتياطي والاستعادة</legend>
    <p>نسخة محلية للمستندات والمسودات والنسخ قبل الترقية. الحد 64 ميغابايت و500 سجل؛ لا تشمل إعدادات التطبيق والقوالب الخاصة.</p>
    <button type="button" disabled={busy} onClick={()=>void run(async()=>{
      setStatus("جارٍ تجهيز النسخة…");
      if (!await flush()) {setStatus("تعذّر حفظ العمل الحالي؛ صدّر المستند المفتوح أولاً.");return;}
      const result=await exportArchive();
      download(result.blob,"MathPress-library.mathbackup");
      setStatus("تم تجهيز النسخة الجماعية: "+result.count+" سجل؛ أصول صور مفقودة: "+result.missing+".");
    })}>تنزيل نسخة احتياطية للمكتبة</button>
    <label>فحص ملف النسخة الاحتياطية <input type="file" accept=".mathbackup" disabled={busy} onChange={event=>{
      const file=event.currentTarget.files?.[0];event.currentTarget.value="";
      if (!file) return;
      setPlan(null);
      void run(async()=>{
        setStatus("جارٍ التحقق من سلامة الملف…");
        const result=await inspectArchive(file);
        setPlan(result);
        setStatus("تم فحص الملف دون تعديل التخزين.");
      });
    }}/></label>
    {plan && <div>
      <p>صالحة للاستعادة: {plan.documents.length} · مستبعدة: {plan.skipped.length}</p>
      <ul style={{maxHeight:180,overflow:"auto"}}>{plan.documents.map((doc,i)=><li key={i}>{doc.title}</li>)}
        {plan.skipped.map((item,i)=><li key={"skip"+i}>{item.title} — {item.reason}؛ محفوظ داخل ملف النسخة الأصلي</li>)}</ul>
      <p>تُضاف المستندات الصالحة بمعرّفات جديدة. لن يُستبدل أي مستند، ولن يتغير المستند المفتوح. الاحتفاظ بملف النسخة ضروري للسجلات المستبعدة.</p>
      <button type="button" disabled={busy||!plan.documents.length} onClick={()=>void run(async()=>{
        const count=await restoreDocumentCopies(plan.documents);
        setPlan(null);
        setStatus("تمت استعادة "+count+" مستند كنسخ مستقلة.");
        await refresh();
      })}>استعادة المستندات الصالحة كنسخ جديدة</button>
      <button type="button" disabled={busy} onClick={()=>{setPlan(null);setStatus("أُلغيَت الاستعادة دون تعديل التخزين.");}}>إلغاء الاستعادة</button>
    </div>}
    <p role="status" aria-live="polite">{status}</p>
  </fieldset>;
}
