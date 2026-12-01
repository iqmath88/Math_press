const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit, devices } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;

async function exercise(browser) {
  const page = await browser.newPage(devices["iPad (gen 7)"]);
  const root = page.locator(".editor-source .tiptap");
  const button = name => page.getByRole("button", { name, exact:true });
  await page.goto(url);
  await button("القوالب").tap();
  await page.getByRole("button", { name:/السلم والانزلاق/ }).tap();
  let box = root.locator('[data-example-role="root"]');
  const title = box.locator(":scope > .creative-block-label");
  const shape = box.locator(".studio-shape");
  await shape.waitFor();
  await shape.tap();
  await page.getByLabel("محاذاة الرسم",{exact:true}).selectOption("left");
  await page.getByLabel("عرض الرسم (%)",{exact:true}).fill("80");
  assert.equal(await shape.evaluate(element=>element.style.width),"80%");
  await title.tap();
  await page.getByRole("group", { name:"خصائص الصندوق" }).getByLabel("العنوان",{exact:true}).fill("السلم المتحرك");
  await title.getByText(/السلم المتحرك/).waitFor();
  let step = box.locator('[data-example-role="step"]').first();
  await step.locator(":scope > .creative-block-label").tap();
  await page.getByText("أدوات الصندوق المصوّر", {exact:true}).tap();
  await button("رسم بياني داخل الصندوق").tap();
  await button("إدراج الرسم").tap();
  try { await step.locator(".graph-box svg").waitFor({timeout:8000}); }
  catch (error) {
    console.log("Graph placement:", await root.locator(".graph-node").count(), await page.locator(".statusbar").innerText());
    throw error;
  }
  const chooser = page.waitForEvent("filechooser");
  await button("صورة داخل الصندوق").tap();
  await (await chooser).setFiles(join(__dirname,"icon-192.png"));
  await step.locator(".studio-image img").waitFor();
  await step.locator("p").first().tap();
  const accordion = page.locator(".illustrated-box-tools");
  if (await accordion.getAttribute("open") === null) await accordion.locator("summary").tap();
  await button("رسم حر داخل الصندوق").tap();
  const surface = page.getByLabel("مساحة الرسم");
  await surface.tap();
  await page.getByRole("dialog",{name:"محرر الرسم الحر"}).getByLabel("التسمية").fill("خط توضيحي");
  await button("حفظ الرسم الحر").tap();
  try { await step.locator(".ink-drawing svg path").waitFor({state:"attached",timeout:5000}); }
  catch (error) {
    console.log("Ink placement:",await root.locator(".ink-drawing").count(),await page.locator(".statusbar").innerText());
    throw error;
  }
  await step.locator(".ink-drawing svg").tap();
  await button("تعديل الرسم الحر").tap();
  await page.getByRole("dialog",{name:"محرر الرسم الحر"}).getByLabel("التسمية").fill("رسم محفوظ");
  await button("حفظ الرسم الحر").tap();
  await step.getByText("رسم محفوظ",{exact:true}).waitFor();
  await page.getByText("محفوظ محليًا",{exact:true}).waitFor();
  await page.reload();
  await step.locator(".ink-drawing svg path").waitFor({state:"attached"});
  await shape.waitFor();
  assert.equal(await shape.evaluate(element=>element.style.width),"80%");
  await step.locator(".studio-image img").waitFor();
  await step.locator(".graph-box svg").waitFor();
  if (output) {
    await fs.mkdir(output,{recursive:true});
    await page.screenshot({path:join(output,`illustrated-${engine.name()}-editor.png`)});
  }
  await page.getByRole("tab",{name:"ملف",exact:true}).tap();
  const download = page.waitForEvent("download");
  await button("تصدير المستند كملف قابل للتحرير").tap();
  const exported = await download;
  const backup = JSON.parse(await fs.readFile(await exported.path(),"utf8"));
  assert.equal(backup.schemaVersion,7);
  await page.locator('input[accept^=".mathdoc"]').setInputFiles({
    name:"illustrated.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...backup,title:"نسخة اختبار مستوردة"}))
  });
  await step.locator(".ink-drawing svg path").waitFor({state:"attached"});
  await page.waitForFunction(() => document.querySelector(".document-title-input")?.value === "نسخة اختبار مستوردة");
  await button("طباعة / PDF").tap();
  await page.locator(".print-sheet .ink-drawing svg path").first().waitFor({state:"attached"});
  assert.equal(await page.locator(".print-sheet-overflow").count(),0);
  assert.equal(await page.locator(".print-sheet .ink-edit").count(),0);
  assert.equal(await page.locator(".print-sheet .studio-shape").count(),1);
  assert.equal(await page.locator(".print-sheet .studio-image").count(),1);
  await page.locator(".print-sheet").getByText("رسم محفوظ",{exact:true}).waitFor();

  if (output && engine === chromium) {
    await page.pdf({path:join(output,"illustrated-roundtrip.pdf"),preferCSSPageSize:true,printBackground:true});
    await exported.saveAs(join(output,"illustrated-roundtrip.mathdoc"));
  }
  await page.close();
}
async function verifyReference(browser, title, slug, selector) {
  const page = await browser.newPage(devices["iPad (gen 7) landscape"]);
  await page.goto(url);
  await page.getByRole("button",{name:"القوالب",exact:true}).tap();
  await page.getByRole("button",{name:title}).tap();
  await page.locator(".editor-source").locator(selector).waitFor();
  await page.getByRole("tab",{name:"ملف",exact:true}).tap();
  const download = page.waitForEvent("download");
  await page.getByRole("button",{name:"تصدير المستند كملف قابل للتحرير",exact:true}).tap();
  const backup = await download;
  if (output) await page.screenshot({path:join(output,`${slug}-${engine.name()}.png`)});
  await page.getByRole("button",{name:"طباعة / PDF",exact:true}).tap();
  await page.locator(".print-sheet").locator(selector).waitFor();
  assert.equal(await page.locator(".print-sheet-overflow").count(),0);
  if (output && engine === chromium) {
    await page.pdf({path:join(output,`${slug}.pdf`),preferCSSPageSize:true,printBackground:true});
    await backup.saveAs(join(output,`${slug}.mathdoc`));
    if (slug === "illustrated-ladder") {
      await page.getByRole("button",{name:"تصدير PDF تجريبي",exact:true}).tap();
      const dialog = page.getByRole("dialog",{name:"تصدير PDF نقطي تجريبي"});
      assert.equal(await dialog.getByLabel("الدقة").inputValue(),"300");
      await dialog.getByRole("button",{name:"إنشاء PDF",exact:true}).tap();
      const link = dialog.getByRole("link",{name:"تنزيل PDF"});
      await link.or(dialog.getByRole("alert")).first().waitFor();
      assert.deepEqual(await dialog.getByRole("alert").allTextContents(),[]);
      const raster = page.waitForEvent("download");
      await link.click();
      await (await raster).saveAs(join(output,"illustrated-ladder-300.pdf"));
    }

  }
  await page.close();
}

(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? {executablePath:process.env.MATHPRESS_CHROMIUM} : {});
  try {
    await exercise(browser);
    await verifyReference(browser,/السلم والانزلاق/,"illustrated-ladder",".studio-shape svg");
    await verifyReference(browser,/القيمة الصغرى للدالة التربيعية/,"illustrated-minimum",".graph-box svg");
    console.log(engine.name(),"nested graph, shape, image, vector ink, MathDoc and print passed");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
