import { expect, it } from "vitest";
import { readCoverDesign } from "./coverDesign";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { MAX_MATHDOC_VERSION } from "./mathDocVersion";

const png = "data:image/png;base64,AAAA";
const design = {
  dpi: 600,
  draft: {
    template: "royal", title: "القطوع المخروطية", subtitle: "", grade: "", teacher: "", year: "", school: "", phone: "",
    bg: "#ffffff", accent: "#dddddd", ink: "#123456", logo: "", logoSize: 12, logoX: 50, logoY: 8, motif: true, font: "Amiri",
    custom: [{ id: "custom-photo", kind: "image", src: png, width: 20, height: 18, opacity: 1 }],
    order: ["custom-photo", "title"], layers: { title: { rotation: 14, font: "Noto Naskh Arabic" } }
  }
};

it("keeps the original cover, printable PNG and editable layers in MathDoc 11", () => {
  const coverDesign = readCoverDesign(design);
  expect(coverDesign).toEqual(design);
  const legacy = { ...createDocument(), schemaVersion: 6 as const, coverImage: png };
  expect(parseDocument(legacy)).toMatchObject({ schemaVersion: 6, coverImage: png });
  if (!coverDesign) throw new Error("Expected a valid cover design");
  const document = protectEducationalDocument({ ...legacy, coverDesign });
  expect(document.schemaVersion).toBe(11);
  expect(parseDocument(document)).toMatchObject({ coverImage: png, coverDesign });
  expect(parseDocument({ ...document, schemaVersion: 10 })).toBeNull();
  expect(parseDocument({ ...document, schemaVersion: MAX_MATHDOC_VERSION + 1 })).toBeNull();
});

it("rejects externally loaded images and unsupported editable cover resources", () => {
  expect(readCoverDesign({ ...design, draft: { ...design.draft, logo: "https://example.com/logo.png" } })).toBeNull();
  expect(readCoverDesign({ ...design, draft: { ...design.draft, logo: "data:image/svg+xml;base64,AAAA" } })).toBeNull();
  expect(readCoverDesign({ ...design, draft: { ...design.draft, layers: { title: { color: "url(https://example.com)" } } } })).toBeNull();
});
