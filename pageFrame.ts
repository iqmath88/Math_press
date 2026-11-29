export const frameKinds = [
  ["single", "خط واحد"], ["double", "خط مزدوج"], ["academic", "أكاديمي"], ["geometric", "هندسي"], ["ornament", "زخرفة خفيفة"]
] as const;
type FrameKind = typeof frameKinds[number][0];
export type PageFrame = { kind: FrameKind; color: string; thickness: number; inset: number; opacity: number };
export const defaultPageFrame: PageFrame = { kind: "academic", color: "#193c6b", thickness: .4, inset: 6, opacity: 1 };

export function readPageFrame(raw: unknown): PageFrame | undefined {
  if (!raw || typeof raw !== "object") return;
  const value = raw as Partial<PageFrame>;
  const bounded = (number: unknown, min: number, max: number): number is number =>
    typeof number === "number" && Number.isFinite(number) && number >= min && number <= max;
  const kind = frameKinds.find(([id]) => id === value.kind)?.[0];
  if (!kind || typeof value.color !== "string" || !/^#[0-9a-f]{6}$/i.test(value.color) ||
      !bounded(value.thickness, .15, 2) || !bounded(value.inset, 2, 25) || !bounded(value.opacity, .1, 1)) return;
  return { kind, color: value.color, thickness: value.thickness, inset: value.inset, opacity: value.opacity };
}

export function frameSafeInset(frame: PageFrame) {
  const ornament = frame.kind === "geometric" || frame.kind === "ornament" ? 7 :
    frame.kind === "single" ? 0 : 2;
  return frame.inset + ornament + frame.thickness / 2 + 1;
}

export function pageFrameUrl(frame: PageFrame, width: number, height: number) {
  const { kind, color, thickness, inset: i, opacity } = frame;
  const rect = (offset: number) =>
    `<rect x="${offset}" y="${offset}" width="${width - 2 * offset}" height="${height - 2 * offset}"${kind === "ornament" ? ' rx="2"' : ""}/>`;
  const extra = kind === "double" || kind === "academic" ? rect(i + 2) : "";
  const corners = kind === "geometric" || kind === "ornament" ? [
    [i,i,1,1], [width-i,i,-1,1], [i,height-i,1,-1], [width-i,height-i,-1,-1]
  ].map(([x,y,sx,sy]) => `<path transform="translate(${x} ${y}) scale(${sx} ${sy})" d="${kind === "geometric" ? "M 0 7 L 7 0 M 0 4 L 4 0" : "M 0 7 Q 7 7 7 0"}"/>`).join("") : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}"><g fill="none" stroke="${color}" stroke-width="${thickness}" opacity="${opacity}">${rect(i)}${extra}${corners}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
