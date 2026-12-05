const assert = require("node:assert/strict");
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright-core");
const { PDFDocument } = require("pdf-lib");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const output = process.env.MATHPRESS_QA_OUTPUT;
(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM ?
    { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    await page.goto(process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/");
    const button = name => page.getByRole("button", { name, exact: true });
    if (process.env.MATHPRESS_LADDER_FIXTURE) {
      await page.getByRole("tab", { name: "ملف", exact: true }).click();
      await page.locator('input[accept^=".mathdoc"]').setInputFiles(process.env.MATHPRESS_LADDER_FIXTURE);
    } else {
      await button("القوالب").click();
      await page.getByRole("button", { name: /السلم والانزلاق/ }).click();
    }
    await page.locator(".editor-source .studio-shape svg").waitFor();
    if (!process.env.MATHPRESS_LADDER_BASELINE && !process.env.MATHPRESS_LADDER_FIXTURE) {
      assert.match(await page.locator('.editor-source [data-example-role="result"]').innerText(), /مترين/);
      assert.ok(await page.locator('.editor-source [data-latex*="-2"]').count() > 0);
    }
    const tab = page.getByRole("tab", { name: "ملف", exact: true });
    if (!await button("تصدير المستند كملف قابل للتحرير").isVisible()) await tab.click();
    const [editable] = await Promise.all([page.waitForEvent("download"), button("تصدير المستند كملف قابل للتحرير").click()]);
    await button("طباعة / PDF").click();
    await page.getByRole("region",{name:"معاينة الطباعة"}).getByText(/صفحة A4/).waitFor();
    const geometry = await page.locator(".print-sheet").evaluateAll(sheets => sheets.map(sheet => {
      const body = sheet.querySelector(".print-sheet-content");
      return { used: Math.round((body.lastElementChild?.getBoundingClientRect().bottom ?? body.getBoundingClientRect().top) - body.getBoundingClientRect().top),
        available: Math.round(body.getBoundingClientRect().height),
        steps: body.querySelectorAll('[data-example-role="step"]').length };
    }));
    assert.ok(geometry.length > 0);
    if (geometry.length > 1 && !process.env.MATHPRESS_LADDER_BASELINE) {
      await page.getByText("تشخيص الطباعة", { exact: true }).click();
      const rows = page.getByRole("table", { name: "أسباب فواصل الصفحات" }).locator("tbody tr");
      assert.equal(await rows.count(), geometry.length - 1);
      assert.match(await rows.first().innerText(), /px/);
      if (output) {
        await mkdir(output, { recursive: true });
        await writeFile(join(output, "pagination-breaks.txt"), await rows.allTextContents().then(values => values.join("\n")));
      }
    }
    assert.equal(await page.locator(".print-sheet-overflow").count(), 0);
    if (!process.env.MATHPRESS_LADDER_BASELINE && !process.env.MATHPRESS_LADDER_FIXTURE) assert.equal(geometry.length, 1, JSON.stringify(geometry));
    await button("تصدير PDF تجريبي").click();
    const dialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
    await dialog.getByLabel("الدقة").selectOption("600");
    const start = Date.now();
    await dialog.getByRole("button",{name:"إنشاء PDF",exact:true}).click();
    const link = dialog.getByRole("link",{name:"تنزيل PDF",exact:true});
    await link.or(dialog.getByRole("alert")).first().waitFor({timeout:120000});
    assert.deepEqual(await dialog.getByRole("alert").allTextContents(), []);
    const elapsedMs = Date.now() - start;
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    const bytes = await readFile(await download.path());
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(), geometry.length);
    assert.ok(Math.abs(pdf.getPage(0).getWidth() - 210 * 72 / 25.4) < .2);
    assert.ok(Math.abs(pdf.getPage(0).getHeight() - 297 * 72 / 25.4) < .2);
    if (!process.env.MATHPRESS_LADDER_BASELINE && !process.env.MATHPRESS_LADDER_FIXTURE) assert.match(pdf.getSubject(), /Effective DPI: 600/);
    const report = { engine: engine.name(), pages: geometry, elapsedMs, bytes: bytes.length, metadata: pdf.getSubject() };
    if (output) {
      await mkdir(output, { recursive: true });
      const prefix = `ladder-${engine.name()}-${process.env.MATHPRESS_LADDER_BASELINE ? "before" : "after"}`;
      await writeFile(join(output, prefix + ".pdf"), bytes);
      await editable.saveAs(join(output, prefix + ".mathdoc"));
      await writeFile(join(output, prefix + ".json"), JSON.stringify(report, null, 2));
    }
    console.log(JSON.stringify(report));

    if (!process.env.MATHPRESS_LADDER_BASELINE && !process.env.MATHPRESS_LADDER_FIXTURE) {
      await dialog.getByRole("button", { name: "إغلاق", exact: true }).click();
      const density = page.getByLabel("كثافة تخطيط الطباعة", { exact: true });
      const densityResults = {};
      for (const profile of ["comfortable", "balanced", "compact"]) {
        await density.selectOption(profile);
        await page.locator(`.print-pages[data-print-density="${profile}"] .print-sheet`).first().waitFor();
        await page.getByRole("region", { name: "معاينة الطباعة" }).getByText(/صفحة A4/).waitFor();
        densityResults[profile] = await page.locator(".print-sheet").count();
      }
      console.log("Density page counts", JSON.stringify(densityResults));
      if (output) await writeFile(join(output, `density-${engine.name()}.json`), JSON.stringify(densityResults, null, 2));
      await density.selectOption("original");
      await button("العودة للتحرير").click();
      const fixture = JSON.parse(await readFile(await editable.path(), "utf8"));
      fixture.schemaVersion = 14;
      const example = fixture.content.content.find(node => node.type === "educationBlock");
      example.attrs.boxPagination = "sections";
      const solution = example.content.find(node => node.attrs?.exampleRole === "solution");
      const modelStep = solution.content[0];
      solution.content = Array.from({ length: 15 }, (_, index) => {
        const step = structuredClone(modelStep);
        step.attrs.title = `خطوة تحقق ${index + 1}`;
        return step;
      });
      const fileTab = page.getByRole("tab", { name: "ملف", exact: true });
      const open = page.locator('input[accept^=".mathdoc"]');
      if (!await open.count()) await fileTab.click();
      await open.setInputFiles({name:"ladder-long.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
      await page.locator(".editor-source").getByText("خطوة تحقق 15", { exact: true }).waitFor();
      await button("طباعة / PDF").click();
      const preview = page.getByRole("region",{name:"معاينة الطباعة"});
      await preview.getByText(/صفحة A4/).waitFor();
      const fragments = page.locator('.print-sheet [data-example-role="root"]');
      assert.ok(await fragments.count() > 1);
      assert.ok(await page.locator('.print-sheet [data-print-continuation]').count() > 0);
      assert.equal(await page.locator(".print-sheet-overflow").count(), 0);
      for (let index = 1; index <= 15; index++) {
        assert.equal(await fragments.getByText(`خطوة تحقق ${index}`, { exact: true }).count(), 1);
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
