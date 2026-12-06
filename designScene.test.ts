import { expect, it } from "vitest";
import { arrangeDesignSelection, coverDesignScene, designArrangementCommands, moveDesignSelection, pageDesignScene } from "./designScene";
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

it("moves selected page frames as one bounded operation without shrinking their spacing", () => {
  const layout = { format: "mathpress-free-layout", version: 1, frames: [
    { id: "a", kind: "math", value: "x^2", x: 90, y: 15, width: 20, height: 20 },
    { id: "b", kind: "text", value: "نص", x: 150, y: 25, width: 30, height: 20 },
    { id: "c", kind: "shape", value: "", x: 50, y: 30, width: 30, height: 20 },
  ] } as const;
  const scene = pageDesignScene({ ...layout, frames: [...layout.frames] });
  expect([...moveDesignSelection(scene, ["a", "b"], 55, -20, { margin: 8, round: true })]).toEqual([
    ["a", { x: 112, y: 8 }], ["b", { x: 172, y: 18 }],
  ]);
  expect(scene.layers[0].geometry).toMatchObject({ x: 90, y: 15 });
});

it("snaps a cover selection as a unit and retains locked and hidden layers in place", () => {
  const scene = pageDesignScene({ format: "mathpress-free-layout", version: 1, frames: [
    { id: "anchor", kind: "text", value: "", x: 100, y: 100, width: 10, height: 10 },
    { id: "peer", kind: "shape", value: "", x: 120, y: 140, width: 10, height: 10 },
    { id: "locked", kind: "shape", value: "", x: 50, y: 30, width: 10, height: 10 },
    { id: "hidden", kind: "shape", value: "", x: 50, y: 30, width: 10, height: 10 },
  ] });
  scene.unit = "cover";
  scene.width = 700;
  scene.height = 990;
  scene.layers[2].locked = true;
  scene.layers[3].hidden = true;
  expect([...moveDesignSelection(scene, ["anchor", "peer", "locked", "hidden"], 243, 0,
    { snapId: "anchor", centerTolerance: 12 })]).toEqual([
    ["anchor", { x: 350, y: 100 }], ["peer", { x: 370, y: 140 }],
  ]);
});

it("aligns and distributes page-frame centers without changing frame sizes", () => {
  const scene = pageDesignScene({ format: "mathpress-free-layout", version: 1, frames: [
    { id: "one", kind: "math", value: "x", x: 20, y: 20, width: 20, height: 20 },
    { id: "two", kind: "text", value: "رياضيات", x: 60, y: 60, width: 40, height: 20 },
    { id: "three", kind: "text", value: "حل", x: 140, y: 100, width: 20, height: 20 },
  ] });
  const ids = ["one", "two", "three"];
  const options = { margin: 8, round: true };
  expect([...arrangeDesignSelection(scene, ids, designArrangementCommands[0], options)]).toEqual([
    ["one", { x: 20, y: 60 }], ["three", { x: 140, y: 60 }],
  ]);
  expect([...arrangeDesignSelection(scene, ids, designArrangementCommands[2], options)]).toEqual([
    ["two", { x: 70, y: 60 }],
  ]);
});

it("transforms a selected group about one center and rejects unsafe dimensions or locked members", async () => {
  const { transformDesignGroup } = await import("./designScene");
  const scene = pageDesignScene({ format: "mathpress-free-layout", version: 1, frames: [
    { id: "a", kind: "math", value: "x", x: 50, y: 90, width: 20, height: 20 },
    { id: "b", kind: "text", value: "رياضيات", x: 90, y: 90, width: 20, height: 20 },
  ] });
  const group = { id: "pair", members: ["a", "b"] };
  for (const [degrees, x, y, rotation] of [[45, 56, 76, 45], [90, 70, 70, 90], [180, 90, 90, -180]]) {
    expect(transformDesignGroup(scene, group, { kind: "rotate", degrees })?.get("a")).toMatchObject({ x, y, rotation });
  }
  expect(transformDesignGroup(scene, group, { kind: "scale", factor: 2 })?.get("a"))
    .toMatchObject({ x: 20, y: 80, width: 40, height: 40 });
  for (const factor of [-1, .1, 50]) expect(transformDesignGroup(scene, group, { kind: "scale", factor })).toBeNull();
  scene.layers[1].locked = true;
  expect(transformDesignGroup(scene, group, { kind: "rotate", degrees: 45 })).toBeNull();
});
