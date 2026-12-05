import { pageDesignScene } from "./designScene";
import { DesignCanvas } from "./DesignCanvas";
import DesignInspector from "./DesignInspector";
import { useDesignGesture } from "./useDesignGesture";
import DesignLayerPicker from "./DesignLayerPicker";
import { designHistory, initialDesignHistory, reorderDesignLayer } from "./designInteractions";
import { createElement, useReducer, useRef, useState } from "react";
import { page, placeFrame, readFreeLayout, type Frame, type FreeLayout } from "./freeLayout";
import "./freeLayout.css";

const empty: FreeLayout = { format: "mathpress-free-layout", version: 1, frames: [] };
const labels = { text: "نص", math: "معادلة", shape: "مستطيل" };

export default function FreeLayoutStudio({ initial = empty, onApply, onClose }: {
  initial?: FreeLayout; onApply?: (design: FreeLayout) => void; onClose?: () => void;
}) {
  const [history, dispatch] = useReducer(designHistory<FreeLayout>, initial, initialDesignHistory<FreeLayout>);
  const design = history.present;
  const scene = pageDesignScene(design);
  const [selected, setSelected] = useState<string>();
  const [zoom, setZoom] = useState(65);
  const [error, setError] = useState("");
  const surface = useRef<HTMLDivElement>(null);
  const frame = design.frames.find(item => item.id === selected);
  const commit = (next: FreeLayout) => dispatch({ type: "set", update: next, group: null, at: Date.now() });
  const update = (value: Frame) => commit({ ...design, frames: design.frames.map(item => item.id === value.id ? value : item) });
  const add = (kind: Frame["kind"]) => {
    if (design.frames.length >= 80) return;
    const item = { id: crypto.randomUUID(), kind, value: kind === "math" ? "x^2+1" : "", x: 20, y: 20, width: 60, height: 30 };
    commit({ ...design, frames: [...design.frames, item] });
    setSelected(item.id);
  };
  const gesture = useDesignGesture<Frame, Frame>((item, dx, dy) => placeFrame(item, item.x + dx, item.y + dy), update);

  return <main className="free-layout" dir="rtl">
    <header className="free-controls">
      <h1>مصمم الصفحة</h1>
      <bdi>MathPress {import.meta.env.VITE_APP_VERSION} · {import.meta.env.VITE_APP_BUILD}</bdi>
      {onApply
        ? <><button type="button" onClick={() => onApply(design)}>تطبيق الصفحة في المستند</button>
          <button type="button" onClick={onClose}>إلغاء</button></>
        : <a href={import.meta.env.BASE_URL}>محرر المستندات</a>}
      {Object.entries(labels).map(([kind, label]) => <button key={kind} type="button" onClick={() => add(kind as Frame["kind"])}>إضافة {label}</button>)}
      <button type="button" disabled={!history.past.length} onClick={() => dispatch({ type: "undo" })}>تراجع</button>
      <button type="button" disabled={!history.future.length} onClick={() => dispatch({ type: "redo" })}>إعادة</button>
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
      <DesignCanvas className="free-sheet" ref={surface} {...gesture.handlers} aria-label="صفحة A4"
        style={{ width: `${page.width * zoom / 100}mm`, aspectRatio: `${page.width} / ${page.height}` }}>
        {design.frames.map(item => {
          const visual = gesture.preview?.id === item.id ? gesture.preview : item;
          return <article key={item.id} data-kind={item.kind} className="free-frame" data-selected={selected === item.id}
            style={{ left: `${100 * visual.x / page.width}%`, top: `${100 * visual.y / page.height}%`,
              width: `${100 * item.width / page.width}%`, height: `${100 * item.height / page.height}%` }}>
            <button type="button" className="free-grip" aria-label={`تحريك ${labels[item.kind]}`}
              onFocus={() => setSelected(item.id)}
              onPointerDown={event => {
                const rect = surface.current?.getBoundingClientRect();
                if (rect?.width && gesture.begin(event, item, page.width / rect.width)) setSelected(item.id);
              }}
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
      </DesignCanvas>
      {design.frames.length > 0 && <aside className="free-controls" aria-label="طبقات الصفحة">
        <details open>
          <summary>الطبقات</summary>
          <DesignLayerPicker selected={selected} onSelect={setSelected}
            layers={scene.layers.map((item, index) => ({ id: item.id, label: `${labels[item.kind === "equation" ? "math" : item.kind === "shape" ? "shape" : "text"]} ${index + 1}` })).reverse()}/>
          {frame && <div>{([1, -1] as const).map(direction => {
            const index = design.frames.indexOf(frame);
            return <button key={direction} type="button" disabled={!design.frames[index + direction]} onClick={() => {
              const frames = reorderDesignLayer(design.frames, index, index + direction);
              if (frames) commit({ ...design, frames });
            }}>{direction === 1 ? "تقديم الطبقة" : "تأخير الطبقة"}</button>;
          })}<button type="button" disabled={design.frames.length >= 80} onClick={() => {
            const copy = { ...frame, id: crypto.randomUUID() };
            commit({ ...design, frames: [...design.frames, placeFrame(copy, copy.x + 4, copy.y + 4)] });
            setSelected(copy.id);
          }}>تكرار العنصر</button></div>}
        </details>
      </aside>}
      {frame && <aside className="free-controls" aria-label="خصائص العنصر">
        <DesignInspector label={labels[frame.kind]} fields={([
          ["width", "العرض (مم)", page.width], ["height", "الارتفاع (مم)", page.height]
        ] as const).map(([axis, label, maximum]) => ({
          id: axis, label, min: 10, max: maximum - 2 * page.margin, value: frame[axis],
          onChange: value => update(placeFrame({ ...frame, [axis]: value }, frame.x, frame.y))
        }))}>
        {frame.kind !== "shape" && <label>{frame.kind === "math" ? "مصدر LaTeX" : "نص الإطار"}
          <textarea maxLength={4000} value={frame.value} onChange={event => update({ ...frame, value: event.target.value })}/>
        </label>}
        <button type="button" onClick={() => { commit({ ...design, frames: design.frames.filter(item => item.id !== frame.id) }); setSelected(undefined); }}>حذف العنصر</button>
        </DesignInspector>
      </aside>}
    </div>
  </main>;
}
