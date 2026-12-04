// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { printAdvisories } from "./printPreflight";

describe("print preflight advisories", () => {
  it("reports a blank page and a mismatched cover without treating a drawing as blank", () => {
    const target = document.createElement("div");
    target.innerHTML = '<div class="print-sheet"><div class="print-sheet-content"><p></p></div></div>' +
      '<div class="print-sheet"><div class="print-sheet-content"><svg></svg></div></div>';
    const findings = printAdvisories(target, 297, 210, true);
    expect(findings.map(({ page, severity }) => [page, severity])).toEqual([[1, "warning"], [undefined, "info"]]);
  });

  it("locates missing images and overflows on their own pages as blocking errors", () => {
    const target = document.createElement("div");
    target.innerHTML = '<div class="print-sheet"><div class="print-sheet-content"><img src="missing.png"></div></div>' +
      '<div class="print-sheet print-sheet-overflow"><div class="print-sheet-content"><p>كتلة طويلة</p></div></div>';
    expect(printAdvisories(target, 210, 297, false).map(({ page, severity }) => [page, severity]))
      .toEqual([[1, "error"], [2, "error"]]);
  });

  it("estimates image DPI from original pixels and physical page scale", () => {
    const target = document.createElement("div");
    target.innerHTML = '<div class="print-sheet"><div class="print-sheet-content"><img></div></div>';
    const sheet = target.querySelector(".print-sheet")!;
    const image = target.querySelector("img")!;
    Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: 60 } });
    image.dataset.originalWidth = "254";
    sheet.getBoundingClientRect = () => new DOMRect(0, 0, 800, 0);
    image.getBoundingClientRect = () => new DOMRect(0, 0, 400, 0);
    expect(printAdvisories(target, 254, 297, false)).toEqual([
      { page: 1, severity: "warning", message: expect.stringContaining("51 DPI") }
    ]);
  });
});
