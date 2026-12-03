/** html2canvas 1.4 can parse rgb(), but browsers serialize color-mix(in srgb, …) as color(srgb …). */
export function rasterColor(value: string) {
  const decimal = "([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?%?)";
  const color = new RegExp(`color\\(srgb\\s+${decimal}\\s+${decimal}\\s+${decimal}(?:\\s*\\/\\s*${decimal})?\\s*\\)`, "gi");
  const fraction = (text: string) => Math.max(0, Math.min(1, parseFloat(text) / (text.endsWith("%") ? 100 : 1)));
  return value.replace(color, (_match, red: string, green: string, blue: string, opacity?: string) =>
    `rgba(${[red,green,blue].map(channel=>Math.round(fraction(channel)*255)).join(",")},${opacity === undefined ? 1 : fraction(opacity)})`);
}

const cssColors = ["color","background-color","background-image","border-top-color","border-right-color",
  "border-bottom-color","border-left-color","box-shadow","text-shadow","text-decoration-color","outline-color"];

export function normalizeBoxColorsForRaster(sheet: HTMLElement) {
  const matches = sheet.querySelectorAll<HTMLElement>(".creative-block, .creative-block-label, .creative-block-content > *");
  const changes: [HTMLElement,string,string][] = [];
  const getStyle = sheet.ownerDocument.defaultView?.getComputedStyle;
  if (!getStyle) return;
  for (const element of matches) {
    const style = getStyle.call(sheet.ownerDocument.defaultView,element);
    for (const property of cssColors) {
      const value = style.getPropertyValue(property);
      if (!value.includes("color(srgb")) continue;
      const normalized = rasterColor(value);
      if (normalized !== value) changes.push([element,property,normalized]);
    }
  }
  for (const [element,property,value] of changes) element.style.setProperty(property,value,"important");
}
