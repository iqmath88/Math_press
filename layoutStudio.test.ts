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
