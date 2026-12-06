import type { DesignGroup } from "./designGroups";
import type { CoverDraft, LayerKey, BuiltinLayer } from "./coverDesign";
import { page, type FreeLayout } from "./freeLayout";

type Geometry = { x: number; y: number; width?: number; height?: number; rotation: number };
type Base = { id: string; geometry: Geometry; opacity: number; hidden: boolean; locked: boolean; groupId?: string };
export type DesignElement = Base & (
  | { kind: "text"; text: string; font?: string; color?: string }
  | { kind: "equation"; latex: string }
  | { kind: "image"; source: string; processed?: string }
  | { kind: "shape"; shape: string }
  | { kind: "geometry"; geometryType?: CoverDraft["geometry"] }
);
export type DesignScene = { width: number; height: number; unit: "mm" | "cover"; layers: DesignElement[]; groups?: DesignGroup[] };

export function pageDesignScene(layout: FreeLayout): DesignScene {
  return { width: page.width, height: page.height, unit: "mm", groups: layout.groups, layers: layout.frames.map(frame => {
    const base = { id: frame.id, geometry: { x: frame.x, y: frame.y, width: frame.width, height: frame.height, rotation: 0 },
      opacity: 1, hidden: false, locked: false };
    if (frame.kind === "text") return { ...base, kind: "text", text: frame.value };
    if (frame.kind === "math") return { ...base, kind: "equation", latex: frame.value };
    return { ...base, kind: "shape", shape: "rect" };
  }) };
}

type CoverTransform = { x: number; y: number; size: number; rotation: number; hidden: boolean; font: string; color: string };
export function coverDesignScene(draft: CoverDraft, order: LayerKey[], transform: (id: LayerKey) => CoverTransform): DesignScene {
  const layers: DesignElement[] = [];
  const custom = new Map(draft.custom?.map(item => [item.id, item]));
  for (const id of order) {
    const current = transform(id);
    const item = custom.get(id);
    const base = {
      id, geometry: {
        x: current.x, y: current.y, rotation: current.rotation,
        ...(item ? { width: item.width * current.size / 100, height: item.height * current.size / 100 } : {})
      },
      opacity: item?.opacity ?? 1, hidden: current.hidden, locked: item?.locked ?? false
    };
    if (item?.kind === "image") layers.push({ ...base, kind: "image", source: item.src ?? "", processed: item.processedSrc });
    else if (item?.kind === "shape") layers.push({ ...base, kind: "shape", shape: item.shape ?? "rect" });
    else if (id === "logo") layers.push({ ...base, kind: "image", source: draft.logo });
    else if (id === "motif") layers.push({ ...base, kind: "geometry", geometryType: draft.geometry });
    else if (item?.kind === "text" || !id.startsWith("custom-")) {
      const key = id as Exclude<BuiltinLayer, "logo" | "motif">;
      layers.push({ ...base, kind: "text", text: item?.text ?? draft[key] ?? "", font: current.font, color: current.color });
    }
  }
  return { width: 700, height: 990, unit: "cover", layers, groups: draft.groups };
}

export type DesignPosition = Pick<Geometry, "x" | "y">;

export function moveDesignSelection(
  scene: DesignScene, ids: readonly string[], dx: number, dy: number,
  options: { margin?: number; round?: boolean; snapId?: string; centerTolerance?: number } = {},
): Map<string, DesignPosition> {
  const layers = scene.layers.filter(layer => ids.includes(layer.id) && !layer.locked && !layer.hidden);
  const result = new Map<string, DesignPosition>();
  if (!layers.length) return result;

  const anchor = layers.find(layer => layer.id === options.snapId);
  if (anchor && options.centerTolerance !== undefined) {
    const centerX = scene.width / 2 - anchor.geometry.x;
    const centerY = scene.height / 2 - anchor.geometry.y;
    if (Math.abs(dx - centerX) < options.centerTolerance) dx = centerX;
    if (Math.abs(dy - centerY) < options.centerTolerance) dy = centerY;
  }
  const margin = options.margin ?? 0;
  const clamp = (value: number, low: number, high: number) => low <= high ? Math.max(low, Math.min(high, value)) : 0;
  dx = clamp(dx, Math.max(...layers.map(({ geometry }) => margin - geometry.x)),
    Math.min(...layers.map(({ geometry }) => scene.width - margin - geometry.x - (scene.unit === "mm" ? geometry.width ?? 0 : 0))));
  dy = clamp(dy, Math.max(...layers.map(({ geometry }) => margin - geometry.y)),
    Math.min(...layers.map(({ geometry }) => scene.height - margin - geometry.y - (scene.unit === "mm" ? geometry.height ?? 0 : 0))));
  if (options.round) { dx = Math.round(dx); dy = Math.round(dy); }
  if (dx || dy) for (const { id, geometry } of layers) result.set(id, { x: geometry.x + dx, y: geometry.y + dy });
  return result;
}

export const designArrangementCommands = [
  { id: "align-horizontal", label: "محاذاة المراكز أفقياً", axis: "y", minimum: 2 },
  { id: "align-vertical", label: "محاذاة المراكز عمودياً", axis: "x", minimum: 2 },
  { id: "distribute-horizontal", label: "توزيع المراكز أفقياً", axis: "x", minimum: 3 },
  { id: "distribute-vertical", label: "توزيع المراكز عمودياً", axis: "y", minimum: 3 },
] as const;

export type DesignArrangement = typeof designArrangementCommands[number];

export function arrangeDesignSelection(scene: DesignScene, ids: readonly string[], command: DesignArrangement,
  options?: Parameters<typeof moveDesignSelection>[4]): Map<string, DesignPosition> {
  const layers = scene.layers.filter(layer => ids.includes(layer.id) && !layer.hidden && !layer.locked);
  const positions = new Map<string, DesignPosition>();
  if (layers.length < command.minimum) return positions;
  const { axis } = command;
  const center = ({ geometry }: DesignElement) => geometry[axis] +
    (scene.unit === "mm" ? (geometry[axis === "x" ? "width" : "height"] ?? 0) / 2 : 0);
  layers.sort((left, right) => center(left) - center(right));
  const first = center(layers[0]);
  const last = center(layers[layers.length - 1]);
  for (const [index, layer] of layers.entries()) {
    const target = command.minimum === 2 ? (first + last) / 2 : first + index * (last - first) / (layers.length - 1);
    const delta = target - center(layer);
    for (const [id, position] of moveDesignSelection(scene, [layer.id], axis === "x" ? delta : 0,
      axis === "y" ? delta : 0, options)) positions.set(id, position);
  }
  return positions;
}
