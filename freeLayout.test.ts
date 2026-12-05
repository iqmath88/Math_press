import { expect, it } from "vitest";
import { placeFrame, readFreeLayout, type Frame } from "./freeLayout";

const item: Frame = { id: "math-a", kind: "math", value: "\\frac{1}{2}", x: 20, y: 20, width: 60, height: 30 };
const design = { format: "mathpress-free-layout", version: 1, frames: [item] };

it("round-trips editable LaTeX and integer physical bounds", () => {
  expect(readFreeLayout(JSON.parse(JSON.stringify(design)))).toEqual(design);
  expect(placeFrame(item, -10, 300)).toMatchObject({ x: 8, y: 259 });
});

it("rejects incompatible versions, duplicate IDs and outside-page frames", () => {
  expect(readFreeLayout({ ...design, version: 2 })).toBeNull();
  expect(readFreeLayout({ ...design, frames: [item, item] })).toBeNull();
  expect(readFreeLayout({ ...design, frames: [{ ...item, x: 160 }] })).toBeNull();
});

it("protects ordered fixed pages with MathDoc 12 while leaving old flowing content intact", async () => {
  const { createDocument, parseDocument, protectEducationalDocument } = await import("./document");
  const { validateImportedContent } = await import("./importValidation");
  const flow = { type: "paragraph" };
  const fixed = { type: "fixedPage", attrs: { id: "opener", design } };
  const source = { ...createDocument("mixed"), schemaVersion: 11 as const,
    content: { type: "doc", content: [flow, fixed, flow] } };
  expect(parseDocument(source)).toBeNull();
  const saved = protectEducationalDocument(source);
  expect(saved.schemaVersion).toBe(12);
  expect(parseDocument(saved)?.content).toEqual(source.content);
  expect(validateImportedContent(source.content, true)?.content?.[1]).toMatchObject(fixed);
  expect(validateImportedContent({ type: "doc", content: [fixed, fixed] }, true)).toBeNull();
  expect(protectEducationalDocument({ ...source, content: { type: "doc", content: [flow] } }).schemaVersion).toBe(11);
});

it("requires MathDoc 13 for explicit page roles and names", async () => {
  const { createDocument, parseDocument, protectEducationalDocument } = await import("./document");
  const { validateImportedContent } = await import("./importValidation");
  const node = { type: "fixedPage", attrs: { id: "back", design, role: "back", title: "الغلاف الخلفي" } };
  const source = { ...createDocument("book"), schemaVersion: 12 as const, content: { type: "doc", content: [node] } };
  expect(parseDocument(source)).toBeNull();
  const protectedDoc = protectEducationalDocument(source);
  expect(protectedDoc.schemaVersion).toBe(13);
  expect(validateImportedContent(protectedDoc.content, true)?.content?.[0]).toMatchObject(node);
  expect(validateImportedContent({ type: "doc", content: [{ ...node, attrs: { ...node.attrs, role: "unsupported" } }] }, true)).toBeNull();
});
