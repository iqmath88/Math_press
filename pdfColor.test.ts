import { describe, expect, it } from "vitest";
import { rasterColor } from "./pdfColor";

describe("raster print color compatibility", () => {
  it("preserves computed sRGB transparency in gradients", () => {
    expect(rasterColor("linear-gradient(90deg, color(srgb 1 0.5 0 / 25%), color(srgb 0 0 1))"))
      .toBe("linear-gradient(90deg, rgba(255,128,0,0.25), rgba(0,0,255,1))");
  });
  it("leaves already compatible colors untouched", () => {
    expect(rasterColor("rgba(24, 64, 91, 0.5)")).toBe("rgba(24, 64, 91, 0.5)");
  });
});
