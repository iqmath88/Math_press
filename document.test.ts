import {MAX_MATHDOC_VERSION} from "./mathDocVersion";
import { describe, expect, it } from "vitest";
import { createDocument, protectEducationalDocument, parseDocument } from "./document";

describe("MathPress document model", () => {
  it("creates a valid v3 A4 document with a block equation", () => {
    const doc = createDocument("اختبار");
    expect(doc.schemaVersion).toBe(3);
    expect(doc.page.orientation).toBe("portrait");
    expect(doc.showPageNumbers).toBe(true);
    expect(doc.page.size).toBe("A4");
    expect(parseDocument(JSON.parse(JSON.stringify(doc)))).not.toBeNull();
    expect(doc.content.content?.some(n => n.type === "mathBlock")).toBe(true);
  });

  it("rejects unknown formats and broken content", () => {
    expect(parseDocument({ format: "other", schemaVersion: 2 })).toBeNull();
    expect(parseDocument({ format: "mathpress", schemaVersion: 2, id: "a", title: "t", content: [] })).toBeNull();
    expect(parseDocument(null)).toBeNull();
    expect(parseDocument({ format: "mathpress", schemaVersion: MAX_MATHDOC_VERSION + 1, id: "a", title: "t", content: {} })).toBeNull();
  });

  it("migrates v1 documents to the current format without losing text or LaTeX", () => {
    const v1 = {
      format: "mathpress", schemaVersion: 1, id: "old-1", title: "درس قديم", language: "ar", direction: "rtl",
      page: { size: "A4", orientation: "portrait", marginsMm: { top: 20, right: 18, bottom: 20, left: 18 } },
      content: [
        { id: "a", type: "paragraph", text: "سطر أول\nسطر ثان" },
        { id: "b", type: "math", latex: "\\frac{a}{b}", display: true }
      ],
      updatedAt: "2026-01-01T00:00:00.000Z"
    };
    const out = parseDocument(v1)!;
    expect(out.schemaVersion).toBe(3);
    expect(out.id).toBe("old-1");
    const types = out.content.content!.map(n => n.type);
    expect(types).toEqual(["heading", "paragraph", "paragraph", "mathBlock"]);
    expect(out.content.content![3].attrs?.latex).toBe("\\frac{a}{b}");
    expect(out.content.content![2].content![0].text).toBe("سطر ثان");
  });

  it("upgrades v2 documents by adding the new page settings", () => {
    const v2 = {
      format: "mathpress", schemaVersion: 2, id: "x", title: "قديم", language: "ar", direction: "rtl",
      page: { size: "A4", orientation: "portrait", marginsMm: { top: 25, right: 15, bottom: 25, left: 15 } },
      footerText: "تذييل", content: { type: "doc", content: [{ type: "paragraph" }] }, updatedAt: "2026-01-01T00:00:00.000Z"
    };
    const out = parseDocument(v2)!;
    expect(out.schemaVersion).toBe(3);
    expect(out.footerText).toBe("تذييل");
    expect(out.headerText).toBe("");
    expect(out.showPageNumbers).toBe(true);
    expect(out.page.marginsMm.top).toBe(25);
  });

  it("keeps landscape orientation and ignores unknown values", () => {
    const doc = createDocument();
    expect(parseDocument({ ...doc, page: { ...doc.page, orientation: "landscape" } })!.page.orientation).toBe("landscape");
    expect(parseDocument({ ...doc, page: { ...doc.page, orientation: "diagonal" } })!.page.orientation).toBe("portrait");
  });

  it("falls back to default margins when they are invalid", () => {
    const doc = createDocument();
    const broken = { ...doc, page: { ...doc.page, marginsMm: { top: -5, right: 1, bottom: 1, left: 1 } } };
    expect(parseDocument(broken)!.page.marginsMm.top).toBe(20);
  });
});

describe("page background", () => {
  it("round-trips a valid image and drops anything else", () => {
    const d = createDocument("x");
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(parseDocument(JSON.parse(JSON.stringify({ ...d, background: png })))?.background).toBe(png);
    expect(parseDocument(JSON.parse(JSON.stringify({ ...d, background: "javascript:alert(1)" })))?.background).toBeNull();
    expect(parseDocument(JSON.parse(JSON.stringify(d)))?.background).toBeNull();
  });
});

it("uses version 4 for educational metadata and retains older compatible documents", () => {
  const plain = createDocument();
  expect(protectEducationalDocument(plain)).toBe(plain);
  const fixture = {
    ...plain,
    content: { type: "doc", content: [{ type: "orderedList", attrs: { educationalList: "exam" },
      content: [{ type: "listItem", attrs: { points: "10" }, content: [{ type: "paragraph" }] }]
    }] }
  };
  const saved = protectEducationalDocument(fixture);
  expect(saved.schemaVersion).toBe(4);
  expect(fixture.schemaVersion).toBe(3);
  expect(parseDocument(saved)?.content).toEqual(fixture.content);
});
