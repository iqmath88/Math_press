import { validDesignGroups, type DesignGroup } from "./designGroups";
export type BuiltinLayer = "grade" | "title" | "subtitle" | "teacher" | "school" | "year" | "motif" | "logo";
export type LayerKey = BuiltinLayer | `custom-${string}`;
export type CustomElement = {id:LayerKey; kind:"image"|"text"|"shape"; text?:string; src?:string; processedSrc?:string; tolerance?:number; borderWidth?:number; borderColor?:string; shadow?:number; fade?:number; width:number; height:number; pixelsW?:number; pixelsH?:number; opacity:number; mask?:"rect"|"ellipse"; fit?:"meet"|"slice"; locked?:boolean; brightness?:number; contrast?:number; saturation?:number; shape?:"rect"|"ellipse"|"triangle"};
export type Layer = { x?:number; y?:number; size?:number; rotation?:number; color?:string; font?:string; hidden?:boolean };
export type CoverDraft = { template:string; title:string; subtitle:string; grade:string; teacher:string; year:string; school:string; phone:string; bg:string; accent:string; ink:string; logo:string; logoSize:number; logoX:number; logoY:number; motif:boolean; font:string; titleY?:number; titleSize?:number; layers?:Partial<Record<LayerKey,Layer>>; backgroundImage?:string; backgroundOpacity?:number; motifStyle?: "template" | "sculpture" | "orb" | "mesh"; geometry?: "cone" | "torus" | "sphere" | "saddle"; azimuth?:number; elevation?:number; light?:number; material?: "metal" | "matte" | "glass"; editorial?:boolean; frame?:boolean; order?:LayerKey[]; custom?:CustomElement[]; blank?:boolean; groups?: DesignGroup[] };

export type CoverDesign = { draft: CoverDraft; dpi: number };
const builtinKeys = new Set(["grade", "title", "subtitle", "teacher", "school", "year", "motif", "logo"]);
const layerKey = (value: unknown) => typeof value === "string" &&
  (builtinKeys.has(value) || /^custom-[a-z\d-]{1,64}$/i.test(value));
const color = (value: unknown) => typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
const text = (value: unknown) => typeof value === "string" && value.length <= 1000;
const font = (value: unknown) => typeof value === "string" && /^[\p{L}\p{N} ,'-]{1,100}$/u.test(value);
const numeric = (value: unknown) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 50_000_000;
const bool = (value: unknown) => typeof value === "boolean";
const image = (value: unknown) => value === "" || typeof value === "string" &&
  value.length <= 18_000_000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
type Check = (value: unknown) => boolean;
const oneOf = (...values: string[]): Check => value => typeof value === "string" && values.includes(value);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const validFields = (value: Record<string, unknown>, rules: Record<string, Check>) =>
  Object.entries(value).every(([key, item]) => Object.hasOwn(rules, key) && rules[key](item));
const layerFields = { x: numeric, y: numeric, size: numeric, rotation: numeric, color, font, hidden: bool };
const customFields = {
  id: layerKey, kind: oneOf("image", "text", "shape"), text, src: image, processedSrc: image,
  tolerance: numeric, borderWidth: numeric, borderColor: color, shadow: numeric, fade: numeric,
  width: numeric, height: numeric, pixelsW: numeric, pixelsH: numeric, opacity: numeric,
  mask: oneOf("rect", "ellipse"), fit: oneOf("meet", "slice"), locked: bool,
  brightness: numeric, contrast: numeric, saturation: numeric, shape: oneOf("rect", "ellipse", "triangle")
};
const required = {
  template: text, title: text, subtitle: text, grade: text, teacher: text, year: text, school: text, phone: text,
  bg: color, accent: color, ink: color, logo: image, logoSize: numeric, logoX: numeric, logoY: numeric, motif: bool, font
};

export function readCoverDesign(value: unknown): CoverDesign | null {
  if (!record(value) || ![150, 216, 300, 450, 600].includes(Number(value.dpi)) || typeof value.dpi !== "number" ||
    Object.keys(value).some(key => key !== "dpi" && key !== "draft") || !record(value.draft)) return null;
  const draft = value.draft;
  if (!Object.entries(required).every(([key, check]) => check(draft[key]))) return null;
  const valid = validFields(draft, {
    ...required, titleY: numeric, titleSize: numeric, backgroundImage: image, backgroundOpacity: numeric,
    motifStyle: oneOf("template", "sculpture", "orb", "mesh"), geometry: oneOf("cone", "torus", "sphere", "saddle"),
    azimuth: numeric, elevation: numeric, light: numeric, material: oneOf("metal", "matte", "glass"),
    editorial: bool, frame: bool, blank: bool,
    groups: item => validDesignGroups(item, [
      ...(draft.blank ? [] : builtinKeys),
      ...(Array.isArray(draft.custom) ? draft.custom.filter(record).map(element => String(element.id)) : [])
    ]),
    layers: item => record(item) && Object.keys(item).length <= 48 &&
      Object.entries(item).every(([key, layer]) => layerKey(key) && record(layer) && validFields(layer, layerFields)),
    order: item => Array.isArray(item) && item.length <= 48 && item.every(layerKey),
    custom: item => Array.isArray(item) && item.length <= 40 && new Set(item.map(element => element?.id)).size === item.length &&
      item.every(element => record(element) && typeof element.id === "string" && element.id.startsWith("custom-") &&
        ["text", "image", "shape"].includes(String(element.kind)) && numeric(element.width) && numeric(element.height) &&
        numeric(element.opacity) && validFields(element, customFields))
  });
  return valid && JSON.stringify(value).length <= 20_000_000 ? value as CoverDesign : null;
}
