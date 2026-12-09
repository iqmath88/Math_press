import {describe,it,expect} from "vitest";
import {chapterPresets,createChapterDesign} from "./chapterStudio";
import {validateImportedContent} from "./importValidation";
describe("Chapter Design Studio",()=>{
 it("preserves all editable designs through MathDoc schema",()=>{for(const p of chapterPresets){const node=createChapterDesign(p.id);expect(validateImportedContent({type:"doc",content:[node]},true)).not.toBeNull();}});
 it("uses editable heading and paragraph nodes rather than images",()=>{const n=createChapterDesign("ivory");expect(n.content?.map(c=>c.type)).toEqual(["heading","paragraph","paragraph"]);expect(n.attrs?.frame).toBe("double");});
 it("uses separate chapter, lesson and topic kinds",()=>{expect(createChapterDesign("royal").attrs?.kind).toBe("chapter");expect(createChapterDesign("lesson").attrs?.kind).toBe("lesson");expect(createChapterDesign("divider").attrs?.kind).toBe("subtitle");});
 it("uses an unfilled economic surface",()=>expect(createChapterDesign("economy").attrs?.background).toBe("#FFFFFF"));
});
