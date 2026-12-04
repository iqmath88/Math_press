import { MAX_MATHDOC_VERSION } from "./mathDocVersion";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { validateImportedContent } from "./importValidation";
import {describe,it,expect} from "vitest";
import {boxPalettes,premiumBox,boxKinds} from "./boxStudio";
import {blockTypes,blockFrames} from "./creativeDesign";
describe("Box Studio 2.0",()=>{
 it("covers every existing educational kind",()=>{expect(Object.keys(boxKinds).sort()).toEqual(blockTypes.map(([kind])=>kind).sort());for(const [kind] of blockTypes)for(const palette of boxPalettes){const p=premiumBox(kind,palette.id);expect(p.appearance).toBe("premium");expect(blockFrames).toContain(p.frame);expect(p.accent).toMatch(/^#[0-9a-f]{6}$/i);expect(p.background).toMatch(/^#[0-9a-f]{6}$/i);}});
 it("keeps economy surfaces white",()=>{for(const [kind] of blockTypes)expect(premiumBox(kind,"economy").background).toBe("#FFFFFF");});
 it("uses gradients only outside economy",()=>{expect(premiumBox("example","royal").headingFinish).toBe("gradient");expect(premiumBox("example","economy").headingFinish).toBeNull();});
 it("honors explicit frame choices",()=>expect(premiumBox("example","royal","header").frame).toBe("header"));
 it("falls back to a valid palette",()=>expect(premiumBox("definition","unknown")).toEqual(premiumBox("definition","royal")));
});
it("preserves box width behind a version boundary while keeping older documents readable", () => {
  const base = createDocument("box");
  const box = { type: "educationBlock", attrs: { widthPct: 86, padding: 31 }, content: [{ type: "paragraph" }] };
  const content = { type: "doc", content: [box] };
  const saved = protectEducationalDocument({ ...base, content, schemaVersion: 8 });
  expect(saved.schemaVersion).toBe(9);
  expect(parseDocument(saved)?.content).toEqual(content);
  expect(parseDocument({ ...saved, schemaVersion: MAX_MATHDOC_VERSION + 1 })).toBeNull();
  expect(parseDocument(base)?.content).toEqual(base.content);
  expect(validateImportedContent(content, true)).not.toBeNull();
  for (const value of [0, 101, 61.5, "86"]) {
    expect(validateImportedContent({ ...content, content: [{ ...box, attrs: { widthPct: value } }] }, true)).toBeNull();
  }
});

it("upgrades only documents using new box geometry and rejects invalid measurements", () => {
  const base = createDocument("geometry");
  const box = { type: "educationBlock", attrs: { minHeightMm: 32, titleSize: 18, numberSize: 14, stripeWidth: 6 },
    content: [{ type: "paragraph" }] };
  const content = { type: "doc", content: [box] };
  const saved = protectEducationalDocument({ ...base, content, schemaVersion: 9 });
  expect(saved.schemaVersion).toBe(10);
  expect(parseDocument(saved)?.content).toEqual(content);
  expect(validateImportedContent(content, true)).not.toBeNull();
  expect(validateImportedContent({ ...content, content: [{ ...box, attrs: { ...box.attrs, minHeightMm: 61 } }] }, true)).toBeNull();
});
