import {describe,it,expect} from "vitest";
import {defaultFurniture,defaultFurnitureDesign,readPageFurniture,readFurnitureDesign,furnitureStyle,pageNumber} from "./pageFurniture";
describe("Header Footer Studio 2",()=>{
 it("preserves legacy furniture",()=>expect(readPageFurniture(defaultFurniture)).toEqual(defaultFurniture));
 it("round trips custom design",()=>{const value={...defaultFurniture,design:{...defaultFurnitureDesign},numberStyle:"academic" as const};expect(readPageFurniture(JSON.parse(JSON.stringify(value)))).toEqual(value);expect(furnitureStyle(value)["--hf-ink"]).toBe("#203E70");});
 it("rejects invalid styles",()=>{expect(readFurnitureDesign({...defaultFurnitureDesign,color:"red"})).toBeUndefined();expect(readFurnitureDesign({...defaultFurnitureDesign,size:99})).toBeUndefined();expect(readFurnitureDesign({...defaultFurnitureDesign,headerRule:0})).toBeUndefined();});
 it("does not modify numbering or legacy styles",()=>{expect(furnitureStyle(defaultFurniture)).toEqual({});expect(pageNumber(1,12,{...defaultFurniture,numberStyle:"academic",numberStart:24,design:defaultFurnitureDesign})).toBe("24");});
});
