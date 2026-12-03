import { expect, it } from "vitest";
import { manipulateFrameBox, readFramePlacement } from "./frameGeometry";
import { defaultAcademicFrame } from "./academicFrame";
import { defaultFurniture, readPageFurniture } from "./pageFurniture";

it("constrains movement and preserves opposite resize edges", () => {
  const box = { x:.2,y:.2,w:.3,h:.4 };
  expect(manipulateFrameBox(box,2,2,"move",undefined)).toEqual({x:.7,y:.6,w:.3,h:.4});
  expect(manipulateFrameBox(box,-.1,0,"w",undefined)).toEqual({x:expect.closeTo(.1),y:.2,w:expect.closeTo(.4),h:.4});
  expect(readFramePlacement({lead:{...box,x:.8}})).toBeUndefined();
  expect(readFramePlacement({unknown:box})).toBeUndefined();
});
it("requires an explicit preset for portable visual coordinates", () => {
  const academic = defaultAcademicFrame();
  academic.header.placement = {lead:{x:.15,y:.25,w:.35,h:.45}};
  expect(readPageFurniture({...defaultFurniture,preset:"academic-frame",academic})).toBeUndefined();
  expect(readPageFurniture({...defaultFurniture,preset:"academic-frame-visual",academic})?.academic).toEqual(academic);
});
