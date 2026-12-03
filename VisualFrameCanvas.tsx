import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { clamp, frameSelectors, manipulateFrameBox, type FrameBox, type FrameElement, type FramePlacement } from "./frameGeometry";
import type { AcademicFrame } from "./academicFrame";

export type FrameGroup = "header" | "footer";
export type FrameSelection = { group: FrameGroup; key: FrameElement };
const names: Record<FrameElement,string> = { lead:"النص الرئيسي",center:"النص الأوسط",end:"النص الإضافي",line:"الخط",dot:"النقطة",number:"رقم الصفحة",logo:"الشعار",qr:"رمز QR" };
const handles = ["nw","n","ne","e","se","s","sw","w"];

function bandBounds(band: HTMLElement) {
  const rect = band.getBoundingClientRect();
  const css = getComputedStyle(band);
  const scale = rect.width / (band.offsetWidth || 1);
  const left = parseFloat(css.paddingLeft) * scale;
  const right = parseFloat(css.paddingRight) * scale;
  return { left: rect.left + left, top: rect.top, width: rect.width - left - right, height: rect.height };
}

function snapshot(band: HTMLElement, bounds: ReturnType<typeof bandBounds>): FramePlacement {
  const result: FramePlacement = {};
  for (const [key, selector] of Object.entries(frameSelectors)) {
    const rect = band.querySelector(selector)?.getBoundingClientRect();
    if (!rect?.width || !bounds.width || !bounds.height) continue;
    const w = clamp(rect.width / bounds.width, .008, 1);
    const h = clamp(rect.height / bounds.height, .025, 1);
    result[key as FrameElement] = { x: clamp((rect.left - bounds.left) / bounds.width, 0, 1 - w),
      y: clamp((rect.top - bounds.top) / bounds.height, 0, 1 - h), w, h };
  }
  return result;
}

type Props = { frame: AcademicFrame; commit: (frame: AcademicFrame) => void; select: (selection: FrameSelection) => void;
  selection?: FrameSelection; zoom?: number; dimensions: [number, number]; snap: boolean; lock: boolean; connect: boolean; render: (frame: AcademicFrame) => ReactNode };

type Gesture = { id: number; group: FrameGroup; key: FrameElement; handle: string; startX: number; startY: number;
  bounds: ReturnType<typeof bandBounds>; base: FramePlacement; initial: FrameBox; captured: boolean; latest?: AcademicFrame };

export default function VisualFrameCanvas({ frame, commit, select, selection, zoom, dimensions, snap, lock, connect, render }: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(.38);
  const [width, height] = dimensions;
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element || zoom !== undefined) return;
    const observer = new ResizeObserver(([entry]) => {
      const {width: pixels, height: available} = entry.contentRect;
      if (pixels && available) setFit(Math.min(1, pixels / (width * 96/25.4), available / (height * 96/25.4)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [zoom,width,height]);
  const gesture = useRef<Gesture | null>(null);
  const [draft, setDraft] = useState<AcademicFrame>();
  const [outline, setOutline] = useState<FrameBox>();
  const [warning, setWarning] = useState(false);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const displayed = draft ?? frame;

  useLayoutEffect(() => {
    const root = canvas.current;
    if (!root) return;
    const redraw = () => {
      const sheet = root.getBoundingClientRect();
      const band = selection && root.querySelector(`[data-academic-group="${selection.group}"]`);
      const box = selection && band?.querySelector(frameSelectors[selection.key])?.getBoundingClientRect();
      setOutline(box?.width && sheet.width && sheet.height ? {
        x: (box.left - sheet.left) / sheet.width, y: (box.top - sheet.top) / sheet.height,
        w: box.width / sheet.width, h: box.height / sheet.height
      } : undefined);
    };
    redraw();
    const observer = new ResizeObserver(redraw);
    observer.observe(root);
    return () => observer.disconnect();
  }, [displayed, selection, zoom, fit, render]);

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || gesture.current) return;
    const node = event.target as HTMLElement;
    const handle = node.closest<HTMLElement>("[data-frame-handle]")?.dataset.frameHandle;
    const band = handle && selection
      ? event.currentTarget.querySelector<HTMLElement>(`[data-academic-group="${selection.group}"]`)
      : node.closest<HTMLElement>("[data-academic-group]");
    if (!band) return;
    const group = band.dataset.academicGroup as FrameGroup;
    const key = handle ? selection?.key : (Object.keys(frameSelectors) as FrameElement[]).find(candidate => node.closest(frameSelectors[candidate]));
    if (!key) return;
    const bounds = bandBounds(band);
    const base = { ...snapshot(band, bounds), ...frame[group].placement };
    const initial = base[key];
    if (!initial) return;
    setWarning(false);
    event.preventDefault();
    select({ group, key });
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { id:event.pointerId, group, key, handle:handle ?? "move", bounds, base, initial,
      startX:event.clientX, startY:event.clientY, captured:false };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
    if (!drag.captured && Math.hypot(dx, dy) < 3) return;
    drag.captured = true;
    const ratio = lock || drag.key === "qr" || drag.key === "dot" ? drag.initial.w / drag.initial.h : undefined;
    const box = manipulateFrameBox(drag.initial, dx / drag.bounds.width, dy / drag.bounds.height, drag.handle, ratio);
    const root = event.currentTarget.getBoundingClientRect();
    const lines: {x?:number;y?:number} = {};
    if (snap && drag.handle === "move") {
      for (const axis of ["x","y"] as const) {
        const width = axis === "x" ? "w" : "h";
        const span = axis === "x" ? drag.bounds.width : drag.bounds.height;
        const guides = [0,.5,1,...Object.entries(drag.base).filter(([key]) => key !== drag.key)
          .flatMap(([, neighbor]) => [neighbor[axis], neighbor[axis] + neighbor[width] / 2, neighbor[axis] + neighbor[width]])];
        const original = box[axis];
        let nearest = 6 / span;
        for (const guide of guides) for (const offset of [0, box[width]/2, box[width]]) {
          const aligned = guide - offset;
          const distance = Math.abs(aligned - original);
          if (distance <= nearest && aligned >= 0 && aligned + box[width] <= 1) {
            nearest = distance;
            box[axis] = aligned;
            lines[axis] = axis === "x" ? (drag.bounds.left - root.left + guide * span) / root.width
              : (drag.bounds.top - root.top + guide * span) / root.height;
          }
        }
      }
    }
    const placement = { ...drag.base, [drag.key]: box };
    const line = drag.base.line;
    if (connect && line && (drag.group === "header" && drag.key === "lead" || drag.group === "footer" && drag.key === "number")) {
      const left = line.x + line.w / 2 < drag.initial.x + drag.initial.w / 2;
      const gap = Math.max(0, left ? drag.initial.x - line.x - line.w : line.x - drag.initial.x - drag.initial.w);
      const end = line.x + line.w;
      if (left && box.x - gap > line.x) placement.line = { ...line, w:box.x - gap - line.x };
      if (!left && box.x + box.w + gap < end) placement.line = { ...line, x:box.x + box.w + gap, w:end - box.x - box.w - gap };
      if (placement.line && placement.line !== line) {
        const shift = box.y + box.h/2 - drag.initial.y - drag.initial.h/2;
        placement.line.y = clamp(line.y + shift, 0, 1 - line.h);
        if (drag.base.dot) {
          const dot = drag.base.dot;
          placement.dot = { ...dot, y:clamp(dot.y + placement.line.y - line.y, 0, 1 - dot.h) };
        }
      }
    }
    const overlaps = Object.entries(placement).some(([key, neighbor]) =>
      key !== drag.key && !(key === "line" && drag.key === "dot" || key === "dot" && drag.key === "line") &&
      Math.min(box.x + box.w, neighbor.x + neighbor.w) - Math.max(box.x, neighbor.x) > .004 &&
      Math.min(box.y + box.h, neighbor.y + neighbor.h) - Math.max(box.y, neighbor.y) > .025);
    setWarning(overlaps);
    setGuides(lines);
    const latest = { ...frame, [drag.group]: { ...frame[drag.group], placement } };
    drag.latest = latest;
    setDraft(latest);
  }

  function finish(event: PointerEvent<HTMLDivElement>, accepted: boolean) {
    const drag = gesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (accepted) move(event);
    gesture.current = null;
    setDraft(undefined);
    setGuides({});
    if (accepted && drag.latest) commit(drag.latest);
  }

  const scale = zoom ?? fit;
  return <><div ref={viewport} className="visual-frame-scroll" data-fit={zoom === undefined || undefined}>
    <div className="visual-frame-scale-box" style={{width: `${width * scale}mm`, height: `${height * scale}mm`}}>
    <div ref={canvas} className="visual-frame-canvas" data-gesturing={draft ? "true" : undefined} style={{ transform: `scale(${scale})` }} onPointerDown={begin} onPointerMove={move}
      onPointerUp={event => finish(event,true)} onPointerCancel={event => finish(event,false)}
      onLostPointerCapture={event => finish(event,false)}>
      {render(displayed)}
      {outline && selection && <div className="visual-frame-outline" aria-label={names[selection.key]}
        style={{left:`${outline.x*100}%`,top:`${outline.y*100}%`,width:`${outline.w*100}%`,height:`${outline.h*100}%`}}>
        {(selection.key === "line" ? ["e","w"] : selection.key === "qr" || selection.key === "dot" ? ["nw","ne","sw","se"] : handles).map(handle =>
          <span key={handle} className={`visual-frame-handle handle-${handle}`} data-frame-handle={handle} aria-hidden="true"/>)}
      </div>}
      {guides.x !== undefined && <span className="visual-guide-x" style={{left:`${guides.x*100}%`}}/>}
      {guides.y !== undefined && <span className="visual-guide-y" style={{top:`${guides.y*100}%`}}/>}
    </div>
    </div>
  </div>{warning && <p role="status">يتقاطع العنصر مع عنصر آخر. راجع موضعه قبل الطباعة.</p>}</>;
}
