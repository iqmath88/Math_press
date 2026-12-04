import { createElement, useRef, useState, type PointerEvent } from "react";
import { page, placeFrame, readFreeLayout, type Frame, type FreeLayout } from "./freeLayout";
import "./freeLayout.css";

const empty: FreeLayout = { format: "mathpress-free-layout", version: 1, frames: [] };
const labels = { text: "نص", math: "معادلة", shape: "مستطيل" };
type Gesture = { id: number; frame: Frame; x: number; y: number; scale: number };

export default function FreeLayoutStudio({ initial = empty, onApply, onClose }: {
  initial?: FreeLayout; onApply?: (design: FreeLayout) => void; onClose?: () => void;
}) {
  const [design, setDesign] = useState(initial);
  const [past, setPast] = useState<FreeLayout[]>([]);
  const [future, setFuture] = useState<FreeLayout[]>([]);
  const [selected, setSelected] = useState<string>();
  const [zoom, setZoom] = useState(65);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Frame>();
  const surface = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture>();
  const frame = design.frames.find(item => item.id === selected);
  const commit = (next: FreeLayout) => {
    setPast(history => [...history.slice(-49), design]);
    setFuture([]);
    setDesign(next);
  };
  const update = (value: Frame) => commit({ ...design, frames: design.frames.map(item => item.id === value.id ? value : item) });
  const add = (kind: Frame["kind"]) => {
    if (design.frames.length >= 80) return;
    const item = { id: crypto.randomUUID(), kind, value: kind === "math" ? "x^2+1" : "", x: 20, y: 20, width: 60, height: 30 };
    commit({ ...design, frames: [...design.frames, item] });
    setSelected(item.id);
  };
  const position = (event: PointerEvent<HTMLButtonElement>, drag: Gesture) =>
    placeFrame(drag.frame, drag.frame.x + (event.clientX - drag.x) / drag.scale, drag.frame.y + (event.clientY - drag.y) / drag.scale);
  const finish = (event: PointerEvent<HTMLButtonElement>, accept: boolean) => {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    gesture.current = undefined;
    setPreview(undefined);
    if (!accept) return;
    const next = position(event, drag);
    if (next.x !== drag.frame.x || next.y !== drag.frame.y) update(next);
  };

  return <main className="free-layout" dir="rtl">
    <header className="free-controls">
      <h1>مصمم الصفحة</h1>
      <bdi>MathPress {import.meta.env.VITE_APP_VERSION} · {import.meta.env.VITE_APP_BUILD}</bdi>
      {onApply
        ? <><button type="button" onClick={() => onApply(design)}>تطبيق الصفحة في المستند</button>
          <button type="button" onClick={onClose}>إلغاء</button></>
        : <a href={import.meta.env.BASE_URL}>محرر المستندات</a>}
      {Object.entries(labels).map(([kind, label]) => <button key={kind} type="button" onClick={() => add(kind as Frame["kind"])}>إضافة {label}</button>)}
      <button type="button" disabled={!past.length} onClick={() => { setFuture([design, ...future]); setDesign(past[past.length-1]); setPast(past.slice(0,-1)); }}>تراجع</button>
      <button type="button" disabled={!future.length} onClick={() => {
        setPast([...past, design]); setDesign(future[0]); setFuture(future.slice(1));
      }}>إعادة</button>
      <label>تكبير <input type="range" min={30} max={100} value={zoom} onChange={event => setZoom(+event.target.value)}/></label>
      <button type="button" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(design)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url; link.download = "mathpress.mathpage"; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>حفظ تصميم الصفحة</button>
      <label>فتح تصميم الصفحة <input type="file" accept=".mathpage" onChange={async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file) return;
        try {
          const next = file.size <= 2_000_000 && readFreeLayout(JSON.parse(await file.text()));
          if (!next) throw new Error();
          commit(next); setSelected(undefined); setError("");
        } catch { setError("تعذر فتح تصميم الصفحة. احتُفظ بالصفحة الحالية."); }
      }}/></label>
      {!onApply && <button type="button" onClick={() => window.print()}>طباعة الصفحة</button>}
      {error && <p role="alert">{error}</p>}
    </header>
    <div className="free-workspace">
      <section className="free-sheet" ref={surface} aria-label="صفحة A4"
        style={{ width: `${page.width * zoom / 100}mm`, aspectRatio: `${page.width} / ${page.height}` }}>
        {design.frames.map(item => {
          const visual = preview?.id === item.id ? preview : item;
          return <article key={item.id} data-kind={item.kind} className="free-frame" data-selected={selected === item.id}
            style={{ left: `${100 * visual.x / page.width}%`, top: `${100 * visual.y / page.height}%`,
              width: `${100 * item.width / page.width}%`, height: `${100 * item.height / page.height}%` }}>
            <button type="button" className="free-grip" aria-label={`تحريك ${labels[item.kind]}`}
              onFocus={() => setSelected(item.id)}
              onPointerDown={event => {
                const rect = surface.current?.getBoundingClientRect();
                if (event.button !== 0 || !rect?.width) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                gesture.current = { id: event.pointerId, frame: item, x: event.clientX, y: event.clientY, scale: rect.width / page.width };
                setSelected(item.id);
              }}
              onPointerMove={event => { const drag = gesture.current; if (drag?.id === event.pointerId) setPreview(position(event, drag)); }}
              onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
              onLostPointerCapture={event => finish(event, false)}
              onKeyDown={event => {
                const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
                if (!delta) return;
                event.preventDefault(); update(placeFrame(item, item.x + delta[0], item.y + delta[1]));
              }}>↔</button>
            {item.kind === "math" ? createElement("math-field", { readOnly: true, tabIndex: -1, value: item.value, ref: (element: (HTMLElement & { value: string }) | null) => {
              if (element && element.value !== item.value) element.value = item.value;
            } }) : item.value}
          </article>;
        })}
      </section>
      {design.frames.length > 0 && <aside className="free-controls" aria-label="طبقات الصفحة">
        <details open>
          <summary>الطبقات</summary>
          {[...design.frames].reverse().map((item, index) => <button key={item.id} type="button"
            aria-pressed={item.id === selected} onClick={() => setSelected(item.id)}>
            {labels[item.kind]} {design.frames.length - index}
          </button>)}
          {frame && <div>{([1, -1] as const).map(direction => {
            const index = design.frames.indexOf(frame);
            return <button key={direction} type="button" disabled={!design.frames[index + direction]} onClick={() => {
              const frames = [...design.frames];
              [frames[index], frames[index + direction]] = [frames[index + direction], frames[index]];
              commit({ ...design, frames });
            }}>{direction === 1 ? "تقديم الطبقة" : "تأخير الطبقة"}</button>;
          })}<button type="button" disabled={design.frames.length >= 80} onClick={() => {
            const copy = { ...frame, id: crypto.randomUUID() };
            commit({ ...design, frames: [...design.frames, placeFrame(copy, copy.x + 4, copy.y + 4)] });
            setSelected(copy.id);
          }}>تكرار العنصر</button></div>}
        </details>
      </aside>}
      {frame && <aside className="free-controls" aria-label="خصائص العنصر">
        <h2>{labels[frame.kind]}</h2>
        {frame.kind !== "shape" && <label>{frame.kind === "math" ? "مصدر LaTeX" : "نص الإطار"}
          <textarea maxLength={4000} value={frame.value} onChange={event => update({ ...frame, value: event.target.value })}/>
        </label>}
        {(["width", "height"] as const).map(axis => <label key={axis}>{axis === "width" ? "العرض (مم)" : "الارتفاع (مم)"}
          <input type="range" min={10} max={axis === "width" ? page.width - 2 * page.margin : page.height - 2 * page.margin}
            value={frame[axis]} onChange={event => update(placeFrame({ ...frame, [axis]: +event.target.value }, frame.x, frame.y))}/>
        </label>)}
        <button type="button" onClick={() => { commit({ ...design, frames: design.frames.filter(item => item.id !== frame.id) }); setSelected(undefined); }}>حذف العنصر</button>
      </aside>}
    </div>
  </main>;
}
