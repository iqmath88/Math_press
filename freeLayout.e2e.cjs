const assert = require("node:assert/strict");
const { readFile, mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright-core");
const { PDFDocument } = require("pdf-lib");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const output = process.env.MATHPRESS_QA_OUTPUT;

(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const url = new URL(process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/");
    url.searchParams.set("studio", "free-layout");
    const page = await browser.newPage({ viewport: { width: 1024, height: 834 }, hasTouch: true,
      ...(output && process.env.MATHPRESS_DESIGN_VIDEO === "1" ? { recordVideo: { dir: output, size: { width: 920, height: 750 } } } : {}) });
    await page.goto(url.toString());
    const button = name => page.getByRole("button", { name, exact: true });
    await button("إضافة نص").click();
    await page.getByLabel("نص الإطار").fill("درس في التفاضل");
    await page.locator('[data-design-workspace="shared"]').waitFor();
    await page.locator('[data-design-surface="shared"]').waitFor();
    await page.locator('[data-design-inspector="shared"]').getByText("القياسات الدقيقة", {exact:true}).click();
    await page.locator('[data-design-inspector="shared"]').getByLabel("العرض (مم)", {exact:true}).waitFor();
    await page.locator('[data-design-inspector="shared"]').getByText("القياسات الدقيقة", {exact:true}).click();
    await button("إضافة معادلة").click();
    await page.getByLabel("مصدر LaTeX").fill("\\frac{1}{2}");
    const grip = button("تحريك معادلة");
    await grip.scrollIntoViewIfNeeded();
    const box = await grip.boundingBox();
    assert.ok(box);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 45, { steps: 6 });
    await page.mouse.up();
    const mathFrame = page.locator('article[data-kind="math"]');
    const placed = await mathFrame.getAttribute("style");
    const captured = await grip.boundingBox();
    assert.ok(captured);
    await grip.evaluate(node => node.addEventListener("pointerdown", event => {
      node.dataset.testPointerId = String(event.pointerId);
    }, { once: true }));
    await page.mouse.move(captured.x + captured.width / 2, captured.y + captured.height / 2);
    await page.mouse.down();
    await page.mouse.move(captured.x + captured.width / 2 + 20, captured.y + captured.height / 2 + 15, { steps: 3 });
    const pointerId = Number(await grip.getAttribute("data-test-pointer-id"));
    assert.ok(pointerId > 0);
    await grip.dispatchEvent("pointercancel", { pointerId, bubbles: true });
    await page.mouse.up();
    assert.equal(await mathFrame.getAttribute("style"), placed);
    const textFrame = page.locator('article[data-kind="text"]');
    const originalText = await textFrame.getAttribute("style");
    await page.getByText("تحديد عدة عناصر", { exact: true }).click();
    await page.getByRole("checkbox", { name: "نص 1", exact: true }).check();
    assert.equal(await page.locator('article[data-selected="true"]').count(), 2);
    await grip.scrollIntoViewIfNeeded();
    const groupGrip = await grip.boundingBox();
    assert.ok(groupGrip);
    await page.mouse.move(groupGrip.x + groupGrip.width / 2, groupGrip.y + groupGrip.height / 2);
    await page.mouse.down();
    await page.mouse.move(groupGrip.x + groupGrip.width / 2 + 35, groupGrip.y + groupGrip.height / 2 + 20, { steps: 4 });
    await page.mouse.up();
    const movedText = await textFrame.getAttribute("style");
    const movedMath = await mathFrame.getAttribute("style");
    assert.notEqual(movedText, originalText);
    assert.notEqual(movedMath, placed);
    await button("تراجع").click();
    assert.equal(await textFrame.getAttribute("style"), originalText);
    assert.equal(await mathFrame.getAttribute("style"), placed);
    await button("إعادة").click();
    assert.equal(await textFrame.getAttribute("style"), movedText);
    assert.equal(await mathFrame.getAttribute("style"), movedMath);
    await button("تجميع العناصر").click();
    await button("فك التجميع").waitFor();
    await button("تراجع").click();
    assert.equal(await button("فك التجميع").count(), 0);
    await button("إعادة").click();
    await button("فك التجميع").waitFor();
    const saved = page.waitForEvent("download");
    await button("حفظ تصميم الصفحة").click();
    const download = await saved;
    const buffer = await readFile(await download.path());
    const data = JSON.parse(buffer);
    assert.equal(data.version, 2);
    assert.deepEqual(data.groups[0].members, data.frames.map(frame => frame.id));
    assert.equal(data.frames[1].value, "\\frac{1}{2}");
    assert.ok(data.frames[1].x > 30 && data.frames[1].y > 30);
    await button("تراجع").click();
    await page.getByLabel("فتح تصميم الصفحة").setInputFiles({ name: "sample.mathpage", mimeType: "application/json", buffer });
    await page.locator('article[data-kind="text"]').filter({ hasText: "درس في التفاضل" }).waitFor();
    await page.getByLabel("المجموعة", { exact: true }).selectOption(data.groups[0].id);
    assert.equal(await page.locator('article[data-selected="true"]').count(), 2);
    await button("فك التجميع").click();
    assert.equal(await page.getByLabel("المجموعة", { exact: true }).count(), 0);
    if (output) {
      await mkdir(output, { recursive: true });
      await page.screenshot({ path: join(output, `free-layout-${engine.name()}.png`) });
      await download.saveAs(join(output, `free-layout-${engine.name()}.mathpage`));
      if (engine === chromium) {
        const pdf = await page.pdf({ path: join(output, "free-layout-chromium.pdf"), preferCSSPageSize: true, printBackground: true });
        const document = await PDFDocument.load(pdf);
        assert.equal(document.getPageCount(), 1);
        assert.ok(Math.abs(document.getPage(0).getWidth() - 210 * 72 / 25.4) < 1);
      }
    }
    const video = page.video();
    await page.close();
    if (video && output) await video.saveAs(join(output, `fixed-design-${engine.name()}.webm`));
    console.log(engine.name(), "free layout test passed");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
