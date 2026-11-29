import { describe, expect, it } from "vitest";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { defaultPageFrame, frameSafeInset, pageFrameUrl, readPageFrame } from "./pageFrame";
import { publishingSettings, readPublishingProfile } from "./publishingProfiles";
import { clearBackground } from "./watermarkCleanup";

describe("publishing design", () => {
  it("round-trips physical frame settings and rejects malformed imports", () => {
    const pageFrame = { ...defaultPageFrame, kind: "geometric" as const };
    const doc = protectEducationalDocument({ ...createDocument(), pageFrame });
    expect(doc.schemaVersion).toBe(6);
    expect(parseDocument(doc)?.pageFrame).toEqual(pageFrame);
    expect(readPageFrame({ ...pageFrame, color: 'red" onload="bad' })).toBeUndefined();
    expect(parseDocument({ ...doc, pageFrame: { ...pageFrame, inset: Infinity } })).toBeNull();
    expect(decodeURIComponent(pageFrameUrl(pageFrame, 297, 210))).toContain('viewBox="0 0 297 210"');
    expect(frameSafeInset(pageFrame)).toBeGreaterThan(frameSafeInset({ ...pageFrame, kind: "single" }));
  });

  it("keeps document content out of publishing profiles", () => {
    const doc = createDocument();
    const settings = publishingSettings(doc);
    const saved = readPublishingProfile({ id: "test", name: "Design", settings: { ...settings, content: doc.content } });
    expect(saved?.settings.page).toEqual(doc.page);
    expect(saved?.settings).not.toHaveProperty("content");
    expect(saved?.settings).not.toHaveProperty("id");
  });

  it("clears only matching pixels connected to the boundary", () => {
    const pixels = new Uint8ClampedArray(5 * 5 * 4).fill(255);
    for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) {
      if (x !== 2 || y !== 2) pixels[(y * 5 + x) * 4] = 10;
    }
    const image = { data: pixels, width: 5, height: 5 } as ImageData;
    expect(clearBackground(image, "#ffffff", 12)).toBe(16);
    expect(pixels[3]).toBe(0);
    expect(pixels[(2 * 5 + 2) * 4 + 3]).toBe(255);
  });
});
