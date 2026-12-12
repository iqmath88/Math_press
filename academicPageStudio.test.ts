import {describe,it,expect} from "vitest";
import {academicPagePresets,createAcademicPage} from "./academicPageStudio";
import {validateImportedContent} from "./importValidation";
describe("Academic Page Studio",()=>{
 it("provides seven distinct editable page presets",()=>{expect(academicPagePresets).toHaveLength(7);for(const p of academicPagePresets){const nodes=createAcademicPage(p.id);expect(nodes.length).toBeGreaterThan(1);expect(validateImportedContent({type:"doc",content:nodes},true)).not.toBeNull();}});
 it("uses native mathematical and column nodes",()=>{expect(createAcademicPage("rules")[1].content?.[0].type).toBe("mathBlock");expect(createAcademicPage("worked")[1].content?.[2].type).toBe("columns");});
 it("leaves ministerial provenance blank rather than inventing years",()=>{expect(createAcademicPage("ministerial")[1].attrs?.sourceTag).toBe("السنة والدور: ______");});
 it("returns independent templates and rejects unknown IDs",()=>{const a=createAcademicPage("opening");a[0].attrs!.title="changed";expect(createAcademicPage("opening")[0].attrs?.title).toBe("افتتاح الفصل");expect(createAcademicPage("unknown")).toEqual([]);});
 it("supports economical printing",()=>{expect(createAcademicPage("review","economy")[1].attrs?.background).toBe("#FFFFFF");});
});