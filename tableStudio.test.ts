import {describe,it,expect} from "vitest";
import {createStudioTable,tableTemplates,tableThemes,tableThemeVariables} from "./tableStudio";
import {validateImportedContent} from "./importValidation";
describe("Table Design Studio",()=>{
 it("roundtrips all templates and themes through the MathDoc schema",()=>{for(const template of tableTemplates)for(const theme of tableThemes)expect(validateImportedContent({type:"doc",content:[createStudioTable(template.id,theme.id)]},true)).not.toBeNull();});
 it("creates exact editable trigonometric values",()=>{const n=createStudioTable("trig");expect(n.content).toHaveLength(4);expect(n.content!.every(r=>r.content!.length===6)).toBe(true);expect(n.content![1].content![2].content![0].content![0]).toMatchObject({type:"mathInline",attrs:{latex:"\\frac12"}});});
 it("keeps header cell formatting and table style attributes",()=>{const n=createStudioTable("blank");Object.assign(n.attrs!,{studioBorder:"horizontal",studioStripe:false});Object.assign(n.content![0].content![0].attrs!,{ink:"#FFFFFF",fill:"#17477D",borderWeight:2});expect(validateImportedContent({type:"doc",content:[n]},true)).not.toBeNull();});
 it("never injects arbitrary CSS from unknown theme IDs",()=>{expect(tableThemeVariables("x; background:red")).toEqual({});expect(tableThemeVariables("economy")["data-studio-table"]).toBe("economy");});
});