import { illustrationAfterResize } from "./illustrationStyle";
import type { NodeViewRendererProps } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { NodeSelection } from "@tiptap/pm/state";

export const pxPerMm = 96 / 25.4;
export const mediaDimension = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 5 && value <= 400 ? value : null;

export const mediaSizeAttributes = Object.fromEntries(
  ["widthMm", "heightMm", "lockAspect"].map(key => [key, {
    default: null,
    parseHTML: (element: HTMLElement) => {
      try { return JSON.parse(element.getAttribute("data-media-" + key) ?? "null"); } catch { return null; }
    },
    renderHTML: (attrs: Record<string, unknown>) =>
      attrs[key] == null ? {} : { ["data-media-" + key]: JSON.stringify(attrs[key]) }
  }])
);

export function mediaWidthLimit(frame: HTMLElement) {
  const container = frame.closest<HTMLElement>(".studio-image, .studio-shape, .graph-node");
  const parent = container?.parentElement;
  if (!parent) return 250;
  const css = getComputedStyle(parent);
  return Math.min(400, Math.max(5, (parent.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)) / pxPerMm));
}

export function mediaResizeHandle(
  { editor, getPos, node }: Pick<NodeViewRendererProps, "editor" | "getPos" | "node">,
  figure: HTMLElement,
  media: () => HTMLElement | SVGElement | null,
  supportsRotation = true,
) {
  const handle = document.createElement("span");
  handle.className = "studio-resize-handle no-print";
  handle.setAttribute("aria-hidden", "true");
  const handles = ["nw", "n", "ne", "w", "e", "sw", "s", "se", ...(supportsRotation ? ["rotate"] : [])];
  let cancel: (() => void) | undefined;
  const stopEvent = (event: Event) => event.target instanceof Node && handle.contains(event.target);
  for (const edge of handles) {
    const grip = document.createElement("span");
    grip.dataset.resize = edge;
    handle.append(grip);
    grip.addEventListener("pointerdown", start => {
      const position = getPos();
      const item = media();
      const selection = editor.state.selection;
      if (start.button !== 0 || typeof position !== "number" || !item ||
          !(selection instanceof NodeSelection) || selection.from !== position) return;
      const rect = handle.getBoundingClientRect();
      const paper = figure.closest<HTMLElement>(".paper");
      const scale = paper && paper.offsetWidth ? paper.getBoundingClientRect().width / paper.offsetWidth : 1;
      const width = rect.width / scale;
      const height = rect.height / scale;
      if (!width || !height || !Number.isFinite(scale) || scale <= 0) return;
      const maxWidth = mediaWidthLimit(figure);
      const maxHeight = Math.min(400, (editor.storage.pagination?.layout?.pageHeightMm ?? 297) -
        (editor.storage.pagination?.layout?.marginTopMm ?? 18) - (editor.storage.pagination?.layout?.marginBottomMm ?? 18) - 12);
      const keepRatio = selection.node.attrs.lockAspect !== false;
      const pointer = start.pointerId;
      const rotate = edge === "rotate";
      const horizontal = edge.includes("w") ? -1 : edge.includes("e") ? 1 : 0;
      const vertical = edge.includes("n") ? -1 : edge.includes("s") ? 1 : 0;
      const angle = (event: PointerEvent) =>
        Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2)) * 180 / Math.PI;
      const initialAngle = angle(start);
      const initialRotation = Number(selection.node.attrs.rotation) || 0;
      const previousTransform = item.style.transform;
      let frame = 0;
      let latest = start;
      let patch: Record<string, number> = {};

      const update = (event: PointerEvent) => {
        if (rotate) {
          const delta = angle(event) - initialAngle;
          patch = { rotation: Math.round(((initialRotation + delta) % 360 + 540) % 360 - 180) };
          item.style.transform = `rotate(${delta}deg)`;
          return;
        }
        let nextWidth = width + horizontal * (event.clientX - start.clientX) / scale;
        let nextHeight = height + vertical * (event.clientY - start.clientY) / scale;
        if (horizontal && vertical && keepRatio) {
          const factor = Math.abs(nextWidth / width - 1) >= Math.abs(nextHeight / height - 1) ? nextWidth / width : nextHeight / height;
          const bounded = Math.min(maxWidth * pxPerMm / width, maxHeight * pxPerMm / height,
            Math.max(5 * pxPerMm / Math.min(width, height), factor));
          nextWidth = width * bounded;
          nextHeight = height * bounded;
        }
        nextWidth = Math.min(maxWidth * pxPerMm, Math.max(5 * pxPerMm, nextWidth));
        nextHeight = Math.min(maxHeight * pxPerMm, Math.max(5 * pxPerMm, nextHeight));
        // Freeze the untouched axis too, since its default is derived from the other axis.
        patch = { widthMm: Math.round(10 * nextWidth / pxPerMm) / 10, heightMm: Math.round(10 * nextHeight / pxPerMm) / 10 };
        const sx = nextWidth / width;
        const sy = nextHeight / height;
        handle.style.transform = `scale(${sx}, ${sy})`;
        const uniform = item instanceof SVGElement && selection.node.attrs.kind !== "rectangle" ? Math.min(sx, sy) : null;
        item.style.transform = uniform === null ? handle.style.transform : `scale(${uniform})`;
      };
      // The preview changes only transforms, so pagination observers see a resize on commit.
      const listeners = new AbortController();
      const options = { signal: listeners.signal };
      cancel?.();
      const cleanup = () => {
        listeners.abort();
        cancelAnimationFrame(frame);
        item.style.transform = previousTransform;
        item.style.transformOrigin = originalOrigin;
        handle.style.transform = "";
        handle.style.transformOrigin = "";
        if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
        cancel = undefined;
      };
      const originalOrigin = item.style.transformOrigin;
      const origin = rotate ? "center" : `${horizontal < 0 ? "right" : horizontal > 0 ? "left" : "center"} ${vertical < 0 ? "bottom" : vertical > 0 ? "top" : "center"}`;
      item.style.transformOrigin = handle.style.transformOrigin = origin;
      cancel = cleanup;
      grip.setPointerCapture(pointer);
      grip.addEventListener("pointermove", event => {
        if (event.pointerId !== pointer) return;
        latest = event;
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(latest); });
      }, options);
      grip.addEventListener("pointerup", event => {
        if (event.pointerId !== pointer) return;
        update(event);
        cleanup();
        const { state, view } = editor;
        if (Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < 3 ||
            getPos() !== position || !(state.selection instanceof NodeSelection) ||
            state.selection.from !== position || state.selection.node !== selection.node || state.selection.node.type !== node.type) return;
        const transaction = closeHistory(state.tr.setNodeMarkup(position, undefined, { ...selection.node.attrs, ...patch,
          ...(selection.node.attrs.illustrationStyle == null ? {} : {illustrationStyle:illustrationAfterResize(selection.node.attrs.illustrationStyle)}) }));
        view.dispatch(transaction.setSelection(NodeSelection.create(transaction.doc, position)));
        view.dispatch(closeHistory(view.state.tr).setMeta("addToHistory", false));
      }, options);
      grip.addEventListener("pointercancel", cleanup, options);
      grip.addEventListener("lostpointercapture", cleanup, options);
      start.preventDefault();
    });
  }
  return { handle, stopEvent, destroyResize: () => cancel?.() };
}
