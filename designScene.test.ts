import { expect, it } from "vitest";
import { coverDesignScene, pageDesignScene } from "./designScene";
import type { CoverDraft } from "./coverDesign";

it("projects legacy cover layers in order without rewriting their assets or hidden state", () => {
  const source: CoverDraft = {
    template: "academic", title: "الرياضيات", subtitle: "", grade: "", teacher: "",
    year: "", school: "", phone: "", bg: "#ffffff", accent: "#123456", ink: "#111111",
    logo: "", logoSize: 12, logoX: 50, logoY: 20, motif: true, font: "Amiri", geometry: "cone",
    custom: [{ id: "custom-photo", kind: "image", src: "data:image/png;base64,AAAA",
      processedSrc: "data:image/png;base64,AAAB", width: 40, height: 20, opacity: .8, locked: true }]
  };
  const original = structuredClone(source);
  const scene = coverDesignScene(source, ["motif", "custom-photo", "title"], () => ({
    x: 70, y: 100, rotation: 9, size: 50, hidden: true, font: "Amiri", color: "#123456"
  }));
  expect(scene.layers.map(layer => layer.id)).toEqual(["motif", "custom-photo", "title"]);
  expect(scene.layers[1]).toMatchObject({ kind: "image", source: source.custom?.[0].src,
    processed: source.custom?.[0].processedSrc, opacity: .8, hidden: true, locked: true,
    geometry: { width: 20, height: 10, rotation: 9 } });
  expect(source).toEqual(original);
});

it("keeps stable frame identity and LaTeX source in the page scene", () => {
  expect(pageDesignScene({ format: "mathpress-free-layout", version: 1, frames: [
    { id: "math-1", kind: "math", value: "x^2", x: 8, y: 10, width: 50, height: 30 }
  ] })).toMatchObject({ unit: "mm", layers: [{ id: "math-1", kind: "equation", latex: "x^2",
    geometry: { x: 8, width: 50, height: 30 } }] });
});
