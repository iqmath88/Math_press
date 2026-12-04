const assert = require("node:assert/strict");
const { readFile, mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;

async function run() {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 810 }, isMobile: true, hasTouch: true });
    const button = name => page.getByRole("button", { name, exact: true });
    const tab = name => page.getByRole("tab", { name, exact: true });
    await page.goto(process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/");
    await button("مستند فارغ").tap();
    const source = page.locator(".editor-source .tiptap");
    await source.locator("p").first().tap();
    await page.keyboard.press("Control+Shift+K");
    const query = page.getByLabel("ابحث عن أمر");
    await query.fill("definition");
    await query.press("Enter");
    const box = source.locator('section[data-education-block="definition"]');
    await box.locator("p").tap();
    await page.keyboard.insertText("نص عربي داخل الصندوق");
    const select = () => box.locator(".creative-block-label").tap();
    await select();
    const grip = button("تحجيم عرض الصندوق");
    const drag = async (handle, dx) => {
      const rect = await handle.boundingBox();
      assert.ok(rect);
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width / 2 + dx, rect.y + rect.height / 2, { steps: 5 });
      await page.mouse.up();
    };
    await grip.waitFor();
    await drag(grip, 90);
    const width = await box.getAttribute("data-box-width");
    assert.ok(Number(width) > 40 && Number(width) < 100, width);
    await button("تراجع").tap();
    assert.equal(await box.getAttribute("data-box-width"), null);
    await button("إعادة").tap();
    assert.equal(await box.getAttribute("data-box-width"), width);
    await select();
    const pad = button("تحجيم حشوة الصندوق");
    await drag(pad, -22);
    const padding = await box.getAttribute("data-block-padding");
    assert.ok(Number(padding) >= 15 && Number(padding) <= 48, padding);
    assert.equal(await box.locator("p").textContent(), "نص عربي داخل الصندوق");

    const output = process.env.MATHPRESS_QA_OUTPUT;
    if (output) {
      await mkdir(output, { recursive: true });
      await page.screenshot({ path: join(output, `visual-box-${engine.name()}.png`) });
    }
    await tab("ملف").tap();
    const saved = page.waitForEvent("download");
    await button("تصدير المستند كملف قابل للتحرير").tap();
    const file = await saved;
    const json = JSON.parse(await readFile(await file.path(), "utf8"));
    assert.equal(json.schemaVersion, 9);
    assert.equal(json.content.content.find(node => node.type === "educationBlock").attrs.widthPct, Number(width));
    if (output) await file.saveAs(join(output, `visual-box-${engine.name()}.mathdoc`));
    const importInput = page.locator('input[type="file"][accept*=".mathdoc"]');
    await button("مستند فارغ").tap();
    await box.waitFor({ state: "detached" });
    await tab("ملف").tap();
    await importInput.setInputFiles({ name: "visual-box.mathdoc", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(json)) });
    await page.waitForFunction(expected => document.querySelector(".editor-source [data-box-width]")?.getAttribute("data-box-width") === expected, width);
    await button("طباعة / PDF").tap();
    const printed = page.locator(".print-sheet [data-box-width]");
    await printed.waitFor();
    assert.equal(await printed.getAttribute("data-box-width"), width);
    assert.equal(await printed.getAttribute("data-block-padding"), padding);
    if (output && engine === chromium) await page.pdf({ path: join(output, "visual-box-chromium.pdf"), preferCSSPageSize: true, printBackground: true });
    console.log(engine.name(), "visual box width, padding, history, MathDoc and print", { width, padding });
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
