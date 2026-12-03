import {describe,it,expect} from "vitest";
import {createLayout,layoutPresets,layoutWeights,layoutGap,flattenLayout} from "./layoutStudio";
import {validateImportedContent} from "./importValidation";
describe("Layout Studio",()=>{
 it("creates valid editable layouts for every preset",()=>{for(const p of layoutPresets){const layout=createLayout(p.id);expect(layout.content).toHaveLength(p.weights.length);expect(layoutWeights(p.id,p.weights.length)).toEqual(p.weights);expect(validateImportedContent({type:"doc",content:[layout]},true)).not.toBeNull();}});
 it("preserves old two-column documents",()=>{expect(validateImportedContent({type:"doc",content:[{type:"columns",content:[{type:"column",content:[{type:"paragraph"}]},{type:"column",content:[{type:"paragraph"}]}]}]},true)).not.toBeNull();});
 it("bounds gaps and uses safe preset fallbacks",()=>{expect(layoutGap(100)).toBe(24);expect(layoutGap(-3)).toBe(0);expect(layoutWeights("unknown",3)).toEqual([1,1,1]);});
 it("flattens content in logical RTL order",()=>{const n=createLayout("three");n.content!.forEach((c,i)=>c.content=[{type:"paragraph",content:[{type:"text",text:String(i+1)}]}]);expect(flattenLayout(n).map(p=>p.content![0].text)).toEqual(["1","2","3"]);});
});
it("chooses existing printable column presets across the draggable range", async () => {
 const {closestTwoColumnPreset}=await import("./layoutStudio");
 expect([.25,.4,.5,.6,.75].map(closestTwoColumnPreset)).toEqual(["two-thirds-left","wide-left","equal","wide-right","two-thirds-right"]);
});

it("resizes RTL neighbors continuously while preserving the other track and minimum widths", async () => {
 const {readColumnWidths,shiftColumnWidths}=await import("./layoutStudio");
 expect(shiftColumnWidths([5000,5000],0,1300)).toEqual([6300,3700]);
 expect(shiftColumnWidths([3000,3500,3500],1,3000)).toEqual([3000,6000,1000]);
 expect(readColumnWidths([3000,6000,1000],3)).toEqual([3000,6000,1000]);
 expect(readColumnWidths([6300,3700],3)).toBeUndefined();
});

it("protects custom widths as MathDoc 8 while keeping older layouts readable", async () => {
 const {createDocument,parseDocument,protectEducationalDocument}=await import("./document");
 const layout=createLayout();
 const old={...createDocument("columns"),content:{type:"doc",content:[layout]}};
 expect(parseDocument(old)?.schemaVersion).toBe(3);
 layout.attrs={...layout.attrs,widths:[6300,3700]};
 const upgraded=protectEducationalDocument(old);
 expect(upgraded.schemaVersion).toBe(8);
 expect(parseDocument(upgraded)?.content.content?.[0].attrs?.widths).toEqual([6300,3700]);
});
