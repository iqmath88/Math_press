// @vitest-environment jsdom
import {describe,it,expect} from "vitest";
import {readMediaPlacement,mediaPlacements,applyMediaPlacement} from "./floatingStudio";
import {validateImportedContent} from "./importValidation";
describe("Floating Objects Studio: flow-preserving placement",()=>{
 it("accepts only supported placements",()=>{expect(readMediaPlacement("behind")).toBeNull();expect(readMediaPlacement("center")).toBe("center");});
 it("persists placement on all three media node types",()=>{for(const [mediaPlacement] of mediaPlacements)for(const node of [{type:"image",attrs:{src:"https://example.com/image.png",mediaPlacement}},{type:"studioShape",attrs:{mediaPlacement}},{type:"graph",attrs:{mediaPlacement}}])expect(validateImportedContent({type:"doc",content:[node]},true)?.content?.[0].attrs?.mediaPlacement).toBe(mediaPlacement);});
 it("rejects unsupported placement in imports",()=>expect(validateImportedContent({type:"doc",content:[{type:"studioShape",attrs:{mediaPlacement:"behind"}}]},true)).toBeNull());
 it("clears a previously applied placement",()=>{const el=document.createElement("div");applyMediaPlacement(el,{mediaPlacement:"end"});expect(el.dataset.mediaPlacement).toBe("end");applyMediaPlacement(el,{});expect(el.dataset.mediaPlacement).toBeUndefined();});
});
