// @vitest-environment jsdom
import { getSchema } from "@tiptap/core";
import { EditorState, NodeSelection, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { buildExtensions } from "./extensions";
import { blockTypes, educationBlock, illustratedExample, paragraph } from "./creativeDesign";
import { insertIllustration, moveIllustrationToColumn } from "./illustratedPlacement";

const schema = getSchema(buildExtensions());
const shape = () => schema.nodes.studioShape.create({kind:"triangle", trianglePreset:"right"});
const create = (content: object) => EditorState.create({doc: schema.nodeFromJSON({type:"doc",content:[content]})});

describe("illustrations in educational sections", () => {
  it.each(blockTypes)("keeps a figure inside %s and retains text on both sides", kind => {
    const state = create(educationBlock(kind,[paragraph("abcxyz")]));
    const tr = insertIllustration(state, TextSelection.create(state.doc, 5), shape());
    expect(tr?.doc.firstChild?.content.content.map(node => [node.type.name,node.textContent]))
      .toEqual([["paragraph","abc"],["studioShape",""],["paragraph","xyz"]]);
  });

  it.each(["A","B","C","D"] as const)("validates the %s template", variant => {
    create(illustratedExample(variant)).doc.check();
  });

  it("moves the triangle between columns while retaining a valid empty column", () => {
    const state = create(illustratedExample("A",true));
    let pos = -1;
    state.doc.descendants((node, at) => { if (node.type.name === "studioShape") pos = at; });
    const selected = state.apply(state.tr.setSelection(NodeSelection.create(state.doc,pos)));
    const tr = moveIllustrationToColumn(selected, -1);
    expect(tr).not.toBeNull();
    tr!.doc.check();
    const row = tr!.doc.firstChild!.firstChild!;
    expect(row.child(0).firstChild?.type.name).toBe("studioShape");
    expect(row.child(1).firstChild?.type.name).toBe("paragraph");
  });
});

it("protects the illustrated example and keeps a plain legacy document at version 3", async () => {
  const { createDocument, parseDocument, protectEducationalDocument } = await import("./document");
  const original = createDocument();
  const content = {type:"doc",content:[illustratedExample("A",true)]};
  const updated = protectEducationalDocument({...original,content});
  expect(updated.schemaVersion).toBe(7);
  expect(parseDocument(updated)?.content).toEqual(content);
  expect(protectEducationalDocument(original).schemaVersion).not.toBe(7);
});

it("renders a right triangle with the reference leg ratio", async () => {
  const {triangleGeometry} = await import("./triangleStudio");
  const {lengths:[height, hypotenuse, base]} = triangleGeometry("right",8/6);
  expect(height/base).toBeCloseTo(8/6);
  expect(hypotenuse/base).toBeCloseTo(10/6);
});

it("rejects malformed drawing points during import", async () => {
  const { validateImportedContent } = await import("./importValidation");
  const ink = (x:number) => ({type:"doc",content:[{type:"inkDrawing",attrs:{
    strokes:[{ink:"#193c6b",width:4,opacity:.7,points:[[x,25,.3],[12,42,.8]]}], caption:"رسم",widthMm:60
  }}]});
  expect(validateImportedContent(ink(10),true)).not.toBeNull();
  expect(validateImportedContent(ink(-10),true)).toBeNull();
});
