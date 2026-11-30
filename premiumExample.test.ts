import {describe,it,expect} from "vitest";
import {premiumSolvedExample,premiumExampleSection,solvedExample} from "./creativeDesign";
describe("premium solved example",()=>{
 it("inserts compact editable sections",()=>{const e=premiumSolvedExample(3);expect(e.attrs).toMatchObject({exampleNumber:"3",appearance:"premium",exampleRole:"root"});expect(e.content!.map(n=>n.attrs?.exampleRole)).toEqual(["question","solution","result"]);expect(e.content![1].content![0].attrs?.exampleRole).toBe("step");});
 it("supports detailed layout and palette",()=>{const e=premiumSolvedExample(1,"emerald",true);expect(e.content!.map(n=>n.attrs?.exampleRole)).toEqual(["question","given","required","solution","result"]);expect(e.content![3].content![0].attrs?.examplePalette).toBe("emerald");});
 it("keeps legacy examples unchanged",()=>expect(solvedExample(2).attrs?.appearance).toBeUndefined());
 it("adds editable steps without fixed numbering",()=>{const s=premiumExampleSection("step");expect(s.attrs?.exampleNumber).toBeUndefined();expect(s.content![0].type).toBe("paragraph");});
});