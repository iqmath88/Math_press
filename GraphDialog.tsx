import {CALCULUS_LABELS,analyzeCalculus,type CalculusMode} from "./graphCalculus";
import { westernDigits } from "./numerals";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildGeometry,moveStandalonePoint,roundPoint,type XY,type GeometryTool } from "./graphGeometry";
import { parseGraphCommand, graphItemSummary } from "./graphStudioParser";
import { Plus, Trash2 } from "lucide-react";
import { mountGraph, type GraphHandle } from "./graph";
import {
  GRAPH_COLORS, ITEM_LABELS, defaultGraphSpec, graphAspect, newItem, parsePoints, validateItem, validateSpec,
  type GraphItem, type GraphItemType, type GraphSpec
} from "./graphSpec";

type Props = {
  initial: GraphSpec | null;
  onSave: (spec: GraphSpec) => void;
  onClose: () => void;
};

const WIDTHS = [30, 40, 50, 60, 80, 100];
const TYPES = Object.keys(ITEM_LABELS) as GraphItemType[];

function Preview({ spec, valid, interactive, onPick, onDragPoint }: { spec: GraphSpec; valid: boolean; interactive:boolean; onPick:(p:XY)=>void; onDragPoint:(a:XY,b:XY)=>void }) {
  const ref = useRef<HTMLDivElement>(null);
  const handle = useRef<GraphHandle | null>(null);
  const gesture=useRef<{id:number;start:XY;clientX:number;clientY:number}|null>(null);
  useEffect(() => {
    if (!ref.current) return;
    handle.current = mountGraph(ref.current, spec);
    return () => { handle.current?.destroy(); handle.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (valid) handle.current?.update(spec); }, [spec, valid]);
  const aspect = valid ? graphAspect(spec) : 1;
  return (
    <div className="graph-preview">
      <div ref={ref} className="graph-box" data-interactive={interactive} onPointerDown={e=>{if(!interactive||!valid||!e.isPrimary||e.button!==0)return;const start=handle.current?.coordinates(e.clientX,e.clientY);if(!start)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);gesture.current={id:e.pointerId,start,clientX:e.clientX,clientY:e.clientY};}} onPointerCancel={()=>{gesture.current=null;}} onLostPointerCapture={()=>{gesture.current=null;}} onPointerUp={e=>{const g=gesture.current;gesture.current=null;if(!g||g.id!==e.pointerId)return;const p=handle.current?.coordinates(e.clientX,e.clientY);if(!p)return;if(Math.hypot(e.clientX-g.clientX,e.clientY-g.clientY)>8)onDragPoint(g.start,p);else onPick(p);}} style={{ aspectRatio: String(aspect), width: `min(100%, ${Math.min(420, 300 * aspect)}px, ${Math.min(46, 34 * aspect)}dvh)` }} />
    </div>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="اللون">
      {GRAPH_COLORS.map(c => (
        <button
          key={c} type="button" role="radio" aria-checked={value === c} aria-label={c}
          className={`swatch${value === c ? " on" : ""}`} style={{ background: c }} onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

function Field(props: { label: string; children: React.ReactNode; grow?: boolean }) {
  return <label className={`gfield${props.grow ? " grow" : ""}`}><span>{props.label}</span>{props.children}</label>;
}

function CalculusResults({item}:{item:Extract<GraphItem,{type:"calculus"}>}){
 const result=useMemo(()=>{try{return analyzeCalculus(item);}catch{return null;}},[item]);
 if(!result)return null;
 return <div className="graph-calculus-results" aria-live="polite">{result.points.map(p=><div key={p.label} dir="ltr">{p.label} ≈ ({Number(p.x.toPrecision(7))}, {Number(p.y.toPrecision(7))})</div>)}{result.line&&<div dir="ltr">{Math.abs(result.line[1][0]-result.line[0][0])<1e-10?"x ≈ "+Number(result.line[0][0].toPrecision(7)):"m ≈ "+Number(((result.line[1][1]-result.line[0][1])/(result.line[1][0]-result.line[0][0])).toPrecision(7))}</div>}{!result.points.length&&!result.curve&&!result.line&&<span>لم تُكتشف نقاط ضمن المجال؛ لا يعني ذلك عدم وجودها.</span>}</div>;
}

function ItemEditor({ item, error, onChange, onDelete }: {
  item: GraphItem; error: string | null; onChange: (i: GraphItem) => void; onDelete: () => void;
}) {
  const set = (patch: Partial<GraphItem>) => onChange({ ...item, ...patch } as GraphItem);
  const ltr = { dir: "ltr" as const, spellCheck: false, autoCapitalize: "off", autoCorrect: "off" };
  return (
    <div className={`gitem${error ? " bad" : ""}`}>
      <div className="gitem-head">
        <strong>{ITEM_LABELS[item.type]}</strong>
        <ColorPicker value={item.color} onChange={color => set({ color })} />
        <button type="button" className="icon-button danger" aria-label="حذف العنصر" onClick={onDelete}><Trash2 size={16} /></button>
      </div>
      <div className="gitem-body">
        {item.type === "calculus" && <>
          <Field label="نوع التحليل"><select value={item.mode} onChange={e=>set({mode:e.target.value as CalculusMode})}>{Object.entries(CALCULUS_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field>
          <Field label="الدالة الأصلية f(x)" grow><input {...ltr} value={item.expr} onChange={e=>set({expr:westernDigits(e.target.value)})}/></Field>
          {item.mode==="intersection"&&<Field label="الدالة الثانية g(x)" grow><input {...ltr} value={item.other} onChange={e=>set({other:westernDigits(e.target.value)})}/></Field>}
          {(item.mode==="tangent"||item.mode==="normal")&&<Field label="إحداثي نقطة التماس x"><input {...ltr} value={item.at} onChange={e=>set({at:westernDigits(e.target.value)})}/></Field>}
          <Field label="بداية مجال التحليل"><input {...ltr} className="num" value={item.from} onChange={e=>set({from:westernDigits(e.target.value)})}/></Field>
          <Field label="نهاية مجال التحليل"><input {...ltr} className="num" value={item.to} onChange={e=>set({to:westernDigits(e.target.value)})}/></Field>
          <label className="check"><input type="checkbox" checked={item.dashed} onChange={e=>set({dashed:e.target.checked})}/> متقطع</label>
          <p className="graph-help">تحليل عددي تقريبي ضمن المجال المحدد. قد لا يكتشف جميع الجذور أو نقاط التماس. أضف الدالة الأصلية إلى الرسم للمقارنة.</p>
          {!error&&<CalculusResults item={item}/>}
        </>}
        {item.type === "conic" && <><Field label="المعادلة القياسية للقطع" grow><input {...ltr} value={item.equation} onChange={e=>set({equation:westernDigits(e.target.value)})}/></Field><label className="check"><input type="checkbox" checked={item.features} onChange={e=>set({features:e.target.checked})}/> الرؤوس والبؤر والدليل</label><label className="check"><input type="checkbox" checked={item.dashed} onChange={e=>set({dashed:e.target.checked})}/> متقطع</label></>}
        {item.type === "function" && (<>
          <Field label="الدالة (مثال: x^2-2 أو sin(x) أو sqrt(x))" grow>
            <input {...ltr} value={item.expr} onChange={e => set({ expr: westernDigits(e.target.value) })} />
          </Field>
          <Field label="من x (اختياري)"><input {...ltr} className="num" value={item.from} onChange={e => set({ from: westernDigits(e.target.value) })} /></Field>
          <Field label="إلى x (اختياري)"><input {...ltr} className="num" value={item.to} onChange={e => set({ to: westernDigits(e.target.value) })} /></Field>
          <label className="check"><input type="checkbox" checked={item.dashed} onChange={e => set({ dashed: e.target.checked })} /> متقطع</label>
        </>)}
        {(item.type === "points" || item.type === "segment" || item.type === "line" || item.type === "polygon" || item.type === "angle") && (
          <Field label={
            item.type === "angle" ? "ثلاث نقاط: الطرف الأول، الرأس، الطرف الثاني"
            : item.type === "points" ? "النقاط، مثل A(1,2) B(-2,1)"
            : item.type === "polygon" ? "رءوس المضلع بالترتيب" : "نقطتان"
          } grow>
            <input {...ltr} value={item.pts} onChange={e => set({ pts: westernDigits(e.target.value) })} />
          </Field>
        )}
        {item.type === "angle" && <Field label="نص الزاوية (مثل 45° أو θ)"><input value={item.label} onChange={e => set({ label: westernDigits(e.target.value) })} /></Field>}
        {(item.type === "segment" || item.type === "line") && (
          <label className="check"><input type="checkbox" checked={item.dashed} onChange={e => set({ dashed: e.target.checked })} /> متقطع</label>
        )}
        {(item.type === "polygon" || item.type === "circle") && (
          <label className="check"><input type="checkbox" checked={item.fill} onChange={e => set({ fill: e.target.checked })} /> تظليل الداخل</label>
        )}
        {item.type === "circle" && (<>
          <Field label="المركز، مثل O(0,0)" grow><input {...ltr} value={item.pts} onChange={e => set({ pts: westernDigits(e.target.value) })} /></Field>
          <Field label="نصف القطر"><input {...ltr} className="num" value={item.radius} onChange={e => set({ radius: westernDigits(e.target.value) })} /></Field>
        </>)}
        {item.type === "text" && (<>
          <Field label="الموضع (x,y)"><input {...ltr} className="num" value={item.pts} onChange={e => set({ pts: westernDigits(e.target.value) })} /></Field>
          <Field label="النص" grow><input value={item.text} onChange={e => set({ text: westernDigits(e.target.value) })} /></Field>
        </>)}
      </div>
      {error && <div className="gerror" role="alert">{error}</div>}
    </div>
  );
}

export default function GraphDialog({ initial, onSave, onClose }: Props) {
  const base = useMemo(() => initial ?? defaultGraphSpec(), [initial]);
  const [items, setItemsRaw] = useState<GraphItem[]>(base.items);
  const [past,setPast]=useState<GraphItem[][]>([]),[future,setFuture]=useState<GraphItem[][]>([]);
  const setItems=(update:(old:GraphItem[])=>GraphItem[])=>{setPast(v=>[...v.slice(-49),items]);setFuture([]);setItemsRaw(update(items));};
  const undo=()=>{if(!past.length)return;setFuture(v=>[items,...v]);setItemsRaw(past[past.length-1]);setPast(v=>v.slice(0,-1));};
  const redo=()=>{if(!future.length)return;setPast(v=>[...v,items]);setItemsRaw(future[0]);setFuture(v=>v.slice(1));};
  const [tool,setTool]=useState<GeometryTool|"move"|null>(null);
  const [pending,setPending]=useState<XY[]>([]);
  const [snap,setSnap]=useState(true);
  const [geometryError,setGeometryError]=useState("");
  const [command,setCommand]=useState("");
  const [commandError,setCommandError]=useState("");
  const [expanded,setExpanded]=useState<string|null>(null);
  const [settings,setSettings]=useState(false);
  const [hidden,setHidden]=useState<Set<string>>(new Set());
  const submitCommand=()=>{try{const item=parseGraphCommand(command,items);setItems(v=>[...v,item]);setCommand("");setCommandError("");setExpanded(null);}catch(e){setCommandError(e instanceof Error?e.message:"تعذر قراءة التعبير");}};
  const [range, setRange] = useState({ xmin: String(base.xmin), xmax: String(base.xmax), ymin: String(base.ymin), ymax: String(base.ymax) });
  const [axes, setAxes] = useState(base.axes);
  const [grid, setGrid] = useState(base.grid);
  const [equal, setEqual] = useState(base.equal);
  const [widthPct, setWidthPct] = useState(base.widthPct);
  const [caption, setCaption] = useState(base.caption);

  const spec: GraphSpec = useMemo(() => ({
    xmin: Number(range.xmin), xmax: Number(range.xmax), ymin: Number(range.ymin), ymax: Number(range.ymax),
    axes, grid, equal, widthPct, caption, items
  }), [range, axes, grid, equal, widthPct, caption, items]);

  const specError = validateSpec(spec);
  const itemErrors = items.map(validateItem);
  const hasError = !!specError || itemErrors.some(Boolean);

  const finishGeometry=(kind:GeometryTool,points:XY[])=>{try{const item=buildGeometry(kind,points,items);setItems(v=>[...v,item]);setPending([]);setGeometryError("");}catch(e){setGeometryError(e instanceof Error?e.message:"تعذر إنشاء الشكل");}};
  const pick=(raw:XY)=>{if(!tool||tool==="move")return;const p=roundPoint(raw,snap);const next=[...pending,p];if(next.some((q,i)=>i<next.length-1&&q.x===p.x&&q.y===p.y)){setGeometryError("اختر نقطة مختلفة.");return;}setGeometryError("");if(tool==="polygon"){setPending(next);return;}const count=tool==="points"?1:tool==="angle"?3:2;if(next.length===count)finishGeometry(tool,next);else setPending(next);};
  const dragPoint=(a:XY,b:XY)=>{if(tool!=="move")return;const dx=spec.xmax-spec.xmin,dy=spec.ymax-spec.ymin;let hit:{id:string;index:number;distance:number}|undefined;for(const item of items){if(item.type!=="points"||hidden.has(item.id))continue;try{parsePoints(item.pts).forEach((p,index)=>{const distance=Math.hypot((p.x-a.x)/dx,(p.y-a.y)/dy);if(distance<.045&&(!hit||distance<hit.distance))hit={id:item.id,index,distance};});}catch{/* invalid point */}}if(hit){const target=hit;setItems(v=>v.map(i=>i.id===target.id?moveStandalonePoint(i,target.index,roundPoint(b,snap)):i));}else{setRange(v=>({xmin:String(Number(v.xmin)+a.x-b.x),xmax:String(Number(v.xmax)+a.x-b.x),ymin:String(Number(v.ymin)+a.y-b.y),ymax:String(Number(v.ymax)+a.y-b.y)}));}};
  const addItem = (type: GraphItemType) => {const item=newItem(type,items.length);setItems(list=>[...list,item]);setExpanded(item.id);};
  const zoom=(factor:number)=>setRange(v=>{const x=(Number(v.xmin)+Number(v.xmax))/2,y=(Number(v.ymin)+Number(v.ymax))/2,dx=(Number(v.xmax)-Number(v.xmin))*factor/2,dy=(Number(v.ymax)-Number(v.ymin))*factor/2;return dx>1e-6&&dy>1e-6&&dx<1e8&&dy<1e8?{xmin:String(x-dx),xmax:String(x+dx),ymin:String(y-dy),ymax:String(y+dy)}:v;});
  const pan=(x:number,y:number)=>setRange(v=>{const dx=(Number(v.xmax)-Number(v.xmin))*x,dy=(Number(v.ymax)-Number(v.ymin))*y;return {xmin:String(Number(v.xmin)+dx),xmax:String(Number(v.xmax)+dx),ymin:String(Number(v.ymin)+dy),ymax:String(Number(v.ymax)+dy)};});

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal graph-modal graph-studio" role="dialog" aria-modal="true" aria-label="الرسم البياني" onClick={e => e.stopPropagation()}>
        <div className="graph-modal-head">
          <div><strong>MathPress Graph Studio 1.3</strong><p className="graph-help">{initial?"تعديل الرسم":"رسم بياني / هندسي جديد"} · أدخل معادلة أو نقطة، ثم اعتمد الرسم.</p></div><button type="button" aria-label="إغلاق محرر الرسم" onClick={onClose}>إغلاق</button>
        </div>

        <div className="graph-studio-toolbar" aria-label="أدوات الرسم"><button type="button" disabled={!past.length} onClick={undo}>تراجع</button><button type="button" disabled={!future.length} onClick={redo}>إعادة</button>{TYPES.map(type=><button key={type} type="button" onClick={()=>addItem(type)}><Plus size={14}/> {ITEM_LABELS[type]}</button>)}<button type="button" onClick={()=>setSettings(v=>!v)} aria-expanded={settings}>إعدادات الرسم</button></div>
        <div className="graph-modal-body">
          <div className="graph-side" aria-label="معاينة وإعدادات الرسم">
            <h3>المعاينة المباشرة</h3>
            <div className="graph-touch-tools" aria-label="إنشاء هندسي مباشر">{([["move","تحريك"],["points","نقطة"],["line","مستقيم"],["segment","قطعة"],["circle","دائرة"],["polygon","مضلع"],["angle","زاوية"]] as const).map(([key,label])=><button key={key} type="button" aria-pressed={tool===key} onClick={()=>{setTool(v=>v===key?null:key);setPending([]);setGeometryError("");}}>{label}</button>)}<label className="check"><input type="checkbox" checked={snap} onChange={e=>setSnap(e.target.checked)}/> التقاط الشبكة (وحدة)</label></div>
            {tool&&<p className="graph-help" role="status">{tool==="move"?"اسحب نقطة مستقلة لتحريكها، أو اسحب مساحة فارغة لتحريك المحاور.":tool==="polygon"?"حدد ثلاثة رؤوس أو أكثر، ثم اضغط إنهاء المضلع.":tool==="circle"?"حدد المركز ثم نقطة على المحيط.":tool==="angle"?"حدد الطرف الأول ثم الرأس ثم الطرف الثاني.":"المس لوحة الرسم لتحديد النقاط."} {tool!=="move"&&"· "+pending.length+" نقطة"}</p>}
            <Preview spec={{...spec,items:[...items.filter(i=>!hidden.has(i.id)&&!validateItem(i)),...(pending.length?[{id:"preview-pending",type:"points" as const,color:"#be123c",pts:pending.map((p,i)=>"P"+(i+1)+"("+p.x+","+p.y+")").join(" ")}]:[])]}} valid={!specError} interactive={!!tool} onPick={pick} onDragPoint={dragPoint}/>
            {tool==="polygon"&&<button type="button" disabled={pending.length<3} onClick={()=>finishGeometry("polygon",pending)}>إنهاء المضلع</button>}{pending.length>0&&<button type="button" onClick={()=>setPending([])}>إلغاء النقاط المؤقتة</button>}{geometryError&&<p role="alert" className="gerror">{geometryError}</p>}
            <div className="graph-view-controls" aria-label="تحريك وتكبير الرسم"><button type="button" onClick={()=>zoom(.8)} aria-label="تكبير الرسم">+</button><button type="button" onClick={()=>zoom(1.25)} aria-label="تصغير الرسم">−</button>{([[0,.2,"↑"],[-.2,0,"←"],[.2,0,"→"],[0,-.2,"↓"]] as const).map(([x,y,t])=><button key={t} type="button" onClick={()=>pan(x,y)}>{t}</button>)}<button type="button" onClick={()=>setRange({xmin:"-5",xmax:"5",ymin:"-5",ymax:"5"})}>إعادة تمركز</button></div>
            {specError && <div className="gerror" role="alert">{specError}</div>}
            <div hidden={!settings} className="graph-advanced-settings"><div className="grow-row">
              {(["xmin", "xmax", "ymin", "ymax"] as const).map(k => (
                <Field key={k} label={{ xmin: "x الأصغر", xmax: "x الأكبر", ymin: "y الأصغر", ymax: "y الأكبر" }[k]}>
                  <input dir="ltr" className="num" inputMode="decimal" value={range[k]} onChange={e => setRange(r => ({ ...r, [k]: westernDigits(e.target.value) }))} />
                </Field>
              ))}
            </div>
            <div className="grow-row">
              <label className="check"><input type="checkbox" checked={axes} onChange={e => setAxes(e.target.checked)} /> المحاور</label>
              <label className="check"><input type="checkbox" checked={grid} onChange={e => setGrid(e.target.checked)} /> الشبكة</label>
              <label className="check"><input type="checkbox" checked={equal} onChange={e => setEqual(e.target.checked)} /> قياس متساوٍ للمحورين</label>
              <Field label="عرض الرسم">
                <select value={widthPct} onChange={e => setWidthPct(Number(e.target.value))}>
                  {WIDTHS.map(w => <option key={w} value={w}>{w}%</option>)}
                </select>
              </Field>
            </div>
            <Field label="عنوان تحت الرسم (اختياري)" grow><input value={caption} onChange={e => setCaption(westernDigits(e.target.value))} /></Field></div>
          </div>

          <div className="graph-items" aria-label="عناصر الرسم">
            <h3>الجبر · عناصر الرسم</h3>
            <form className="graph-command" onSubmit={e=>{e.preventDefault();submitCommand();}}>
              <label className="gfield grow"><span>أدخل معادلة أو نقطة</span><input dir="ltr" value={command} onChange={e=>{setCommand(e.target.value);setCommandError("");}} placeholder="y=x^2-2" autoCapitalize="off" spellCheck={false}/></label>
              <button type="submit">إضافة</button>
            </form>
            <p className="graph-help" dir="ltr">y=x^2-2 · A=(2,3) · x=3 · x^2+y^2=25 · x^2/9-y^2/4=1 · y^2=8x</p>
            {commandError&&<p role="alert" className="gerror">{commandError}</p>}
            {items.length===0&&<p className="muted">أدخل معادلة أو اختر أداة من الشريط.</p>}
            {items.map((item,i)=><div className="graph-algebra-item" key={item.id}>
              <div className="graph-algebra-row"><button type="button" className="graph-visibility" style={{background:hidden.has(item.id)?"transparent":item.color,borderColor:item.color}} aria-label={hidden.has(item.id)?"إظهار العنصر":"إخفاء العنصر"} aria-pressed={!hidden.has(item.id)} onClick={()=>setHidden(v=>{const next=new Set(v);if(next.has(item.id))next.delete(item.id);else next.add(item.id);return next;})}/>
              <span dir="ltr" className="graph-expression">{graphItemSummary(item)}</span>
              <button type="button" aria-expanded={expanded===item.id} onClick={()=>setExpanded(v=>v===item.id?null:item.id)}>تعديل</button>
              <button type="button" aria-label="حذف عنصر جبري" onClick={()=>setItems(v=>v.filter(x=>x.id!==item.id))}><Trash2 size={16}/></button></div>
              {itemErrors[i]&&expanded!==item.id&&<p className="gerror" role="alert">{itemErrors[i]}</p>}
              {expanded===item.id&&<ItemEditor item={item} error={itemErrors[i]} onChange={next=>setItems(v=>v.map(x=>x.id===item.id?next:x))} onDelete={()=>setItems(v=>v.filter(x=>x.id!==item.id))}/>}
            </div>)}
            <p className="graph-help">الإخفاء للمعاينة فقط؛ جميع العناصر ستُحفظ في المستند.</p>
          </div>
        </div>

        <div className="modal-actions graph-footer">
          <button type="button" className="primary-action" disabled={hasError||pending.length>0} onClick={() => onSave(spec)}>
            {initial ? "حفظ التعديل" : "إدراج الرسم"}
          </button>
          <button type="button" onClick={onClose}>إلغاء</button>
          {hasError && <span className="muted">صحّح الأخطاء الظاهرة لتفعيل الحفظ.</span>}
        </div>
      </div>
    </div>
  );
}
