import { expect, it } from "vitest";
import { placeFrame, readFreeLayout, type Frame } from "./freeLayout";

const item: Frame = { id: "math-a", kind: "math", value: "\\frac{1}{2}", x: 20, y: 20, width: 60, height: 30 };
const design = { format: "mathpress-free-layout", version: 1, frames: [item] };

it("round-trips editable LaTeX and integer physical bounds", () => {
  expect(readFreeLayout(JSON.parse(JSON.stringify(design)))).toEqual(design);
  expect(placeFrame(item, -10, 300)).toMatchObject({ x: 8, y: 259 });
});

it("rejects incompatible versions, duplicate IDs and outside-page frames", () => {
  expect(readFreeLayout({ ...design, version: 2 })).toBeNull();
  expect(readFreeLayout({ ...design, frames: [item, item] })).toBeNull();
  expect(readFreeLayout({ ...design, frames: [{ ...item, x: 160 }] })).toBeNull();
});
