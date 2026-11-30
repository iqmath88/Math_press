import { westernDigits } from "./numerals";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseGraphCommand, graphItemSummary } from "./graphStudioParser";
import { Plus, Trash2 } from "lucide-react";
import { mountGraph, type GraphHandle } from "./graph";
import {
  GRAPH_COLORS, ITEM_LABELS, defaultGraphSpec, graphAspect, newItem, validateItem, validateSpec,
  type GraphItem, type GraphItemType, type GraphSpec
} from "./graphSpec";

type Props = {
  initial: GraphSpec | null;
  onSave: (spec: GraphSpec) => void;
  onClose: () => void;
};

const WIDTHS = [30, 40, 50, 60, 80, 100];
const TYPES = Object.keys(ITEM_LABELS) as GraphItemType[];

function Preview({ spec, valid }: { spec: GraphSpec; valid: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const handle = useRef<GraphHandle | null>(null);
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
      <div ref={ref} className="graph-box" style={{ aspectRatio: String(aspect), width: `min(100%, ${Math.min(420, 300 * aspect)}px, ${Math.min(46, 34 * aspect)}dvh)` }} />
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
  const [items, setItems] = useState<GraphItem[]>(base.items);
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

  const addItem = (type: GraphItemType) => {const item=newItem(type,items.length);setItems(list=>[...list,item]);setExpanded(item.id);};
  const zoom=(factor:number)=>setRange(v=>{const x=(Number(v.xmin)+Number(v.xmax))/2,y=(Number(v.ymin)+Number(v.ymax))/2,dx=(Number(v.xmax)-Number(v.xmin))*factor/2,dy=(Number(v.ymax)-Number(v.ymin))*factor/2;return dx>1e-6&&dy>1e-6&&dx<1e8&&dy<1e8?{xmin:String(x-dx),xmax:String(x+dx),ymin:String(y-dy),ymax:String(y+dy)}:v;});
  const pan=(x:number,y:number)=>setRange(v=>{const dx=(Number(v.xmax)-Number(v.xmin))*x,dy=(Number(v.ymax)-Number(v.ymin))*y;return {xmin:String(Number(v.xmin)+dx),xmax:String(Number(v.xmax)+dx),ymin:String(Number(v.ymin)+dy),ymax:String(Number(v.ymax)+dy)};});

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal graph-modal graph-studio" role="dialog" aria-modal="true" aria-label="الرسم البياني" onClick={e => e.stopPropagation()}>
        <div className="graph-modal-head">
          <div><strong>MathPress Graph Studio 1.0</strong><p className="graph-help">{initial?"تعديل الرسم":"رسم بياني / هندسي جديد"} · أدخل معادلة أو نقطة، ثم اعتمد الرسم.</p></div><button type="button" aria-label="إغلاق محرر الرسم" onClick={onClose}>إغلاق</button>
        </div>

        <div className="graph-studio-toolbar" aria-label="أدوات الرسم">{TYPES.map(type=><button key={type} type="button" onClick={()=>addItem(type)}><Plus size={14}/> {ITEM_LABELS[type]}</button>)}<button type="button" onClick={()=>setSettings(v=>!v)} aria-expanded={settings}>إعدادات الرسم</button></div>
        <div className="graph-modal-body">
          <div className="graph-side" aria-label="معاينة وإعدادات الرسم">
            <h3>المعاينة المباشرة</h3>
            <Preview spec={{...spec,items:items.filter(i=>!hidden.has(i.id)&&!validateItem(i))}} valid={!specError} />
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
            <p className="graph-help" dir="ltr">y=x^2-2 · A=(2,3) · x=3 · x^2+y^2=25</p>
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
          <button type="button" className="primary-action" disabled={hasError} onClick={() => onSave(spec)}>
            {initial ? "حفظ التعديل" : "إدراج الرسم"}
          </button>
          <button type="button" onClick={onClose}>إلغاء</button>
          {hasError && <span className="muted">صحّح الأخطاء الظاهرة لتفعيل الحفظ.</span>}
        </div>
      </div>
    </div>
  );
}
