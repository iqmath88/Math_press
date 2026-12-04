const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const { chromium } = require("playwright-core");
const { boxKinds, premiumBox } = require("./boxStudio.ts");
const { PDFDocument } = require("pdf-lib");

async function run() {
  const output = process.env.MATHPRESS_QA_OUTPUT;
  assert.ok(output, "Set MATHPRESS_QA_OUTPUT");
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch(process.env.MATHPRESS_CHROMIUM ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    for (const [mode, palette, option] of [
      ["premium-color", "royal"], ["grayscale", "royal", "تدرج رمادي"], ["ink-economy", "economy", "حبر اقتصادي"]
    ]) {
      const page = await browser.newPage();
      try {
        const doc = {
          format: "mathpress", schemaVersion: 6, id: randomUUID(), title: "كتالوج الصناديق التعليمية", language: "ar", direction: "rtl",
          page: { size: "A4", orientation: "portrait", marginsMm: { top: 16, right: 16, bottom: 16, left: 16 } },
          content: { type: "doc", content: Object.keys(boxKinds).map((kind, index) => ({
            type: "educationBlock", attrs: { kind, ...premiumBox(kind, palette), exampleNumber: String(index + 1) },
            content: [{ type: "paragraph", content: [
              { type: "text", text: "تطبيق على الدالة " },
              { type: "mathInline", attrs: { latex: "f(x)=x^2-4" } },
              { type: "text", text: " باستخدام خطوات مرتبة." }
            ] }]
          })) }, updatedAt: new Date().toISOString()
        };
        const buffer = Buffer.from(JSON.stringify(doc, null, 2));
        await page.goto(process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/");
        await page.getByRole("tab", { name: "ملف", exact: true }).click();
        await page.locator('input[accept^=".mathdoc"]').setInputFiles({ name: `${mode}.mathdoc`, mimeType: "application/json", buffer });
        const editor = page.locator(".editor-source .tiptap");
        await editor.locator("[data-education-block]").nth(22).waitFor({ state: "attached" });
        await page.getByRole("button", { name: "طباعة / PDF", exact: true }).click();
        if (option) await page.getByLabel(option, { exact: true }).check();
        await page.getByRole("button", { name: "تصدير PDF تجريبي", exact: true }).waitFor();
        const sheets = page.locator(".print-sheet");
        await sheets.first().waitFor();
        const rendered = await sheets.locator("[data-education-block]").evaluateAll(nodes =>
          new Set(nodes.map(node => node.getAttribute("data-education-block"))).size);
        assert.equal(rendered, 23);
        assert.equal(await page.locator(".print-sheet-overflow").count(), 0);
        const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
        assert.equal((await PDFDocument.load(pdf)).getPageCount(), await sheets.count());
        await writeFile(join(output, `boxes-${mode}.mathdoc`), buffer);
        await writeFile(join(output, `boxes-${mode}.pdf`), pdf);
        console.log(mode, rendered, "boxes");
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
