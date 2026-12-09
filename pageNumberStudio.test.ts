import {describe,it,expect} from "vitest";
import {defaultFurniture,numberStyles,pageNumber,readPageFurniture} from "./pageFurniture";
describe("Page number studio",()=>{
 it("preserves legacy numbering",()=>expect(pageNumber(2,8)).toBe("صفحة 2 من 8"));
 it("persists every style and honors starting number",()=>{for(const [numberStyle] of numberStyles){const f={...defaultFurniture,numberStyle,numberStart:11};expect(readPageFurniture(JSON.parse(JSON.stringify(f)))).toEqual(f);expect(pageNumber(2,8,f)).toContain("12");}});
 it("uses Arabic digits if requested",()=>expect(pageNumber(2,8,{...defaultFurniture,numberStyle:"circle",arabicDigits:true})).toBe("٢"));
 it("rejects unknown styles",()=>expect(readPageFurniture({...defaultFurniture,numberStyle:"invalid"})).toBeUndefined());
});
