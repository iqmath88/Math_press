const assert = require("node:assert/strict");
const { mkdir, readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const { chromium, webkit } = require("playwright-core");
const { PDFDocument } = require("pdf-lib");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;

const paragraph = text => ({ type: "paragraph", content: [{ type: "text", text }] });
const fixedPage = (id, text, role = null) => ({ type: "fixedPage", attrs: { id, role, design: {
  format: "mathpress-free-layout", version: 1, frames: [
    { id: "background", kind: "shape", value: "", x: 18, y: 22, width: 174, height: 46 },
    { id: "title", kind: "text", value: text, x: 28, y: 33, width: 153, height: 24 },
    { id: "equation", kind: "math", value: "2x\\frac{dx}{dt}=\\frac{dA}{dt}", x: 25, y: 90, width: 100, height: 29 }
  ]
} } });

(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM ?
    { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 },
      ...(process.env.MATHPRESS_HYBRID_VIDEO === "1" && output ? { recordVideo: { dir: output, size: { width: 960, height: 750 } } } : {}) });
    await page.goto(url);
    const button = name => page.getByRole("button", { name, exact: true });
    const tab = name => page.getByRole("tab", { name, exact: true });
    const coverImage = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 420; canvas.height = 594;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f3f5fa"; ctx.fillRect(0, 0, 420, 594);
      ctx.fillStyle = "#193767"; ctx.fillRect(0, 90, 420, 120);
      ctx.fillStyle = "#ffffff"; ctx.font = "30px serif"; ctx.textAlign = "center";
      ctx.fillText("تطبيقات التفاضل", 210, 158);
      return canvas.toDataURL();
    });
    const doc = {
      format: "mathpress", schemaVersion: 13, id: randomUUID(), title: "الرياضيات للصف السادس العلمي — الجزء الثاني", language: "ar", direction: "rtl",
      page: { size: "A4", orientation: "portrait", marginsMm: { top: 16, right: 16, bottom: 16, left: 16 } },
      showPageNumbers: true, coverImage, coverDesign: { dpi: 300, draft: {
        template: "royal", title: "تطبيقات التفاضل", subtitle: "المعدلات المرتبطة", grade: "", teacher: "", school: "",
        year: "", phone: "", bg: "#f3f5fa", accent: "#193767", ink: "#193767", logo: "", logoSize: 12,
        logoX: 50, logoY: 8, motif: false, font: "Amiri"
      } }, updatedAt: new Date().toISOString(),
      content: { type: "doc", content: [
        fixedPage("intro", "مقدمة · كيف تستخدم هذه الملزمة", "introduction"),
        fixedPage("chapter", "الفصل الأول · تطبيقات التفاضل", "chapter"),
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "درس المعدلات المرتبطة" }] },
        paragraph("صفحة التدفق الأولى · المعدل اللحظي والعلاقات بين الكميات"),
        { type: "mathBlock", attrs: { latex: "A=x^2" } },
        fixedPage("integration", "الفصل الثاني · التكامل", "chapter"),
        paragraph("نستخدم التكامل المحدد لحساب المساحة تحت المنحنى."),
        { type: "mathBlock", attrs: { latex: "\\int_0^1 x^2\\,dx=\\frac{1}{3}" } },
        fixedPage("differential", "الفصل الثالث · المعادلات التفاضلية", "chapter"),
        paragraph("نفصل المتغيرات لحل المعادلة التفاضلية البسيطة."),
        { type: "mathBlock", attrs: { latex: "\\frac{dy}{dx}=2y" } },
        fixedPage("worked-example", "مثال تطبيقي · مساحة المربع"),
        paragraph("تمرين · احسب معدل تغير المساحة عندما يكون طول الضلع خمسة أمتار."),
        fixedPage("closing", "خاتمة · مراجعة الأفكار الأساسية", "divider"),
        fixedPage("back", "الرياضيات · الجزء الثاني", "back")
      ] }
    };
    await tab("ملف").click();
    const picker = page.locator('input[accept^=".mathdoc"]');
    await picker.setInputFiles({ name: "hybrid.mathdoc", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc)) });
    const fixed = page.locator('.editor-source [data-fixed-page="chapter"]');
    await fixed.getByText("الفصل الأول · تطبيقات التفاضل", { exact: true }).waitFor();
    await fixed.click();
    const dialog = page.getByRole("dialog", { name: "مصمم صفحة المستند", exact: true });
    const grip = dialog.getByRole("button", { name: "تحريك نص", exact: true });
    await grip.focus();
    await dialog.getByLabel("اسم الصفحة").fill("غلاف تطبيقات التفاضل");
    await dialog.getByText("نشر الفصل", {exact:true}).click();
    await dialog.getByLabel("رأس الفصل", {exact:true}).fill("{{chapter}}");
    await dialog.getByLabel("تذييل الفصل", {exact:true}).fill("{{chapterNumber}} · {{page}}");
    await dialog.getByLabel("هوية الفصل").selectOption("emerald");
    await dialog.getByLabel("بداية ترقيم الفصل").fill("7");
    await dialog.getByLabel("نص الإطار").fill("الفصل الأول · المعدلات المرتبطة");
    await dialog.getByText("تحديد عدة عناصر", { exact: true }).click();
    await dialog.getByRole("checkbox", { name: "معادلة 3", exact: true }).check();
    await dialog.getByRole("button", { name: "تجميع العناصر", exact: true }).click();
    await dialog.getByText("تحويل المجموعة بدقة", { exact: true }).click();
    await dialog.getByLabel("زاوية التدوير بالدرجات").fill("180");
    await dialog.getByRole("button", { name: "تدوير المجموعة", exact: true }).click();
    await dialog.getByRole("button", { name: "تطبيق الصفحة في المستند", exact: true }).click();
    await fixed.getByText("الفصل الأول · المعدلات المرتبطة", { exact: true }).waitFor();
    await dialog.waitFor({ state: "hidden" });
    await page.locator('.editor-source [data-fixed-page="integration"]').click();
    await dialog.getByText("نشر الفصل", {exact:true}).click();
    await dialog.getByLabel("الارتباط بالفصل السابق", {exact:true}).check();
    await dialog.getByRole("button", {name:"تطبيق الصفحة في المستند",exact:true}).click();
    await dialog.waitFor({state:"hidden"});
    await tab("عرض").click();
    await button("لوحة الصفحات").click();
    const ordered = () => page.locator(".editor-source [data-fixed-page]").evaluateAll(items => items.map(item => item.getAttribute("data-fixed-page")));
    const originalOrder = await ordered();
    const sourceBlocks = () => page.locator(".editor-source .tiptap").evaluate(root =>
      [...root.children].filter(node => !node.classList.contains("pg-break"))
        .map(node => node.getAttribute("data-fixed-page") ?? node.textContent.trim()));
    const originalBlocks = await sourceBlocks();
    await page.getByText("الفصول ومحتواها", { exact: true }).click();
    await button("تأخير الفصل الكامل 1").click();
    const reordered = await sourceBlocks();
    assert.ok(reordered.indexOf("integration") < reordered.indexOf("chapter"));
    assert.ok(reordered.some((value, index) => index > reordered.indexOf("integration") && index < reordered.indexOf("chapter") && value.includes("التكامل المحدد")));
    await button("تقديم الفصل الكامل 2").click();
    assert.deepEqual(await sourceBlocks(), originalBlocks);
    await page.getByText("الفصول ومحتواها", { exact: true }).click();
    const explicitPages = page.getByRole("region", { name: "الصفحات الصريحة" });
    await explicitPages.locator('[data-explicit-page-index="1"]').getByRole("button", {name:"غلاف تطبيقات التفاضل",exact:true}).waitFor();
    await button("تأخير صفحة التصميم 2").click();
    assert.deepEqual((await ordered()).slice(0, 3), ["intro", "integration", "chapter"]);
    await explicitPages.locator('[data-explicit-page-index="2"]').getByRole("button", {name:"غلاف تطبيقات التفاضل",exact:true}).waitFor();
    await button("تقديم صفحة التصميم 3").click();
    assert.deepEqual(await ordered(), originalOrder);
    if (engine === chromium) {
      await button("سحب صفحة التصميم 1").scrollIntoViewIfNeeded();
      await button("سحب صفحة التصميم 2").scrollIntoViewIfNeeded();
      const a = await button("سحب صفحة التصميم 2").boundingBox();
      const b = await button("سحب صفحة التصميم 1").boundingBox();
      assert.ok(a && b);
      const hits = await page.evaluate(({ a, b }) => [a, b].map(p => document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2)?.outerHTML.slice(0, 170)), { a, b });
      assert.ok(hits.every(html => html?.includes("explicit-page-grip")), JSON.stringify(hits));
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      await page.mouse.up();
      assert.deepEqual((await ordered()).slice(0, 3), ["chapter", "intro", "integration"]);
      await button("تقديم صفحة التصميم 2").click();
      assert.deepEqual(await ordered(), originalOrder);
    }
    const exportMathDoc = button("تصدير المستند كملف قابل للتحرير");
    if (!await exportMathDoc.isVisible()) await tab("ملف").click();
    const [editable] = await Promise.all([page.waitForEvent("download"), exportMathDoc.click()]);
    const exported = JSON.parse(await readFile(await editable.path(), "utf8"));
    assert.equal(exported.schemaVersion, 16);
    const [savedGroup] = exported.content.content[1].attrs.design.groups;
    assert.deepEqual(savedGroup.members, ["title", "equation"]);
    assert.equal(exported.content.content[1].attrs.design.frames[2].rotation, -180);
    assert.equal(exported.content.content[1].attrs.design.frames[1].value, "الفصل الأول · المعدلات المرتبطة");

    await button("طباعة / PDF").click();
    const preview = page.getByRole("region", { name: "معاينة الطباعة" });
    await preview.getByText("11 صفحة A4", { exact: true }).waitFor();
    await preview.getByText("فهرس الفصول في المعاينة", { exact: true }).click();
    assert.equal(await preview.getByRole("button", { name: /صفحة المعاينة [0-9]+/ }).count(), 3);
    await preview.getByText("فهرس الفصول في المعاينة", { exact: true }).click();
    assert.deepEqual(await page.locator(".print-sheet").evaluateAll(sheets =>
      sheets.map(sheet => sheet.querySelector("[data-fixed-page]")?.getAttribute("data-fixed-page") ?? "flow")),
      ["intro", "chapter", "flow", "integration", "flow", "differential", "flow", "worked-example", "flow", "closing", "back"]);
    const numbers = await page.locator(".print-sheet .pg-footer-num").allTextContents();
    assert.deepEqual([numbers[1], numbers[3], numbers[5], numbers[10]], ["", "", "", ""]);
    assert.match(numbers[2], /7/);
    const chapterSheet = page.locator(".print-sheet[data-chapter-identity=emerald]").filter({
      has: page.getByRole("heading", {name:"درس المعدلات المرتبطة",exact:true})
    });
    assert.equal(await chapterSheet.locator(".paper-header .furniture-lead").textContent(), "غلاف تطبيقات التفاضل");
    assert.equal(await chapterSheet.locator(".pg-footer .furniture-lead").textContent(), "1 · 7");
    const linkedSheet = page.locator(".print-sheet[data-chapter-identity=emerald]").filter({
      hasText: "نستخدم التكامل المحدد"
    });
    assert.equal(await linkedSheet.locator(".pg-footer .furniture-lead").textContent(), "2 · 8");
    if (output) {
      await mkdir(output, { recursive: true });
      await editable.saveAs(join(output, `hybrid-document-${engine.name()}.mathdoc`));
      await page.screenshot({ path: join(output, `hybrid-preview-${engine.name()}.png`) });
    }
    for (const [id, mode] of [["color", "color"], ["gray", "gray"], ["economy", "economy"]]) {
      if (!output && id !== "color") break;
      await preview.getByRole("button", { name: "تصدير PDF تجريبي", exact: true }).click();
      const exportDialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
      await exportDialog.getByLabel("الدقة").selectOption("150");
      await exportDialog.getByLabel("مظهر").selectOption(mode);
      await exportDialog.getByRole("button", { name: "إنشاء PDF", exact: true }).click();
      const link = exportDialog.getByRole("link", { name: "تنزيل PDF", exact: true });
      await link.or(exportDialog.getByRole("alert")).first().waitFor({ timeout: 90000 });
      assert.deepEqual(await exportDialog.getByRole("alert").allTextContents(), []);
      const download = page.waitForEvent("download");
      await link.click();
      const pdf = await download;
      const data = await PDFDocument.load(await readFile(await pdf.path()));
      assert.equal(data.getPageCount(), 12);
      for (const sheet of data.getPages()) {
        assert.ok(Math.abs(sheet.getWidth() - 210 * 72 / 25.4) < .2);
        assert.ok(Math.abs(sheet.getHeight() - 297 * 72 / 25.4) < .2);
      }
      if (output) await pdf.saveAs(join(output, `hybrid-${id}-${engine.name()}.pdf`));
      await exportDialog.getByRole("button", { name: "إغلاق", exact: true }).click();
    }
    await preview.getByText("فهرس الفصول في المعاينة", { exact: true }).click();
    await preview.getByLabel("إدراج فهرس الفصول في PDF").check();
    await preview.getByText("12 صفحة A4", { exact: true }).waitFor();
    assert.equal(await page.locator(".print-sheet[data-chapter-contents] li").count(), 3);
    await preview.getByLabel("إدراج عناوين الدروس").check();
    await preview.getByRole("combobox", { name: "خط الفهرس" }).selectOption("Amiri");
    await preview.getByLabel("محاذاة الفهرس").selectOption("center");
    const lesson = page.locator(".print-sheet[data-chapter-contents] li[data-index-lesson]");
    await lesson.getByText("درس المعدلات المرتبطة", { exact: true }).waitFor();
    const reference = page.locator(".print-sheet").filter({ has: page.getByRole("heading", { name: "درس المعدلات المرتبطة", exact: true }) });
    assert.equal(await lesson.locator("bdi").textContent(), await reference.locator(".pg-footer-num").textContent());
    await preview.getByRole("button", { name: "تصدير PDF تجريبي", exact: true }).click();
    const contentsExport = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
    await contentsExport.getByLabel("الدقة").selectOption("150");
    const generateContents = contentsExport.getByRole("button", { name: "إنشاء PDF", exact: true });
    assert.ok(await generateContents.isEnabled(), JSON.stringify(await page.evaluate(() => ({
      alerts: [...document.querySelectorAll(".print-preview-tools li, .print-edition-dialog [role=alert]")]
        .map(node => node.textContent),
      fontStatus: document.fonts.status,
      indexBodies: [...document.querySelectorAll("[data-chapter-contents] .print-sheet-content")]
        .map(node => ({ client: node.clientHeight, scroll: node.scrollHeight })),
      range: [...document.querySelectorAll(".print-edition-dialog input[type=number]")].map(input => input.value)
    }))));
    await generateContents.click();
    const [contentsFile] = await Promise.all([page.waitForEvent("download"), contentsExport.getByRole("link", { name: "تنزيل PDF" }).click()]);
    assert.equal((await PDFDocument.load(await readFile(await contentsFile.path()))).getPageCount(), 13);
    if (output) await contentsFile.saveAs(join(output, `hybrid-contents-${engine.name()}.pdf`));
    const fresh = await browser.newPage({ viewport: { width: 1280, height: 950 } });
    await fresh.goto(url);
    await fresh.getByRole("tab", { name: "ملف", exact: true }).click();
    await fresh.locator('input[accept^=".mathdoc"]').setInputFiles({
      name: "restored-hybrid.mathdoc", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(exported))
    });
    await fresh.locator('.editor-source [data-fixed-page="chapter"]').getByText("الفصل الأول · المعدلات المرتبطة", { exact: true }).waitFor();
    assert.equal(await fresh.locator('.editor-source [data-fixed-page]').count(), 7);
    await fresh.locator('.editor-source [data-fixed-page="chapter"]').click();
    const restoredDesigner = fresh.getByRole("dialog", { name: "مصمم صفحة المستند", exact: true });
    await restoredDesigner.getByText("نشر الفصل", {exact:true}).click();
    assert.equal(await restoredDesigner.getByLabel("بداية ترقيم الفصل").inputValue(), "7");
    assert.equal(await restoredDesigner.getByLabel("رأس الفصل", {exact:true}).inputValue(), "{{chapter}}");
    await restoredDesigner.getByText("نشر الفصل", {exact:true}).click();
    await restoredDesigner.getByLabel("المجموعة", { exact: true }).selectOption(savedGroup.id);
    assert.equal(await restoredDesigner.locator('article[data-selected="true"]').count(), 2);
    await restoredDesigner.getByRole("button", { name: "فك التجميع", exact: true }).click();
    assert.equal(await restoredDesigner.getByLabel("المجموعة", { exact: true }).count(), 0);
    await restoredDesigner.getByRole("button", { name: "إلغاء", exact: true }).click();
    const gallery = fresh.getByRole("button", { name: "القوالب", exact: true });
    if (await gallery.getAttribute("aria-expanded") !== "true") await gallery.click();
    await fresh.getByRole("button", { name: "استوديو الأغلفة الاحترافية", exact: true }).click();
    await fresh.getByRole("dialog", { name: "استوديو الأغلفة", exact: true }).locator(".cover-art svg text")
      .filter({ hasText: "تطبيقات التفاضل" }).waitFor({ state: "attached" });
    await fresh.close();
    const recording = page.video();
    await page.close();
    if (recording && output) await recording.saveAs(join(output, "hybrid-page-order.webm"));
    console.log(engine.name(), "mixed document round-trip, editable cover and physical A4 PDF passed");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
