import { validDesignGroups, type DesignGroup } from "./designGroups";
export type Frame = {
  id: string;
  kind: "text" | "math" | "shape";
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
};

export type FreeLayout = { format: "mathpress-free-layout"; version: 1 | 2; frames: Frame[]; groups?: DesignGroup[] };
export const page = { width: 210, height: 297, margin: 8 };

export function rotatedFrameOverflow(width: number, height: number, rotation = 0) {
  const angle = rotation * Math.PI / 180;
  const sin = Math.abs(Math.sin(angle));
  const cos = Math.abs(Math.cos(angle));
  return {
    x: Math.max(0, Math.ceil((width * cos + height * sin - width) / 2 - 1e-8)),
    y: Math.max(0, Math.ceil((width * sin + height * cos - height) / 2 - 1e-8))
  };
}

export function placeFrame(frame: Frame, x: number, y: number): Frame {
  const overflow = rotatedFrameOverflow(frame.width, frame.height, frame.rotation);
  const limit = (value: number, end: number, inset: number) =>
    Math.min(end - page.margin - inset, Math.max(page.margin + inset, Math.round(value)));
  return { ...frame, x: limit(x, page.width - frame.width, overflow.x),
    y: limit(y, page.height - frame.height, overflow.y) };
}

export function readFreeLayout(value: unknown): FreeLayout | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<FreeLayout>;
  if (candidate.format !== "mathpress-free-layout" || (candidate.version !== 1 && candidate.version !== 2) ||
      !Array.isArray(candidate.frames) || candidate.frames.length > 80) return null;
  const ids = new Set<string>();
  const frames: Frame[] = [];
  for (const item of candidate.frames) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !/^[a-z0-9-]{1,64}$/i.test(item.id) || ids.has(item.id) ||
        !["text", "math", "shape"].includes(item.kind) || typeof item.value !== "string" || item.value.length > 4_000 ||
        ![item.x, item.y, item.width, item.height].every(Number.isInteger) ||
        item.width < 10 || item.height < 10 || item.x < page.margin || item.y < page.margin ||
        item.x + item.width > page.width - page.margin || item.y + item.height > page.height - page.margin) return null;
    if (item.rotation !== undefined && (candidate.version !== 2 ||
        !Number.isFinite(item.rotation) || Math.abs(item.rotation) > 180)) return null;
    if (item.rotation) {
      const placed = placeFrame(item, item.x, item.y);
      if (placed.x !== item.x || placed.y !== item.y) return null;
    }
    ids.add(item.id);
    frames.push({ id: item.id, kind: item.kind, value: item.value, x: item.x, y: item.y, width: item.width, height: item.height, ...(item.rotation ? { rotation: item.rotation } : {}) });
  }
  if (candidate.version === 1) return candidate.groups === undefined
    ? { format: "mathpress-free-layout", version: 1, frames } : null;
  if (!(Array.isArray(candidate.groups) && candidate.groups.length === 0 && frames.some(frame => frame.rotation)) &&
      !validDesignGroups(candidate.groups, [...ids])) return null;
  return { format: "mathpress-free-layout", version: 2, frames, groups: candidate.groups };
}
