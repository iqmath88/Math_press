import { expect, it } from "vitest";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { validateImportedContent } from "./importValidation";

it("versions explicit pagination policies while preserving ordinary examples", () => {
  const example = { type: "educationBlock", attrs: { boxPagination: "sections", boxContinuation: "none" }, content: [{ type: "paragraph" }] };
  const input = { ...createDocument("مثال"), schemaVersion: 13 as const, content: { type: "doc", content: [example] } };
  expect(parseDocument(input)).toBeNull();
  const portable = protectEducationalDocument(input);
  expect(portable.schemaVersion).toBe(14);
  expect(parseDocument(portable)?.content).toEqual(input.content);
  expect(validateImportedContent(input.content, true)?.content?.[0]).toMatchObject(example);
  expect(validateImportedContent({ type: "doc", content: [{ ...example, attrs: { boxPagination: "bad" } }] }, true)).toBeNull();
  expect(protectEducationalDocument(createDocument("قديم")).schemaVersion).toBe(3);
});
