import { describe, expect, it } from "vitest";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { creativeTemplates, educationBlock, makeTemplate, solvedExample } from "./creativeDesign";
import { validateImportedContent } from "./importValidation";

describe("Creative Studio documents", () => {
  it.each(creativeTemplates)("accepts the editable $id template as protected MathDoc", ({id}) => {
    const document = makeTemplate(createDocument(),id);
    expect(parseDocument(document)).toEqual(document);
    expect(validateImportedContent(document.content,true)).not.toBeNull();
  });

  it("protects a new block or design without upgrading ordinary documents", () => {
    const base = createDocument();
    expect(protectEducationalDocument(base).schemaVersion).toBe(3);
    expect(protectEducationalDocument({...base,creativeDesign:"academic"}).schemaVersion).toBe(4);
    const content = {type:"doc",content:[educationBlock("definition")]};
    expect(protectEducationalDocument({...base,content}).schemaVersion).toBe(4);
  });

  it("protects editable publishing attributes while preserving partial examples", () => {
    const content = {type:"doc",content:[solvedExample(3)]};
    const document = protectEducationalDocument({...createDocument(),content});
    expect(document.schemaVersion).toBe(5);
    expect(parseDocument(document)?.content).toEqual(content);
    expect(validateImportedContent(content,true)?.content?.[0].attrs?.exampleNumber).toBe("3");
  });
});

describe("Academic Hamdani book template",()=>{
 it("creates a complete protected A4 publication",()=>{
  const doc=makeTemplate(createDocument(),"academic-hamdani");
  expect(doc.schemaVersion).toBe(6);
  expect(doc.page).toEqual({size:"A4",orientation:"portrait",marginsMm:{top:15,bottom:15,right:12,left:12}});
  expect(doc.pageFurniture?.headerEnd).toBe("السادس العلمي");
  expect(doc.pageFurniture?.numberStyle).toBe("academic");
  expect(doc.publishingIdentity?.typography?.size).toBe(14);
  expect(parseDocument(doc)).toEqual(doc);
 });
 it("contains editable equations and shapes, with the idea following the result",()=>{
  const doc=makeTemplate(createDocument(),"academic-hamdani");
  const root=doc.content.content![1];
  expect(root.content!.map(n=>n.attrs?.exampleRole??n.type)).toEqual(["question","columns","result","idea"]);
  expect(root.content![1].attrs?.layout).toBe("wide-left");
  const raw=JSON.stringify(root);
  expect(raw).toContain("studioShape");
  expect(raw).toContain("mathBlock");
  expect(raw).toContain("-0.8");
 });
 it("does not mutate another document's page settings",()=>{
  const base=createDocument();const before=structuredClone(base);
  makeTemplate(base,"academic-hamdani");expect(base).toEqual(before);
 });
});
