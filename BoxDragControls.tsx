import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type { Editor } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";

const controls = {
  widthPct: { label: "تحجيم عرض الصندوق", icon: "↔", min: 40, max: 100, unit: "%" },
  padding: { label: "تحجيم حشوة الصندوق", icon: "⇥", min: 0, max: 48, unit: "" },
  minHeightMm: { label: "تحجيم أدنى ارتفاع للصندوق", icon: "↕", min: 0, max: 60, unit: " مم" }
} as const;
type Attribute = keyof typeof controls;
const attributes = Object.keys(controls) as Attribute[];
const pxPerMm = 96 / 25.4;
type Point = { left: number; top: number };
type Drag = { pointer: number; x: number; y: number; scale: number; width: number; values: Record<Attribute, number> };

export default function BoxDragControls({ editor, position, node, zoom }: {
  editor: Editor; position: number; node: Node; zoom: number;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>();
  const move = useRef<{ pointer: number; y: number }>();
  const [moveAnchor, setMoveAnchor] = useState<Point>();
  const [dropGuide, setDropGuide] = useState<Point>();
  const [anchors, setAnchors] = useState<Record<Attribute, Point>>();
  const [guide, setGuide] = useState<{ attribute: Attribute; offset: number; value: number }>();

  const bounds = () => {
    const box = editor.view.nodeDOM(position);
    const source = overlay.current?.parentElement;
    if (!(box instanceof HTMLElement) || !source || !box.parentElement) return;
    const parent = box.parentElement;
    const origin = source.getBoundingClientRect();
    const rect = box.getBoundingClientRect();
    const scale = origin.width / source.offsetWidth;
    if (!Number.isFinite(scale) || scale <= 0) return;
    const css = getComputedStyle(box);
    const parentCss = getComputedStyle(parent);
    const width = parent.clientWidth - parseFloat(parentCss.paddingLeft) - parseFloat(parentCss.paddingRight);
    if (!(width > 0)) return;
    return { box, source, origin, rect, scale, width, padding: parseFloat(css.paddingRight) };
  };

  useLayoutEffect(() => {
    const initial = bounds();
    if (!initial) return;
    const measure = () => {
      const geometry = bounds();
      if (!geometry) return;
      const { origin, rect, scale } = geometry;
      setMoveAnchor({ left: (rect.left - origin.left) / scale + 24, top: (rect.top - origin.top) / scale });
      setAnchors({
        widthPct: { left: (rect.left - origin.left) / scale, top: (rect.top - origin.top + rect.height / 2) / scale },
        padding: { left: (rect.right - origin.left) / scale, top: (rect.top - origin.top + rect.height / 2) / scale },
        minHeightMm: { left: (rect.left - origin.left + rect.width / 2) / scale, top: (rect.bottom - origin.top) / scale }
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(initial.box);
    observer.observe(initial.source);
    measure();
    return () => observer.disconnect();
  }, [editor, position, node, zoom]);

  const limit = (attribute: Attribute, value: number) =>
    Math.round(Math.min(controls[attribute].max, Math.max(controls[attribute].min, value)));

  const valueAt = (attribute: Attribute, gesture: Drag, event: PointerEvent<HTMLButtonElement>) => {
    if (attribute === "minHeightMm")
      return limit(attribute, gesture.values[attribute] + (event.clientY - gesture.y) / gesture.scale / pxPerMm);
    const distance = (gesture.x - event.clientX) / gesture.scale;
    return limit(attribute, gesture.values[attribute] + (attribute === "widthPct" ? 100 * distance / gesture.width : distance));
  };

  const commit = (attribute: Attribute, value: number) => {
    const state = editor.state;
    if (state.doc.nodeAt(position) !== node || node.attrs[attribute] === value) return;
    const transaction = state.tr.setNodeAttribute(position, attribute, value);
    editor.view.dispatch(closeHistory(transaction.setSelection(NodeSelection.create(transaction.doc, position))));
  };

  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || drag.current) return;
    const geometry = bounds();
    if (!geometry) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY, scale: geometry.scale, width: geometry.width,
      values: { widthPct: node.attrs.widthPct ?? 100, padding: node.attrs.padding ?? geometry.padding,
        minHeightMm: node.attrs.minHeightMm ?? Math.min(60, geometry.rect.height / geometry.scale / pxPerMm) }
    };
  };

  const finish = (event: PointerEvent<HTMLButtonElement>, attribute: Attribute, apply: boolean) => {
    const gesture = drag.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    drag.current = undefined;
    setGuide(undefined);
    if (!apply || Math.abs(attribute === "minHeightMm" ? event.clientY - gesture.y : event.clientX - gesture.x) < 3) return;
    const value = valueAt(attribute, gesture, event);
    if (value !== Math.round(gesture.values[attribute])) commit(attribute, value);
  };

  const siblingAt = (direction: -1 | 1, clientY?: number) => {
    const state = editor.state;
    if (state.doc.nodeAt(position) !== node) return;
    const from = state.doc.resolve(position);
    const parent = from.parent;
    const index = from.index();
    let target = index;
    let targetPosition = position;
    for (let i = index + direction; i >= 0 && i < parent.childCount; i += direction) {
      const sibling = parent.child(i);
      if (sibling.type !== node.type) break;
      const previous = targetPosition;
      targetPosition += direction === 1 ? parent.child(i - 1).nodeSize : -sibling.nodeSize;
      const element = editor.view.nodeDOM(targetPosition);
      if (!(element instanceof HTMLElement)) break;
      const rect = element.getBoundingClientRect();
      if (clientY !== undefined && direction * (clientY - (rect.top + rect.height / 2)) < 0) {
        targetPosition = previous;
        break;
      }
      target = i;
      if (clientY === undefined) break;
    }
    if (target === index) return;
    return { targetPosition, insertAt: direction === 1 ? targetPosition + parent.child(target).nodeSize : targetPosition };
  };

  const reorder = (destination: NonNullable<ReturnType<typeof siblingAt>>) => {
    const tr = editor.state.tr.delete(position, position + node.nodeSize);
    const insertAt = tr.mapping.map(destination.insertAt);
    tr.insert(insertAt, node);
    tr.setSelection(NodeSelection.create(tr.doc, insertAt));
    editor.view.dispatch(closeHistory(tr.scrollIntoView()));
  };

  const endMove = (event: PointerEvent<HTMLButtonElement>, accept: boolean) => {
    const gesture = move.current;
    if (gesture?.pointer !== event.pointerId) return;
    move.current = undefined;
    setDropGuide(undefined);
    if (!accept || Math.abs(event.clientY - gesture.y) < 3) return;
    const target = siblingAt(event.clientY < gesture.y ? -1 : 1, event.clientY);
    if (target) reorder(target);
  };

  return <div ref={overlay} className="box-drag-overlay no-print">
    {dropGuide && <span className="box-drop-guide" style={dropGuide}/>}
    <button type="button" className="box-drag-grip box-move-grip" hidden={!moveAnchor} style={moveAnchor}
      aria-label="نقل الصندوق"
      onPointerDown={event => {
        if (event.button !== 0 || move.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        move.current = { pointer: event.pointerId, y: event.clientY };
      }}
      onPointerMove={event => {
        const gesture = move.current;
        if (gesture?.pointer !== event.pointerId) return;
        const direction = event.clientY < gesture.y ? -1 : 1;
        const target = siblingAt(direction, event.clientY);
        const geometry = bounds();
        const element = target && editor.view.nodeDOM(target.targetPosition);
        const rect = element instanceof HTMLElement ? element.getBoundingClientRect() : undefined;
        setDropGuide(geometry && rect ? { left: (rect.left - geometry.origin.left) / geometry.scale,
          top: ((direction < 0 ? rect.top : rect.bottom) - geometry.origin.top) / geometry.scale } : undefined);
      }}
      onPointerUp={event => endMove(event, true)} onPointerCancel={event => endMove(event, false)}
      onLostPointerCapture={event => endMove(event, false)}
      onKeyDown={event => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const target = siblingAt(event.key === "ArrowUp" ? -1 : 1);
        if (target) reorder(target);
      }}>↕</button>
    {attributes.map(attribute => {
      const anchor = anchors?.[attribute];
      const current = guide?.attribute === attribute ? guide : undefined;
      return <button key={attribute} type="button" className="box-drag-grip" hidden={!anchor}
        aria-label={controls[attribute].label}
        style={{ left: (anchor?.left ?? 0) + (attribute === "minHeightMm" ? 0 : current?.offset ?? 0),
          top: (anchor?.top ?? 0) + (attribute === "minHeightMm" ? current?.offset ?? 0 : 0),
          cursor: attribute === "minHeightMm" ? "ns-resize" : undefined }}
        onPointerDown={start}
        onPointerMove={event => {
          const gesture = drag.current;
          if (!gesture || gesture.pointer !== event.pointerId) return;
          const value = valueAt(attribute, gesture, event);
          const offset = gesture.values[attribute] - value;
          setGuide({ attribute, offset: attribute === "minHeightMm" ? -offset * pxPerMm : attribute === "widthPct" ? offset * gesture.width / 100 : offset, value });
        }}
        onPointerUp={event => finish(event, attribute, true)}
        onPointerCancel={event => finish(event, attribute, false)}
        onLostPointerCapture={event => finish(event, attribute, false)}
        onKeyDown={event => {
          const keys = attribute === "minHeightMm" ? ["ArrowDown", "ArrowUp"] : ["ArrowLeft", "ArrowRight"];
          if (!keys.includes(event.key)) return;
          const geometry = bounds();
          if (!geometry) return;
          event.preventDefault();
          const value = node.attrs[attribute] ?? (attribute === "widthPct" ? 100 : attribute === "padding" ? Math.round(geometry.padding) : geometry.rect.height / geometry.scale / pxPerMm);
          const step = event.key === keys[0] ? 1 : -1;
          commit(attribute, limit(attribute, value + step));
        }}>
        {current ? `${current.value}${controls[attribute].unit}` : controls[attribute].icon}
      </button>;
    })}
  </div>;
}
