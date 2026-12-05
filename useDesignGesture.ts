import { useRef, useState, type PointerEvent } from "react";
import { designPointerDelta } from "./designInteractions";

type Project<T, P> = (snapshot: T, dx: number, dy: number) => P | undefined;

export function useDesignGesture<T, P>(project: Project<T, P>, commit: (patch: P) => void) {
  const active = useRef<{ id: number; x: number; y: number; scaleX: number; scaleY: number; snapshot: T }>();
  const [preview, setPreview] = useState<P>();
  const sample = (event: PointerEvent<Element>, gesture: NonNullable<typeof active.current>) => {
    const { dx, dy } = designPointerDelta(event.clientX, event.clientY, gesture, gesture.scaleX, gesture.scaleY);
    return dx || dy ? project(gesture.snapshot, dx, dy) : undefined;
  };
  const finish = (event: PointerEvent<Element>, accept: boolean) => {
    const gesture = active.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    active.current = undefined;
    setPreview(undefined);
    if (accept) {
      const patch = sample(event, gesture);
      if (patch !== undefined) commit(patch);
    }
  };

  return {
    preview,
    begin(event: PointerEvent<Element>, snapshot: T, scaleX: number, scaleY = scaleX) {
      if (active.current || event.button !== 0 || !Number.isFinite(scaleX) || scaleX <= 0 ||
          !Number.isFinite(scaleY) || scaleY <= 0) return false;
      event.currentTarget.setPointerCapture(event.pointerId);
      active.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scaleX, scaleY, snapshot };
      return true;
    },
    handlers: {
      onPointerMove(event: PointerEvent<Element>) {
        const gesture = active.current;
        if (gesture?.id === event.pointerId) setPreview(sample(event, gesture));
      },
      onPointerUp: (event: PointerEvent<Element>) => finish(event, true),
      onPointerCancel: (event: PointerEvent<Element>) => finish(event, false),
      onLostPointerCapture: (event: PointerEvent<Element>) => finish(event, false)
    }
  };
}
