const assert = require("node:assert/strict");
const { readFile, mkdir } = require("node:fs/promises");
const { execFileSync } = require("node:child_process");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://localhost:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;

async function run() {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
    const button = (name, scope = page) => scope.getByRole("button", { name, exact: true });
    await page.goto(url);
    const root = page.locator(".editor-source .tiptap");
    await button("مستند فارغ").click();
    await root.locator("p").first().click();
    await page.keyboard.press("Control+Shift+K");
    const commands = page.getByRole("dialog", { name: "الأوامر السريعة" });
    await commands.getByLabel("ابحث عن أمر").fill("definition");
    await commands.getByLabel("ابحث عن أمر").press("Enter");
    await root.locator('[data-education-block="definition"]').waitFor();
    await page.keyboard.press("Control+Shift+K");
    await commands.getByLabel("ابحث عن أمر").fill("undo");
    await commands.getByLabel("ابحث عن أمر").press("Enter");
    await root.locator('[data-education-block="definition"]').waitFor({ state: "detached" });
    await button("إعادة").click();
    await root.locator('[data-education-block="definition"]').waitFor();

    await root.locator("p").first().click();
    await page.keyboard.insertText("درس النشر والطباعة");
    const configure = async () => {
      const tab = page.getByRole("tab", { name: "الصفحة", exact: true });
      if (await tab.getAttribute("aria-selected") !== "true") await tab.click();
      await button("هوامش مخصصة، الرأس والتذييل، الترقيم").click();
      return page.getByRole("dialog", { name: "إعدادات الصفحة" });
    };
    let settings = await configure();
    await settings.getByLabel("نمط إطار الصفحة").selectOption("double");
    await settings.getByLabel("لون الإطار").fill("#991122");
    await settings.getByLabel("نوع العلامة المائية").selectOption("image");
    // Opaque white surrounding a small red logo.
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white"; ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#a21828"; ctx.fillRect(8, 8, 16, 16);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await settings.getByLabel("صورة العلامة المائية").setInputFiles({
      name: "logo.png", mimeType: "image/png", buffer: Buffer.from(png, "base64")
    });
    await settings.getByText("تنظيف خلفية الشعار", { exact: true }).click();
    await button("معاينة إزالة الخلفية", settings).click();
    await settings.getByAltText("بعد إزالة الخلفية").waitFor();
    await button("اعتماد الشعار المعالج", settings).click();
    await settings.getByText("خيارات الرأس والتذييل والترقيم", { exact: true }).click();
    await settings.getByLabel("وسط الرأس").fill("مشتقات الدوال");
    await settings.getByLabel("وسط التذييل").fill("الصف السادس العلمي");
    await settings.getByText("معرض تصاميم الرأس", { exact: true }).click();
    const headerGallery = settings.locator("details").filter({ has: page.locator("summary", { hasText: /^معرض تصاميم الرأس$/ }) }).last();
    await headerGallery.locator(".furniture-gallery-sample").first().waitFor();
    assert.equal(await headerGallery.locator(".furniture-gallery-sample").count(), 24);
    await button("كحلي وذهبي", headerGallery).click();
    if (output) await page.screenshot({ path: join(output, `furniture-gallery-${engine.name()}.png`) });
    await settings.getByText("معرض تصاميم الرأس", { exact: true }).click();
    await settings.getByText("معرض تصاميم التذييل", { exact: true }).click();
    const footerGallery = settings.locator("details").filter({ has: page.locator("summary", { hasText: /^معرض تصاميم التذييل$/ }) }).last();
    await footerGallery.locator(".furniture-gallery-sample").first().waitFor();
    assert.equal(await footerGallery.locator(".furniture-gallery-sample").count(), 24);
    await button("دائرة", footerGallery).click();
    await settings.getByText("معرض تصاميم التذييل", { exact: true }).click();
    await settings.getByText("خطوط الرأس والتذييل والترقيم", { exact: true }).click();
    await settings.getByLabel("خط العنصر الطباعي").selectOption("IBM Plex Sans Arabic");
    await settings.getByLabel("حجم العنصر الطباعي (pt)").fill("14.5");
    await settings.getByLabel("حجم العنصر الطباعي (pt)").press("Tab");
    await settings.getByLabel("وزن عريض").check();
    await settings.getByLabel("العنصر الطباعي", { exact: true }).selectOption("pageNumber");
    await settings.getByLabel("خط العنصر الطباعي").selectOption("Source Serif 4");
    await settings.getByLabel("لون العنصر الطباعي").fill("#123456");
    await settings.getByText("خطوط الرأس والتذييل والترقيم", { exact: true }).click();
    await settings.getByText("هوياتي للنشر", { exact: true }).click();
    await settings.getByLabel("اسم الهوية").fill("هوية الرياضيات");
    await button("حفظ تصميم الصفحة كهوية", settings).click();
    await settings.getByText("حُفظت الهوية محليًا.", { exact: true }).waitFor();
    if (output && engine === chromium) await page.screenshot({ path: join(output, "royal-page-design.png") });
    await button("تطبيق", settings).click();
    await page.reload();
    await button("مستند فارغ").click();
    await root.locator("p").first().click();
    await page.keyboard.insertText("محتوى مستند مستقل");
    settings = await configure();
    await settings.getByText("هوياتي للنشر", { exact: true }).click();
    await settings.getByLabel("الهوية المحفوظة").selectOption({ label: "هوية الرياضيات" });
    await button("معاينة وتطبيق الهوية", settings).click();
    assert.equal(await settings.getByLabel("نمط إطار الصفحة").inputValue(), "double");
    await button("تطبيق", settings).click();
    assert.equal(await root.evaluate(el => el.editor.state.doc.textContent), "محتوى مستند مستقل");
    await page.getByRole("tab", { name: "ملف", exact: true }).click();
    const download = page.waitForEvent("download");
    await button("تصدير المستند كملف قابل للتحرير").click();
    const backup = await download;
    const data = JSON.parse(await readFile(await backup.path(), "utf8"));
    assert.equal(data.schemaVersion, 6);
    assert.equal(data.pageFurniture.preset, "studio:navy-gold:circle-number");
    assert.deepEqual(data.pageFurniture.typography.headerCenter, { font: "IBM Plex Sans Arabic", size: 14.5, bold: true });
    assert.deepEqual(data.pageFurniture.typography.pageNumber, { font: "Source Serif 4", color: "#123456" });
    assert.equal(data.pageFrame.color, "#991122");
    assert.match(data.watermark.value, /^data:image\/png;base64,/);
    assert.match(data.watermark.original, /^data:image\/png;base64,/);
    if (output && engine === chromium) await backup.saveAs(join(output, "royal-page-design.mathdoc"));

    await button("طباعة / PDF").click();
    const preview = page.getByRole("region", { name: "معاينة الطباعة" });
    await preview.getByText("1 صفحة A4", { exact: true }).waitFor();
    const sheet = page.locator(".print-sheet");
    assert.match(await sheet.evaluate(el => getComputedStyle(el).backgroundImage), /image\/svg/);
    await sheet.locator(".page-watermark img").waitFor();
    const headText = sheet.locator('header[data-furniture-template="navy-gold"]').getByText("مشتقات الدوال");
    await headText.waitFor();
    assert.match(await headText.evaluate(el => getComputedStyle(el).fontFamily), /IBM Plex Sans Arabic/);
    assert.equal(await headText.evaluate(el => getComputedStyle(el).fontWeight), "700");
    assert.equal(await headText.evaluate(el => el.style.fontSize), "14.5pt");
    const number = sheet.locator('footer[data-furniture-template="circle-number"] .pg-footer-num').getByText("1", { exact: true });
    await number.waitFor();
    assert.match(await number.evaluate(el => getComputedStyle(el).fontFamily), /Source Serif 4/);
    assert.equal(await number.evaluate(el => getComputedStyle(el).color), "rgb(18, 52, 86)");
    assert.ok(await page.evaluate(async () => {
      const [arabic, latin] = await Promise.all([
        document.fonts.load('700 14.5pt "IBM Plex Sans Arabic"', "مشتقات الدوال"),
        document.fonts.load('400 10pt "Source Serif 4"', "1")
      ]);
      return arabic.some(face => face.status === "loaded") && latin.some(face => face.status === "loaded");
    }));
    if (output) await sheet.screenshot({ path: join(output, `furniture-preview-${engine.name()}.png`),
      style: ".print-preview-tools { visibility: hidden; }" });
    assert.equal(await page.locator(".print-sheet .page-design-safe").count(), 0);
    if (output && engine === chromium) {
      await button("تصدير PDF تجريبي", preview).click();
      const dialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
      for (const dpi of [300, 600]) {
        await dialog.getByLabel("الدقة").selectOption(String(dpi));
        await button("إنشاء PDF", dialog).click();
        const link = dialog.getByRole("link", { name: "تنزيل PDF" });
        await link.or(dialog.getByRole("alert")).waitFor({ timeout: 60_000 });
        assert.deepEqual(await dialog.getByRole("alert").allTextContents(), []);
        const next = page.waitForEvent("download");
        await link.click();
        const file = join(output, `royal-page-design-${dpi}.pdf`);
        await (await next).saveAs(file);
        assert.match(execFileSync("pdfinfo", [file], { encoding: "utf8" }), /^Pages:\s+1$/m);
        assert.match(execFileSync("pdfimages", ["-list", file], { encoding: "utf8" }), new RegExp("\\b" + dpi + "\\s+" + dpi + "\\b"));
      }
    }
    console.log(engine.name(), "page frame, transparent watermark, local identity, MathDoc and print passed");
  } finally { await browser.close(); }
}
(async () => { if (output) await mkdir(output, { recursive: true }); await run(); })()
  .catch(error => { console.error(error); process.exitCode = 1; });
