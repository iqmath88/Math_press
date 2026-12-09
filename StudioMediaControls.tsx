import {trianglePresets,triangleConstructions} from "./triangleStudio";
import {mediaPlacements,readMediaPlacement} from "./floatingStudio";
import { useState } from "react";
import { mediaDimension, mediaWidthLimit, pxPerMm } from "./mediaResize";
import { westernDigits } from "./numerals";
import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { drawShape, shapeOptions } from "./StudioShape";
import { storeImage } from "./imageAssets";

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href=url;anchor.download=name;anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};

export default function StudioMediaControls({editor,onNotice,showShapePicker}:{editor:Editor;onNotice:(message:string)=>void;showShapePicker:boolean}) {
  const selection=editor.state.selection;
  const selected=selection instanceof NodeSelection ? selection.node : null;
  const attrs=selected?.attrs ?? {};
  const image=selected?.type.name==="image";
  const shape=selected?.type.name==="studioShape";
  const graph=selected?.type.name==="graph";
  const [unit, setUnit] = useState<"mm" | "cm" | "px">("mm");
  const factor = unit === "px" ? pxPerMm : unit === "cm" ? 0.1 : 1;
  const media = () => {
    const dom = editor.view.nodeDOM(editor.state.selection.from);
    return dom instanceof HTMLElement ? dom.querySelector<HTMLElement>(".studio-image-frame, .graph-frame") ??
      (dom.matches(".studio-shape") ? dom : null) : null;
  };
  const previewSize = (frame: HTMLElement) => ({ widthMm: frame.offsetWidth / pxPerMm, heightMm: frame.offsetHeight / pxPerMm });
  const edit=(data:Record<string,unknown>)=>{
    const current=editor.state.selection;
    if(current instanceof NodeSelection && current.node.type===selected?.type) {
      const tr=editor.state.tr.setNodeMarkup(current.from,undefined,{...current.node.attrs,...data});
      editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,current.from)));
    }
  };
  const move = (direction: -1 | 1) => {
    const current = editor.state.selection;
    if (!(current instanceof NodeSelection) || !["studioShape","image"].includes(current.node.type.name)) return;
    const sibling = direction < 0 ? current.$from.nodeBefore : current.$to.nodeAfter;
    if (!sibling) return onNotice("لا يوجد موضع مجاور في هذا الاتجاه.");
    const target = direction < 0 ? current.from - sibling.nodeSize : current.to + sibling.nodeSize;
    const tr = editor.state.tr.delete(current.from,current.to);
    const pos = tr.mapping.map(target);
    tr.insert(pos,current.node);
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)).scrollIntoView());
    editor.view.focus();
  };
  const removeShape = () => {
    const current = editor.state.selection;
    if (!(current instanceof NodeSelection) || !["studioShape","image"].includes(current.node.type.name)) return;
    editor.view.dispatch(editor.state.tr.delete(current.from,current.to).scrollIntoView());
    editor.view.focus();
  };
  const number=(label:string,key:string,min:number,max:number,step=1,placeholder?:string)=><label>{label} <input type="number" min={min} max={max} step={step} placeholder={placeholder}
    value={attrs[key] ?? ""} onChange={event=>{
      const value=event.target.valueAsNumber;
      edit({[key]:Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : null});
    }}/></label>;
  const dimension = (key: "widthMm" | "heightMm", label: string) => {
    const stored = mediaDimension(attrs[key]);
    return <label>{label} ({unit === "mm" ? "مم" : unit === "cm" ? "سم" : "px"}) <input dir="ltr" type="number" min={5 * factor} step="any"
      placeholder="تلقائي" value={stored === null ? "" : Number((stored * factor).toFixed(2))}
      onChange={event => {
        const value = event.target.valueAsNumber / factor;
        const frame = media();
        if (!Number.isFinite(value)) return edit({ [key]: null });
        if (!frame) return;
        const page = editor.storage.pagination?.layout;
        const maxHeight = (page?.pageHeightMm ?? 297) - (page?.marginTopMm ?? 18) - (page?.marginBottomMm ?? 18) - 12;
        edit({ [key]: Math.max(5, Math.min(value, key === "widthMm" ? mediaWidthLimit(frame) : maxHeight)) });
      }} /></label>;
  };
  const resetSize = () => edit({ widthMm: shape ? 55 : null, heightMm: null });
  const fitWidth = () => {
    const frame = media();
    if (!frame) return;
    const size = previewSize(frame);
    if (!size.widthMm) return;
    const page = editor.storage.pagination?.layout;
    const maxHeight = (page?.pageHeightMm ?? 297) - (page?.marginTopMm ?? 18) - (page?.marginBottomMm ?? 18) - 12;
    const widthMm = Math.min(mediaWidthLimit(frame), maxHeight * size.widthMm / size.heightMm);
    edit({ widthMm, heightMm: Math.min(maxHeight, size.heightMm * widthMm / size.widthMm) });
  };
  async function replace(file?:File) {
    if(!file) return;
    try {
      const src=await storeImage(file);
      if(editor.isDestroyed) return;
      if(editor.state.selection instanceof NodeSelection && editor.state.selection.node===selected) edit({src});
      else onNotice("تغيّر تحديد الصورة. أعد اختيار الصورة المطلوب استبدالها.");
    } catch(error) {onNotice(String((error as Error).message));}
  }
  const shapeBlob = () => new Blob([new XMLSerializer().serializeToString(drawShape(attrs))],{type:"image/svg+xml"});
  async function png() {
    const url=URL.createObjectURL(shapeBlob());
    try {
      const image=new Image();
      image.src=url;
      await image.decode();
      const canvas=document.createElement("canvas");
      canvas.width=2400;canvas.height=1740;
      const context=canvas.getContext("2d");
      if(!context) throw new Error("تعذر تجهيز الصورة.");
      context.drawImage(image,0,0,2400,1740);
      canvas.toBlob(blob=>blob ? download(blob,"shape.png") : onNotice("تعذر تصدير الصورة."));
    } catch {onNotice("تعذر تصدير الصورة.");}
    finally {URL.revokeObjectURL(url);}
  }
  const dpi=() => {
    if(!image) return;
    const dom=editor.view.nodeDOM(selection.from);
    const element=dom instanceof Element ? dom.querySelector("img") : null;
    if(!element?.naturalWidth) return onNotice("لم تكتمل قراءة أبعاد الصورة.");
    const width=element.offsetWidth;
    if(!width) return onNotice("تعذر قياس عرض الصورة داخل الورقة.");
    const pixels=Number(element.dataset.originalWidth) || element.naturalWidth;
    const value=Math.round(pixels * 96 / width);
    onNotice(`الدقة الأفقية عند العرض المحدد: ${value} DPI${value<300 ? " · أقل من 300 DPI" : ""}`);
  };
  return <>
    {(showShapePicker || shape) && <label>الأشكال الهندسية <select value="" onChange={event=>{
      if (!event.target.value) return;
      const shape = {type:"studioShape",attrs:{kind:event.target.value,...(event.target.value==="triangle"?{trianglePreset:"scalene"}:{})}};
      const chain = editor.chain().focus();
      if (selection instanceof NodeSelection) chain.insertContentAt(selection.to,shape).run();
      else chain.insertContent(shape).run();
    }}><option value="">اختر شكلًا</option>{shapeOptions.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
    {(image || shape || graph) && <fieldset className="studio-media-properties">
      <legend>{image ? "خصائص الصورة" : graph ? "خصائص الرسم البياني" : "خصائص الشكل"}</legend>
      <label>وحدة القياس <select value={unit} onChange={event => setUnit(event.target.value as typeof unit)}>
        <option value="mm">mm</option><option value="cm">cm</option><option value="px">px</option>
      </select></label>
      {dimension("widthMm", "العرض")}
      {dimension("heightMm", "الارتفاع")}
      <label>موضع العنصر الأفقي <select aria-label="موضع العنصر الأفقي" value={readMediaPlacement(attrs.mediaPlacement)??""} onChange={e=>edit({mediaPlacement:readMediaPlacement(e.target.value)})}>
        <option value="">الموضع الأصلي</option>{mediaPlacements.map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <small>يحافظ هذا الوضع على سطر مستقل للعنصر، ولا يفعّل التفاف النص أو الطبقات بعد.</small>
      <label><input type="checkbox" checked={attrs.lockAspect !== false}
        onChange={event => edit({ lockAspect: event.target.checked ? null : false })} /> تثبيت التناسب عند سحب الزوايا</label>
      <button type="button" onClick={resetSize}>استعادة الحجم</button>
      <button type="button" onClick={fitWidth}>ملاءمة عرض الصفحة</button>
      {image && <button type="button" onClick={() => {
        const img = media()?.querySelector("img");
        if (!img?.naturalWidth) return;
        const frame = media()!;
        edit({ widthMm: Math.min((Number(img.dataset.originalWidth) || img.naturalWidth) / pxPerMm, mediaWidthLimit(frame)), heightMm: null });
      }}>الحجم الأصلي ضمن الهوامش</button>}
      {!graph && <>
      {number("الدوران","rotation",-360,360,1,"0")}
      {number("الشفافية","opacity",0,1,.1,"1")}
      <label>التسمية <input value={attrs[image?"caption":"label"] ?? ""} onChange={event=>edit({[image?"caption":"label"]:westernDigits(event.target.value)})}/></label>
      {image ? <>
        {number("القص من كل حافة (%)","crop",0,45,1,"0")}
        <details><summary>قص كل حافة على حدة</summary>
          {number("القص من الأعلى (%)","cropTop",0,45)}
          {number("القص من اليمين (%)","cropRight",0,45)}
          {number("القص من الأسفل (%)","cropBottom",0,45)}
          {number("القص من اليسار (%)","cropLeft",0,45)}
        </details>
        {number("سماكة الإطار","border",0,12,1,"0")}
        <label>محاذاة الصورة <select value={attrs.align ?? "start"} onChange={event=>edit({align:event.target.value})}>
          <option value="start">البداية</option><option value="center">وسط</option><option value="end">النهاية</option>
        </select></label>
        <label>استبدال الصورة <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={event=>{
          void replace(event.target.files?.[0]);event.target.value="";
        }}/></label>
        <button type="button" onClick={dpi}>فحص الدقة النقطية</button>
        <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>move(-1)}>نقل الصورة لأعلى</button>
        <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>move(1)}>نقل الصورة لأسفل</button>
      </> : <>
        {number("سماكة خط الشكل","weight",1,10,.25)}
        {attrs.kind==="triangle"&&<section className="triangle-studio" aria-label="Triangle Studio"><strong>Triangle Studio · المثلث الأكاديمي</strong>
          <label>نوع المثلث <select value={attrs.trianglePreset??""} onChange={e=>edit({trianglePreset:e.target.value||null,triangleConstruction:"none"})}><option value="">الشكل السابق</option>{trianglePresets.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
          {attrs.trianglePreset&&<>
          <label>الإنشاء الهندسي <select value={attrs.triangleConstruction??"none"} onChange={e=>edit({triangleConstruction:e.target.value})}>{triangleConstructions.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
          <label><input type="checkbox" checked={attrs.triangleMarks!==false} onChange={e=>edit({triangleMarks:e.target.checked})}/> علامات الزوايا القائمة وتساوي الأضلاع</label>
          <label><input type="checkbox" checked={attrs.triangleLabels!==false} onChange={e=>edit({triangleLabels:e.target.checked})}/> أسماء الرؤوس والنقاط</label>
          <label><input type="checkbox" checked={attrs.triangleAngles===true} onChange={e=>edit({triangleAngles:e.target.checked})}/> قياسات الزوايا المحسوبة</label>
          <label>تسميات الأضلاع AB، AC، BC <input maxLength={72} value={attrs.triangleSideLabels??""} onChange={e=>edit({triangleSideLabels:e.target.value})}/></label>
          </>}
        </section>}
        {["triangle","rectangle","square","circle"].includes(attrs.kind) && <>
          <label>قياس خط البُعد <input maxLength={50} value={attrs.dimension ?? ""} onChange={event=>edit({dimension:westernDigits(event.target.value)})}/></label>
          <label>أسماء النقاط، مفصولة بفاصلة <input maxLength={60} value={attrs.pointNames ?? ""} onChange={event=>edit({pointNames:westernDigits(event.target.value)})}/></label>
        </>}
        <label>لون الحدود <input type="color" value={attrs.stroke} onChange={event=>edit({stroke:westernDigits(event.target.value)})}/></label>
        <label>لون التعبئة <input type="color" value={attrs.fill} onChange={event=>edit({fill:event.target.value,filled:true})}/></label>
        <label><input type="checkbox" checked={attrs.filled===true} onChange={event=>edit({filled:event.target.checked})}/> تعبئة</label>
        <label><input type="checkbox" checked={attrs.dashed===true} onChange={event=>edit({dashed:event.target.checked})}/> خط متقطع</label>
        <button type="button" onClick={()=>{
          if (selected) editor.chain().focus().insertContentAt(selection.to,selected.toJSON()).run();
        }}>تكرار الشكل</button>
        <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>move(-1)}>نقل الشكل لأعلى</button>
        <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>move(1)}>نقل الشكل لأسفل</button>
        <button type="button" onMouseDown={event=>event.preventDefault()} onClick={removeShape}>حذف الشكل</button>
        <button type="button" onClick={()=>download(shapeBlob(),"shape.svg")}>تصدير SVG</button>
        <button type="button" onClick={()=>void png()}>تصدير PNG</button>
      </>}
      </>}
    </fieldset>}
  </>;
}
