import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { designGroupBounds, transformDesignGroup, type DesignScene, type GroupGeometry } from "./designScene";
import { useDesignGesture } from "./useDesignGesture";
import "./designGroupHandles.css";

const handles = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
type Patch = Map<string, GroupGeometry>;

export function useGroupCanvas(scene: DesignScene, ids: readonly string[], surface: RefObject<HTMLDivElement>,
  validate: (patch: Patch) => boolean, commit: (patch: Patch) => void) {
  const group = scene.groups?.find(item => item.members.length === ids.length && item.members.every(id => ids.includes(id)));
  const available = group && scene.layers.filter(layer => group.members.includes(layer.id))
    .every(layer => !layer.locked && !layer.hidden);
  const anchor = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{ left: number; top: number; width: number; height: number }>();
  const [snap, setSnap] = useState(false);
  useLayoutEffect(() => {
    const canvas = surface.current;
    const overlay = anchor.current;
    if (!canvas || !overlay || !available) return;
    const paper = canvas.querySelector(":scope > svg") ?? canvas;
    const measure = () => {
      const frame = paper.getBoundingClientRect();
      const origin = overlay.getBoundingClientRect();
      setViewport({ left: frame.left-origin.left, top: frame.top-origin.top, width: frame.width, height: frame.height });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    observer.observe(paper);
    canvas.addEventListener("scroll", measure);
    measure();
    return () => { observer.disconnect(); canvas.removeEventListener("scroll", measure); };
  }, [surface, available]);
  const project = (rotation: boolean, value: number) => {
    if (!group || !available || (rotation ? Math.abs(value) < .0001 : Math.abs(value - 1) < .0001)) return;
    const patch = transformDesignGroup(scene, group, rotation ? { kind: "rotate", degrees: value } : { kind: "scale", factor: value });
    if (patch && validate(patch)) return { patch, value, rotation };
  };
  const gesture = useDesignGesture<{ rotation: boolean; x: number; y: number }, NonNullable<ReturnType<typeof project>>>(
    ({ rotation, x, y }, dx, dy) => {
      if (rotation) {
        const degrees = (Math.atan2(y + dy, x + dx) - Math.atan2(y, x)) * 180 / Math.PI;
        return project(true, snap ? Math.round(degrees / 15) * 15 : degrees);
      }
      return project(false, 1 + (dx*x + dy*y) / (x*x + y*y));
    }, ({ patch }) => commit(patch));
  if (!group || !available) return {};
  const bounds = designGroupBounds(scene, group);
  const x = (bounds.left + bounds.right) / 2;
  const y = (bounds.top + bounds.bottom) / 2;
  const w = Math.max((bounds.right - bounds.left) / 2, 32 * scene.width / (viewport?.width || scene.width));
  const h = Math.max((bounds.bottom - bounds.top) / 2, 32 * scene.height / (viewport?.height || scene.height));
  const handle = (sx: number, sy: number, rotation = false) => {
    const dx = sx * w;
    const dy = sy * h;
    return <button key={`${sx}:${sy}`} type="button" data-group-handle={rotation ? "rotate" : `${sx}:${sy}`}
      aria-label={rotation ? "تدوير المجموعة بالمقبض" : `تحجيم المجموعة بالمقبض ${sx} ${sy}`}
      style={{left: `${50+sx*50}%`, top: `${50+sy*50}%`}}
      {...gesture.handlers}
      onPointerDown={event => {
        if (!viewport || !gesture.begin(event, { rotation, x: dx, y: dy },
          scene.width / viewport.width, scene.height / viewport.height)) return;
        event.stopPropagation();
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
      }}
      onKeyDown={event => {
        const direction = ["ArrowRight","ArrowUp"].includes(event.key) ? 1 :
          ["ArrowLeft","ArrowDown"].includes(event.key) ? -1 : 0;
        if (!direction) return;
        event.preventDefault();
        const next = project(rotation, rotation ? direction * (snap ? 15 : 1) : 1 + direction * .05);
        if (next) commit(next.patch);
      }}>{rotation ? "↻" : ""}</button>;
  };
  const draft = gesture.preview;
  return { preview: draft?.patch, overlay: <div className="design-group-overlay no-print" ref={anchor}>
    {viewport && <div className="design-group-outline" style={{
      left: viewport.left + (x-w)/scene.width*viewport.width, top: viewport.top + (y-h)/scene.height*viewport.height,
      width: 2*w/scene.width*viewport.width, height: 2*h/scene.height*viewport.height,
      transform: draft ? (draft.rotation ? `rotate(${draft.value}deg)` : `scale(${draft.value})`) : undefined
    }}>
      <span className="design-group-pivot" aria-hidden="true">+</span>
      {handles.map(([sx, sy]) => handle(sx, sy))}
      {handle(0, -1.6, true)}
    </div>}
    <label className="design-group-snap"><input type="checkbox" checked={snap} onChange={event => setSnap(event.target.checked)}/> التقاط 15°</label>
    {draft && <output>{draft.rotation ? `${draft.value.toFixed(1)}°` : `${((bounds.right-bounds.left)*draft.value).toFixed(1)} × ${((bounds.bottom-bounds.top)*draft.value).toFixed(1)} (${(draft.value*100).toFixed(0)}%)`}</output>}
  </div> };
}
