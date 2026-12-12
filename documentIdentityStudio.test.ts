import {describe,it,expect} from "vitest";
import {academicDocumentIdentity,identityVariables,readDocumentIdentity} from "./creativeDesign";
describe("Document Identity Studio",()=>{
 it("round trips the academic typography and semantic options",()=>expect(readDocumentIdentity(JSON.parse(JSON.stringify(academicDocumentIdentity)))).toEqual(academicDocumentIdentity));
 it("keeps old identities without new fields",()=>{const old={name:"Old",accent:"#123456",tint:"#abcdef",font:"Cairo"};expect(readDocumentIdentity(old)).toEqual(old);});
 it("rejects unsafe or invalid typography",()=>{for(const size of [0,100,NaN,"14pt"])expect(readDocumentIdentity({...academicDocumentIdentity,typography:{...academicDocumentIdentity.typography,size}})).toBeUndefined();});
 it("produces inherited CSS variables without modifying content",()=>{expect(identityVariables(academicDocumentIdentity)).toMatchObject({"--identity-size":"14pt","--creative-leading":"1.5","--identity-math-scale":"1.1em","--creative-spacing":"9px"});expect(identityVariables(undefined)).toEqual({});});
});
