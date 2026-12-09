import {describe,it,expect} from "vitest";
import {compositionPresets,createComposition} from "./compositionStudio";
import {validateImportedContent} from "./importValidation";
describe("Visual Composition Studio",()=>{
 it("preserves editable template content through schema validation",()=>{for(const p of compositionPresets)expect(validateImportedContent({type:"doc",content:[createComposition(p.id)]},true)).not.toBeNull();});
 it("creates a central idea and six independently editable branch cards",()=>{const n=createComposition("mind-map");const row=n.content![0];expect(row.attrs?.layout).toBe("mind-map");expect(row.content!.map(c=>c.content!.length)).toEqual([3,1,3]);expect(row.content![1].content![0].attrs?.compositionRole).toBe("map-center");});
 it("retains connector appearance when saving and reopening",()=>{const n=createComposition("mind-map");Object.assign(n.content![0].attrs!,{connectorColor:"#a58e54",connectorWidth:2,connectorStyle:"dashed"});const saved=validateImportedContent({type:"doc",content:[n]},true);expect(saved?.content?.[0].content?.[0].attrs).toMatchObject({connectorColor:"#a58e54",connectorWidth:2,connectorStyle:"dashed"});});
 it("keeps mathematics in an editable math node",()=>expect(createComposition("math-panel").content![0].content![1].content![0].content![0].type).toBe("mathBlock"));
 it("retains old education blocks and rejects nested page breaks",()=>{expect(validateImportedContent({type:"doc",content:[{type:"educationBlock",content:[{type:"paragraph"}]}]})).not.toBeNull();expect(validateImportedContent({type:"doc",content:[{type:"educationBlock",content:[{type:"pageBreak"}]}]})).toBeNull();});
});