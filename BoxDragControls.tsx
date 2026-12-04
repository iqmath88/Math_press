import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type { Editor } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";

type Attribute = "widthPct" | "padding";
type Point = { left: number; top: number };
type Drag = { pointer: number; x: number; scale: number; width: number; values: Record<Attribute, number> };

export default function BoxDragControls({ editor, position, node, zoom }: {
  editor: Editor; position: number; node: Node; zoom: number;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>();
  const [anchors, setAnchors] = useState<{ widthPct: Point; padding: Point }>();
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
      setAnchors({
        widthPct: { left: (rect.left - origin.left) / scale, top: (rect.top - origin.top + rect.height / 2) / scale },
        padding: { left: (rect.right - origin.left) / scale, top: (rect.top - origin.top + rect.height / 2) / scale }
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(initial.box);
    observer.observe(initial.source);
    measure();
    return () => observer.disconnect();
  }, [editor, position, node, zoom]);

  const valueAt = (attribute: Attribute, gesture: Drag, x: number) => {
    const distance = (gesture.x - x) / gesture.scale;
    const amount = attribute === "widthPct" ? 100 * distance / gesture.width : distance;
    return Math.round(Math.min(attribute === "widthPct" ? 100 : 48,
      Math.max(attribute === "widthPct" ? 40 : 0, gesture.values[attribute] + amount)));
  };

  const commit = (attribute: Attribute, value: number) => {
    const state = editor.state;
    if (state.doc.nodeAt(position) !== node || node.attrs[attribute] === value) return;
    editor.view.dispatch(closeHistory(state.tr.setNodeAttribute(position, attribute, value)));
  };

  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || drag.current) return;
    const geometry = bounds();
    if (!geometry) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: event.pointerId, x: event.clientX, scale: geometry.scale, width: geometry.width,
      values: { widthPct: node.attrs.widthPct ?? 100, padding: node.attrs.padding ?? geometry.padding }
    };
  };

  const finish = (event: PointerEvent<HTMLButtonElement>, attribute: Attribute, apply: boolean) => {
    const gesture = drag.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    drag.current = undefined;
    setGuide(undefined);
    if (!apply || Math.abs(event.clientX - gesture.x) < 3) return;
    const value = valueAt(attribute, gesture, event.clientX);
    if (value !== Math.round(gesture.values[attribute])) commit(attribute, value);
  };

  return <div ref={overlay} className="box-drag-overlay no-print">
    {(["widthPct", "padding"] as const).map(attribute => {
      const anchor = anchors?.[attribute];
      const current = guide?.attribute === attribute ? guide : undefined;
      return <button key={attribute} type="button" className="box-drag-grip" hidden={!anchor}
        aria-label={attribute === "widthPct" ? "تحجيم عرض الصندوق" : "تحجيم حشوة الصندوق"}
        style={{ left: (anchor?.left ?? 0) + (current?.offset ?? 0), top: anchor?.top }}
        onPointerDown={start}
        onPointerMove={event => {
          const gesture = drag.current;
          if (!gesture || gesture.pointer !== event.pointerId) return;
          const value = valueAt(attribute, gesture, event.clientX);
          const offset = gesture.values[attribute] - value;
          setGuide({ attribute, offset: attribute === "widthPct" ? offset * gesture.width / 100 : offset, value });
        }}
        onPointerUp={event => finish(event, attribute, true)}
        onPointerCancel={event => finish(event, attribute, false)}
        onLostPointerCapture={event => finish(event, attribute, false)}
        onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          const geometry = bounds();
          if (!geometry) return;
          event.preventDefault();
          const value = node.attrs[attribute] ?? (attribute === "widthPct" ? 100 : Math.round(geometry.padding));
          const step = event.key === "ArrowLeft" ? 1 : -1;
          commit(attribute, Math.max(attribute === "widthPct" ? 40 : 0, Math.min(attribute === "widthPct" ? 100 : 48, value + step)));
        }}>
        {current ? `${current.value}${attribute === "widthPct" ? "%" : ""}` : attribute === "widthPct" ? "↔" : "⇥"}
      </button>;
    })}
  </div>;
}
