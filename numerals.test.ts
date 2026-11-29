import { describe, expect, it } from "vitest";
import { normalizeNewContent, westernDigits } from "./numerals";

describe("Western numerals", () => {
  it("maps both Arabic digit ranges without changing mathematical punctuation", () => {
    expect(westernDigits("٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹ (−۱, ٢) [۰, ۴] ٢٥ cm² ۲۰۲۶–٢٠٢٧"))
      .toBe("0123456789 0123456789 (−1, 2) [0, 4] 25 cm² 2026–2027");
  });

  it("normalizes authoring fields without modifying IDs, asset references or the source", () => {
    const source = {
      type: "doc", content: [
        { type: "image", attrs: { src: "https://sample.invalid/image-١.png", caption: "صورة ١" } },
        { type: "graph", attrs: { spec: { caption: "محاور ۲", items: [{ id: "curve-١", expr: "x+٢" }] } } },
      ],
    };
    const result = normalizeNewContent(source);
    expect(result.content?.[0].attrs).toEqual({ src: "https://sample.invalid/image-١.png", caption: "صورة 1" });
    expect(result.content?.[1].attrs?.spec).toEqual({ caption: "محاور 2", items: [{ id: "curve-١", expr: "x+2" }] });
    expect(source.content[1].attrs.spec?.items[0].expr).toBe("x+٢");
  });
});
