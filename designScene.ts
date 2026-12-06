import { groupMemberState, type DesignGroup } from "./designGroups";
import type { CoverDraft, LayerKey, BuiltinLayer } from "./coverDesign";
import { page, rotatedFrameOverflow, type FreeLayout } from "./freeLayout";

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
    const state = groupMemberState(layout.groups, frame.id);
    const base = { id: frame.id, geometry: { x: frame.x, y: frame.y, width: frame.width, height: frame.height, rotation: frame.rotation ?? 0 },
      opacity: 1, hidden: !!state?.hidden, locked: !!state?.locked };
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
    const state = groupMemberState(draft.groups, id);
    const base = {
      id, geometry: {
        x: current.x, y: current.y, rotation: current.rotation,
        ...(item ? { width: item.width * current.size / 100, height: item.height * current.size / 100 } : {})
      },
      opacity: item?.opacity ?? 1, hidden: current.hidden || !!state?.hidden, locked: !!item?.locked || !!state?.locked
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
  const bounds = layers.map(({ geometry }) => {
    const width = scene.unit === "mm" ? geometry.width ?? 0 : 0;
    const height = scene.unit === "mm" ? geometry.height ?? 0 : 0;
    const extra = rotatedFrameOverflow(width, height, geometry.rotation);
    return { left: geometry.x - extra.x, top: geometry.y - extra.y,
      right: geometry.x + width + extra.x, bottom: geometry.y + height + extra.y };
  });
  dx = clamp(dx, Math.max(...bounds.map(item => margin - item.left)),
    Math.min(...bounds.map(item => scene.width - margin - item.right)));
  dy = clamp(dy, Math.max(...bounds.map(item => margin - item.top)),
    Math.min(...bounds.map(item => scene.height - margin - item.bottom)));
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

export type GroupTransform = { kind: "scale"; factor: number } | { kind: "rotate"; degrees: number };
export type GroupGeometry = Geometry & { scale: number };

const extent = (width: number, height: number, rotation: number) => {
    const angle = rotation * Math.PI / 180;
    return { x: (Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle))) / 2,
      y: (Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle))) / 2 };
  };

function groupCenters(boxes: Geometry[], physical: boolean) {
  return boxes.map(box => {
    const half = extent(box.width ?? 0, box.height ?? 0, box.rotation);
    return { x: box.x + (physical ? (box.width ?? 0) / 2 : 0),
      y: box.y + (physical ? (box.height ?? 0) / 2 : 0), half };
  });
}

function boundsOfCenters(centers: ReturnType<typeof groupCenters>) {
  return {
    left: Math.min(...centers.map(p => p.x - p.half.x)), right: Math.max(...centers.map(p => p.x + p.half.x)),
    top: Math.min(...centers.map(p => p.y - p.half.y)), bottom: Math.max(...centers.map(p => p.y + p.half.y))
  };
}

export function designGroupBounds(scene: DesignScene, group: DesignGroup) {
  return boundsOfCenters(groupCenters(scene.layers.filter(layer => group.members.includes(layer.id))
    .map(layer => layer.geometry), scene.unit === "mm"));
}

export function transformDesignGroup(scene: DesignScene, group: DesignGroup, command: GroupTransform): Map<string, GroupGeometry> | null {
  const elements = group.members.map(id => scene.layers.find(layer => layer.id === id));
  if (elements.length < 2 || elements.some(layer => !layer || layer.hidden || layer.locked)) return null;
  const boxes = elements.flatMap(layer => layer ? [layer.geometry] : []);
  const scale = command.kind === "scale" ? command.factor : 1;
  const degrees = command.kind === "rotate" ? command.degrees : 0;
  if (!(scale > 0) || !Number.isFinite(scale) || !Number.isFinite(degrees)) return null;
  const physical = scene.unit === "mm";
  const centers = groupCenters(boxes, physical);
  const { left, right, top, bottom } = boundsOfCenters(centers);
  const pivot = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const angle = degrees * Math.PI / 180;
  const result = new Map<string, GroupGeometry>();
  const quantize = (n: number) => physical ? Math.round(n) : n;
  for (const [index, box] of boxes.entries()) {
    const center = centers[index];
    const dx = (center.x - pivot.x) * scale;
    const dy = (center.y - pivot.y) * scale;
    const x = pivot.x + dx * Math.cos(angle) - dy * Math.sin(angle);
    const y = pivot.y + dx * Math.sin(angle) + dy * Math.cos(angle);
    const rotation = ((box.rotation + degrees + 180) % 360 + 360) % 360 - 180;
    const width = box.width === undefined ? undefined : quantize(box.width * scale);
    const height = box.height === undefined ? undefined : quantize(box.height * scale);
    const left = quantize(x - (physical ? (width ?? 0) / 2 : 0));
    const top = quantize(y - (physical ? (height ?? 0) / 2 : 0));
    if (physical) {
      if (width === undefined || height === undefined || width < 10 || height < 10) return null;
      const half = extent(width, height, rotation);
      const cx = left + width / 2;
      const cy = top + height / 2;
      if (Math.min(left, cx - half.x) < page.margin - 1e-8 || Math.min(top, cy - half.y) < page.margin - 1e-8 ||
          Math.max(left + width, cx + half.x) > scene.width - page.margin + 1e-8 ||
          Math.max(top + height, cy + half.y) > scene.height - page.margin + 1e-8) return null;
    } else if (left < 0 || top < 0 || left > scene.width || top > scene.height) return null;
    result.set(group.members[index], { x: left, y: top, width, height, rotation, scale });
  }
  return result;
}
