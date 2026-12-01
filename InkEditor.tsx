import { useEffect, useRef, useState, type PointerEvent } from "react";
import { drawInk, INK_HEIGHT, INK_WIDTH, MAX_POINTS, MAX_STROKES, type InkPoint, type InkStroke } from "./InkDrawing";

export type InkValue = { strokes: InkStroke[]; caption: string; widthMm: number };

export default function InkEditor({ value, close, save }: { value: InkValue; close: () => void; save: (value: InkValue) => void }) {
  const [strokes,setStrokes] = useState(value.strokes);
  const [past,setPast] = useState<InkStroke[][]>([]);
  const [future,setFuture] = useState<InkStroke[][]>([]);
  const [caption,setCaption] = useState(value.caption);
  const [widthMm,setWidthMm] = useState(value.widthMm);
  const [color,setColor] = useState("#193c6b");
  const [width,setWidth] = useState(4);
  const [opacity,setOpacity] = useState(1);
  const [erase,setErase] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const surface = useRef<SVGSVGElement>(null);
  const drawing = useRef<{ pointer: number; stroke: InkStroke } | null>(null);
  const frame = useRef(0);

  useEffect(() => { dialog.current?.showModal(); return () => cancelAnimationFrame(frame.current); }, []);
  useEffect(() => { if (surface.current) drawInk(surface.current,strokes); }, [strokes]);
  const commit = (next: InkStroke[]) => {
    setPast(history => [...history.slice(-19),strokes]);
    setStrokes(next);
    setFuture([]);
  };
  const point = (event: PointerEvent<SVGSVGElement>): InkPoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [Math.round(Math.min(INK_WIDTH,Math.max(0,(event.clientX-rect.left)*INK_WIDTH/rect.width))),
      Math.round(Math.min(INK_HEIGHT,Math.max(0,(event.clientY-rect.top)*INK_HEIGHT/rect.height))),
      event.pointerType === "pen" && event.pressure > 0 ? Math.round(event.pressure * 100) / 100 || .01 : .5];
  };
  const end = (event: PointerEvent<SVGSVGElement>, accept: boolean) => {
    if (drawing.current?.pointer !== event.pointerId) return;
    const { stroke } = drawing.current;
    drawing.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (accept) commit([...strokes,stroke]);
    else drawInk(event.currentTarget,strokes);
  };
  return <dialog ref={dialog} className="ink-dialog no-print" aria-label="محرر الرسم الحر" onCancel={close}>
    <h2>الرسم الحر</h2>
    <div className="illustrated-actions">
      <button type="button" aria-pressed={!erase} onClick={() => setErase(false)}>قلم</button>
      <button type="button" aria-pressed={erase} onClick={() => setErase(true)}>ممحاة ضربة</button>
      <label>اللون <input type="color" value={color} onChange={e=>setColor(e.target.value)} /></label>
      <label>السماكة <input type="range" min="1" max="16" value={width} onChange={e=>setWidth(+e.target.value)} /></label>
      <label>الشفافية <input type="range" min=".1" max="1" step=".1" value={opacity} onChange={e=>setOpacity(+e.target.value)} /></label>
      <button type="button" disabled={!past.length} onClick={() => {
        setFuture([...future,strokes]); setStrokes(past.at(-1)!); setPast(past.slice(0,-1));
      }}>تراجع عن الضربة</button>
      <button type="button" disabled={!future.length} onClick={() => {
        setPast([...past,strokes]); setStrokes(future.at(-1)!); setFuture(future.slice(0,-1));
      }}>إعادة الضربة</button>
    </div>
    <svg ref={surface} className="ink-surface" viewBox={`0 0 ${INK_WIDTH} ${INK_HEIGHT}`} aria-label="مساحة الرسم"
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || drawing.current) return;
        const position = point(event);
        if (erase) {
          const match = strokes.map(stroke => stroke.points.some(([x,y]) => Math.hypot(x-position[0],y-position[1]) <= 14)).lastIndexOf(true);
          if (match >= 0) commit(strokes.filter((_,index)=>index!==match));
          return;
        }
        if (strokes.length >= MAX_STROKES) return;
        drawing.current = {pointer:event.pointerId,stroke:{ink:color,width,opacity,points:[position]}};
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const active = drawing.current;
        if (!active || active.pointer !== event.pointerId || active.stroke.points.length >= MAX_POINTS) return;
        active.stroke.points.push(point(event));
        if (!frame.current) frame.current = requestAnimationFrame(() => {
          frame.current = 0;
          if (surface.current && drawing.current) drawInk(surface.current,[...strokes,drawing.current.stroke]);
        });
      }}
      onPointerUp={event=>end(event,true)} onPointerCancel={event=>end(event,false)} onLostPointerCapture={event=>end(event,false)} />
    <div className="illustrated-actions">
      <label>التسمية <input value={caption} maxLength={120} onChange={event=>setCaption(event.target.value)} /></label>
      <label>العرض (مم) <input type="number" min={20} max={190} value={widthMm} onChange={event=>setWidthMm(event.target.valueAsNumber)} /></label>
      <button type="button" disabled={!strokes.length || !(widthMm >= 20 && widthMm <= 190)} onClick={()=>save({strokes,caption,widthMm})}>حفظ الرسم الحر</button>
      <button type="button" onClick={close}>إلغاء</button>
    </div>
  </dialog>;
}
