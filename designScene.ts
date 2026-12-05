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
export type DesignScene = { width: number; height: number; unit: "mm" | "cover"; layers: DesignElement[] };

export function pageDesignScene(layout: FreeLayout): DesignScene {
  return { width: page.width, height: page.height, unit: "mm", layers: layout.frames.map(frame => {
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
  return { width: 700, height: 990, unit: "cover", layers };
}
