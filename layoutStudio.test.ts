import {describe,it,expect} from "vitest";
import {createLayout,layoutPresets,layoutWeights,layoutGap,flattenLayout,normalizeLayoutWidths,defaultLayoutWidths,resizeLayoutBoundary} from "./layoutStudio";
import {validateImportedContent} from "./importValidation";
describe("Layout Studio",()=>{
 it("creates valid editable layouts for every preset",()=>{for(const p of layoutPresets){const layout=createLayout(p.id);expect(layout.content).toHaveLength(p.weights.length);expect(layoutWeights(p.id,p.weights.length)).toEqual(p.weights);expect(validateImportedContent({type:"doc",content:[layout]},true)).not.toBeNull();}});
 it("preserves old two-column documents",()=>{expect(validateImportedContent({type:"doc",content:[{type:"columns",content:[{type:"column",content:[{type:"paragraph"}]},{type:"column",content:[{type:"paragraph"}]}]}]},true)).not.toBeNull();});
 it("bounds gaps and uses safe preset fallbacks",()=>{expect(layoutGap(100)).toBe(24);expect(layoutGap(-3)).toBe(0);expect(layoutWeights("unknown",3)).toEqual([1,1,1]);});
 it("normalizes only safe percentages summing to 100",()=>{expect(normalizeLayoutWidths([35,30,35],3)).toEqual([35,30,35]);for(const v of [[10,90],[50,51],[NaN,50],["50",50],[25,25,50]])expect(normalizeLayoutWidths(v,2)).toBeNull();});
 it("keeps adjacent widths bounded and the total unchanged",()=>{expect(resizeLayoutBoundary([40,30,30],0,100)).toEqual([55,15,30]);expect(resizeLayoutBoundary([40,30,30],1,-100)).toEqual([40,15,45]);expect(defaultLayoutWidths("three",3)).toEqual([33,33,34]);});
 it("roundtrips widths, alignment and equal-height settings",()=>{const n=createLayout("three");Object.assign(n.attrs!,{widths:[35,30,35],align:"stretch",equalHeight:true});expect(validateImportedContent({type:"doc",content:[n]},true)?.content?.[0].attrs).toMatchObject({widths:[35,30,35],align:"stretch",equalHeight:true});});
 it("flattens content in logical RTL order",()=>{const n=createLayout("three");n.content!.forEach((c,i)=>c.content=[{type:"paragraph",content:[{type:"text",text:String(i+1)}]}]);expect(flattenLayout(n).map(p=>p.content![0].text)).toEqual(["1","2","3"]);});
});