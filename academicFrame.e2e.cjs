const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { readFile, mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit, devices } = require("playwright-core");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;
(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage(devices["iPad (gen 7) landscape"]);
    const button = name => page.getByRole("button", { name, exact: true });
    await page.goto(url);
    await page.getByRole("tab", { name: "تصميم", exact: true }).tap();
    await button("تصميم الصفحة").tap();
    const design = page.getByRole("region", { name: "إطارات الصفحات" });
    await design.getByLabel("اسم الأستاذ").fill("الأستاذ علي حسن");
    assert.equal(await design.locator(".academic-template-grid button").count(), 12);
    await design.getByText("ألوان الرأس", { exact: true }).tap();
    await design.getByLabel("ربط ألوان الرأس والتذييل").uncheck();
    const color = design.getByLabel("HEX أو RGB · النهاية الهندسية", { exact: true });
    await color.fill("rgb(185, 122, 36)");
    await color.press("Tab");
    await design.getByLabel("عنصر تطبيق اللون المحفوظ").selectOption("cap");
    await design.getByRole("button", { name: "إضافة إلى المفضلة", exact: true }).tap();
    assert.equal(await design.getByRole("button", { name: "#b97a24", exact: true }).count(), 2);
    await page.getByText("إعدادات الصفحة الدقيقة", { exact:true }).tap();
    await page.getByLabel("وسط الرأس", { exact: true }).fill("{{page}} / {{total}}");
    await design.getByRole("button", { name: "إعدادات التذييل", exact: true }).tap();
    if (await design.locator("summary").filter({ hasText: /^قالب التذييل$/ }).evaluate(element => !element.parentElement.open)) await design.getByText("قالب التذييل", { exact: true }).tap();
    await design.getByRole("button", { name: "خط مزدوج", exact: true }).tap();
    await design.getByLabel("شعار التذييل").setInputFiles(join(__dirname, "icon-192.png"));
    await design.locator(".academic-preview-sheet .academic-band-logo").waitFor();
    await design.getByLabel("نص أو رابط رمز QR").fill("https://example.org/lesson");
    await design.getByRole("button", { name: "إنشاء رمز QR", exact: true }).tap();
    await design.locator(".academic-preview-sheet .academic-band-qr").waitFor();
    if (output) {
      await mkdir(output, { recursive: true });
      await page.screenshot({ path: join(output, `academic-frame-${engine.name()}-studio.png`) });
    }
    await button("تطبيق").tap();
    const editorBadge = page.locator(".editor-source [data-academic-band='capsule'] .furniture-lead");
    await editorBadge.filter({ hasText: "الأستاذ علي حسن" }).waitFor();
    const geometry = () => editorBadge.evaluate(el => {
      const style = getComputedStyle(el);
      return [style.borderTopWidth, style.backgroundColor, getComputedStyle(el, "::after").backgroundColor];
    });
    assert.deepEqual(await geometry(), ["0px", "rgb(238, 229, 246)", "rgb(185, 122, 36)"]);
    await page.getByRole("tab", { name: "ملف", exact: true }).tap();
    const backup = page.waitForEvent("download");
    await button("تصدير المستند كملف قابل للتحرير").tap();
    const saved = await backup;
    const file = JSON.parse(await readFile(await saved.path(), "utf8"));
    assert.equal(file.pageFurniture.academic.header.colors.cap, "#b97a24");
    assert.equal(file.pageFurniture.academic.footer.colors.cap, "#efaa25");
    assert.equal(file.pageFurniture.academic.footer.template, "dual");
    assert.match(file.pageFurniture.academic.footer.logo, /^data:image\/png;base64,/);
    assert.equal(file.pageFurniture.academic.footer.qr.text, "https://example.org/lesson");
    if (output) await saved.saveAs(join(output, `academic-frame-${engine.name()}.mathdoc`));
    // MathDoc export reads the in-memory draft. Reload must wait for the
    // separate IndexedDB transaction to commit, including on a fast runner.
    await page.getByText("محفوظ محليًا", { exact: true }).waitFor();
    await page.reload();
    await editorBadge.filter({ hasText: "الأستاذ علي حسن" }).waitFor();
    assert.deepEqual(await geometry(), ["0px", "rgb(238, 229, 246)", "rgb(185, 122, 36)"]);
    await page.getByRole("tab", { name: "ملف", exact: true }).tap();
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({
      name: "academic-frame.mathdoc", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(file))
    });
    await page.getByText("تم فتح المستند بنجاح.", { exact: true }).waitFor();
    await editorBadge.filter({ hasText: "الأستاذ علي حسن" }).waitFor();
    await button("طباعة / PDF").tap();
    const sheet = page.locator(".print-sheet").first();
    await sheet.locator("header[data-academic-band='capsule'] .furniture-lead").waitFor();
    await sheet.locator("footer .academic-band-logo").waitFor();
    await sheet.locator("footer .academic-band-qr").waitFor();
    assert.equal(await sheet.locator("header .furniture-center").innerText(), "1 / 1");
    assert.equal(await sheet.locator("footer[data-academic-band='dual'] .pg-footer-num").innerText(), "1");
    await button("تصدير PDF تجريبي").tap();
    const dialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
    for (const dpi of engine === chromium ? [150, 216, 300, 450, 600] : [150]) {
      await dialog.getByLabel("الدقة").selectOption(String(dpi));
      await dialog.getByRole("button", { name: "إنشاء PDF", exact: true }).tap();
      const link = dialog.getByRole("link", { name: "تنزيل PDF" });
      await link.or(dialog.getByRole("alert")).first().waitFor({ timeout: 60_000 });
      assert.deepEqual(await dialog.getByRole("alert").allTextContents(), []);
      const download = page.waitForEvent("download");
      await link.click();
      const pdf = await download;
      const path = await pdf.path();
      assert.match(execFileSync("pdfinfo", [path], { encoding:"utf8" }), /^Pages:\s+1$/m);
      assert.match(execFileSync("pdfimages", ["-list", path], { encoding:"utf8" }), new RegExp("\\b" + dpi + "\\s+" + dpi + "\\b"));
      if (output) await pdf.saveAs(join(output, `academic-frame-${engine.name()}-${dpi}.pdf`));
    }
    console.log(`Academic frame verified on ${engine.name()} (iPad emulation)`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
