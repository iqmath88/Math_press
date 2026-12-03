export const frameSelectors = {
  lead: ".furniture-lead", center: ".furniture-center", end: ".furniture-trail",
  dot: ".academic-band-dot", line: ".academic-band-rule", number: ".pg-footer-num", logo: ".academic-band-logo", qr: ".academic-band-qr",
} as const;
export type FrameElement = keyof typeof frameSelectors;
export type FrameBox = { x: number; y: number; w: number; h: number };
export type FramePlacement = Partial<Record<FrameElement, FrameBox>>;

export function readFramePlacement(input: unknown): FramePlacement | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const result: FramePlacement = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(frameSelectors, key) || !value || typeof value !== "object") return;
    const { x, y, w, h } = value as FrameBox;
    if (![x, y, w, h].every(n => Number.isFinite(n) && n >= 0 && n <= 1)
      || w <= 0 || h <= 0 || x + w > 1.000001 || y + h > 1.000001) return;
    result[key as FrameElement] = { x, y, w, h };
  }
  return result;
}

export function positionFrameElements(band: HTMLElement, placement: FramePlacement | undefined) {
  if (!placement || !band.hasAttribute("data-academic-band")) return;
  band.dataset.framePositioned = "";
  for (const [key, box] of Object.entries(placement)) {
    const element = band.querySelector<HTMLElement>(frameSelectors[key as FrameElement]);
    if (!element) continue;
    if (key === "dot" && element.parentElement !== band) band.append(element);
    element.dataset.framePlaced = "";
    const left = "var(--vf-left, 0px)";
    const right = "var(--vf-right, 0px)";
    const width = `(100% - ${left} - ${right})`;
    Object.assign(element.style, {
      left: `calc(${left} + ${width} * ${box.x})`, top: `${box.y * 100}%`,
      width: `calc(${width} * ${box.w})`, height: `${box.h * 100}%`,
    });
  }
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export function manipulateFrameBox(origin: FrameBox, dx: number, dy: number, handle: string, ratio: number | undefined): FrameBox {
  const { x, y, w, h } = origin;
  if (handle === "move") return { x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h), w, h };
  const west = handle.includes("w"), north = handle.includes("n");
  let width = clamp(w + (west ? -dx : handle.includes("e") ? dx : 0), .008, west ? x + w : 1 - x);
  let height = clamp(h + (north ? -dy : handle.includes("s") ? dy : 0), .025, north ? y + h : 1 - y);
  if (ratio && handle.length === 2) {
    const widthBefore = width;
    width = Math.min(width, height * ratio);
    height = Math.min(height, widthBefore / ratio);
  }
  return { x: west ? x + w - width : x, y: north ? y + h - height : y, w: width, h: height };
}
