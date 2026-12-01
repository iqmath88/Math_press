import { positionIllustration } from "./illustrationStyle";
import { Node } from "@tiptap/core";

export type InkPoint = [number, number, number];
export type InkStroke = { ink: string; width: number; opacity: number; points: InkPoint[] };
export const INK_WIDTH = 600;
export const INK_HEIGHT = 340;
export const MAX_STROKES = 120;
export const MAX_POINTS = 480;

export function validInk(value: unknown): value is InkStroke[] {
  return Array.isArray(value) && value.length <= MAX_STROKES && value.every(stroke =>
    stroke && /^#[0-9a-f]{6}$/i.test(stroke.ink) && Number.isFinite(stroke.width) &&
    stroke.width >= 1 && stroke.width <= 16 && Number.isFinite(stroke.opacity) &&
    stroke.opacity >= .1 && stroke.opacity <= 1 && Array.isArray(stroke.points) &&
    stroke.points.length > 0 && stroke.points.length <= MAX_POINTS &&
    stroke.points.every((point: unknown) => Array.isArray(point) && point.length === 3 &&
      point.every(Number.isFinite) && point[0] >= 0 && point[0] <= INK_WIDTH &&
      point[1] >= 0 && point[1] <= INK_HEIGHT && point[2] > 0 && point[2] <= 1));
}

export function drawInk(svg: SVGSVGElement, strokes: InkStroke[]) {
  svg.replaceChildren();
  for (const { ink, width, opacity, points } of strokes) {
    const group = document.createElementNS(svg.namespaceURI, "g");
    group.setAttribute("opacity", String(opacity));
    group.setAttribute("stroke", ink);
    group.setAttribute("stroke-linecap", "round");
    const bands = Array.from({length: 8}, () => [] as string[]);
    for (let index = 0; index < points.length; index++) {
      const [x,y,pressure] = points[index];
      const [fromX,fromY] = points[Math.max(0,index - 1)];
      const size = Math.min(7,Math.floor(pressure*8));
      bands[size].push(`M${fromX} ${fromY}L${index === 0 ? x + .01 : x} ${y}`);
    }
    for (const [index, band] of bands.entries()) {
      if (!band.length) continue;
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("fill", "none");
      path.setAttribute("d", band.join(""));
      path.setAttribute("stroke-width", String(width * (.45 + (index+.5)/8)));
      group.append(path);
    }
    svg.append(group);
  }
}

export const InkDrawing = Node.create({
  name: "inkDrawing",
  group: "block",
  atom: true,
  draggable: false,
  addAttributes() { return { strokes: { default: [] }, caption: { default: "" }, widthMm: { default: 100 } }; },
  parseHTML() {
    return [{ tag:"figure[data-ink-drawing]", getAttrs: element => {
      try {
        const encoded = element.getAttribute("data-ink-drawing") ?? "";
        if (encoded.length > 1_500_000) return false;
        const attrs = JSON.parse(encoded);
        return validInk(attrs?.strokes) ? attrs : false;
      } catch { return false; }
    }}];
  },
  renderHTML({node, HTMLAttributes}) { return ["figure", { ...HTMLAttributes, class:"ink-drawing", "data-ink-drawing":JSON.stringify(node.attrs) }, "[رسم حر]"]; },
  renderText() { return "[رسم حر]"; },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement("figure");
      dom.className = "ink-drawing";
      dom.contentEditable = "false";
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${INK_WIDTH} ${INK_HEIGHT}`);
      svg.setAttribute("role","img");
      const caption = document.createElement("figcaption");
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "no-print ink-edit";
      edit.textContent = "تعديل الرسم الحر";
      const editDrawing = () => {
        const pos = getPos();
        if (editor.isEditable && typeof pos === "number")
          editor.view.dom.dispatchEvent(new CustomEvent("mathpress:edit-ink", { detail: pos }));
      };
      edit.addEventListener("click", editDrawing);
      dom.append(svg, caption, edit);
      const update = (attrs: typeof node.attrs) => {
        positionIllustration(dom,attrs.illustrationStyle,`${Math.min(190, Math.max(20, Number(attrs.widthMm) || 100))}mm`);
        caption.textContent = typeof attrs.caption === "string" ? attrs.caption : "";
        caption.hidden = !caption.textContent;
        svg.setAttribute("aria-label", caption.textContent || "رسم حر");
        drawInk(svg, validInk(attrs.strokes) ? attrs.strokes : []);
      };
      update(node.attrs);
      return {dom, update(next) {
        if (next.type !== node.type) return false;
        update(next.attrs);
        return true;
      }, stopEvent: event => event.target === edit, destroy() { edit.removeEventListener("click", editDrawing); }};
    };
  }
});
