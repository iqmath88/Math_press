const assert = require("node:assert/strict");
const { mkdir, readFile } = require("node:fs/promises");
const { execFileSync } = require("node:child_process");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright-core");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const home = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;

async function verifyShortMediaPrint(browser) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  try {
    await page.goto(home);
    await page.getByRole("button", { name: "مستند فارغ", exact: true }).tap();
    const editor = page.locator(".editor-source .tiptap");
    await editor.evaluate(element => {
      element.editor.commands.setContent({
        type: "doc", content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "عنوان الدرس SHORTTITLE" }] },
          { type: "paragraph", content: [
            { type: "text", text: "شرح معادلة " },
            { type: "mathInline", attrs: { latex: "f(x)=x^2-4" } },
          ] },
          { type: "mathBlock", attrs: { latex: String.raw`\frac{-b\pm\sqrt{b^2-4ac}}{2a}` } },
          { type: "paragraph" },
        ],
      }, true);
      element.editor.commands.focus("end");
    });
    await page.locator('input[accept="image/*"]').setInputFiles(join(__dirname, "icon-512.png"));
    await editor.locator(".studio-image.ProseMirror-selectednode").waitFor();
    const photo = editor.locator("figure.studio-image img");
    await photo.waitFor();
    await page.waitForFunction(() => document.querySelector(".editor-source .studio-image img")?.naturalWidth === 512);
    await page.getByRole("button", { name: "طباعة / PDF", exact: true }).tap();
    const preview = page.getByRole("region", { name: "معاينة الطباعة" });
    await preview.getByText(/1 صفحة A4/).waitFor();
    await preview.getByText("تشخيص الطباعة", { exact: true }).tap();
    await preview.getByText(require("./package.json").version, { exact: false }).waitFor();
    const sheet = page.locator(".print-sheet");
    assert.equal(await sheet.count(), 1);
    assert.equal(await sheet.locator("math-field").count(), 2);
    assert.equal(await sheet.locator(".ProseMirror-selectednode, .selectedCell").count(), 0);
    assert.equal(await sheet.locator(".studio-image img").evaluate(image => image.naturalWidth), 512);
    await page.emulateMedia({ media: "print" });
    assert.ok(await sheet.evaluate(element => {
      const footer = element.querySelector(".pg-footer").getBoundingClientRect();
      return footer.bottom <= element.getBoundingClientRect().bottom + 1;
    }));
    if (output && engine === chromium) {
      await mkdir(output, { recursive: true });
      const path = join(output, "short-media-safari-reproduction.pdf");
      await page.pdf({ path, preferCSSPageSize: true, displayHeaderFooter: false, printBackground: true });
      assert.match(execFileSync("pdfinfo", [path], { encoding: "utf8" }), /^Pages:\s+1$/m);
      assert.match(execFileSync("pdfimages", ["-list", path], { encoding: "utf8" }), /^\s*1\s+\d+\s+image\s/m);
      const content = execFileSync("pdftotext", [path, "-"], { encoding: "utf8" });
      assert.match(content, /SHORTTITLE/);
      assert.doesNotMatch(content, /https?:\/\//);
    }
  } finally {
    await page.close();
  }
}

async function captureCatalog(browser) {
  const page=await browser.newPage({viewport:{width:1440,height:1150}});
  try {
    await page.goto(home);
    await page.getByRole("button",{name:"مستند فارغ",exact:true}).click();
    const editor=page.locator(".editor-source .tiptap");
    await editor.evaluate(el=>{
      const types=["chapter","lesson","subtitle","definition","concept","law","theorem","proof","property","rule",
        "example","solution","note","warning","idea","ministerial-idea","ministerial-question","exercise","check","summary","homework","illustration","custom"];
      const text = value => ({ type: "paragraph", content: [{ type: "text", text: value }] });
      const section = (kind, title, frame, content) => ({
        type: "educationBlock", attrs: { kind, title, frame }, content
      });
      const math = latex => ({ type: "mathBlock", attrs: { latex } });
      const samples = {
        chapter: "التفاضل وتطبيقاته",
        lesson: "القيم العظمى والصغرى المحلية",
        definition: "القيمة الصغرى المحلية عند نقطة لا تزيد قيمة الدالة فيها على قيمها المجاورة.",
        law: "مشتقة قوة صحيحة موجبة تساوي الأس مضروبًا في القوة التي تقلّ عنه بدرجة واحدة.",
        theorem: "إذا تغيرت إشارة المشتقة من السالب إلى الموجب عند نقطة حرجة، فهي نقطة صغرى محلية.",
        proof: "تتناقص الدالة إلى يسار النقطة الحرجة وتتزايد إلى يمينها وفق إشارة المشتقة.",
        warning: "انعدام المشتقة وحده لا يضمن وجود قيمة قصوى.",
        exercise: "أوجد نقطة القيمة الصغرى للدالة التربيعية بعد إكمال المربع.",
      };
      const content = types.map(kind => kind === "example" ? {
        type: "educationBlock", attrs: { kind, exampleNumber: "1" }, content: [
          section("custom", "السؤال", "floating", [text("أوجد القيمة الصغرى للدالة على مجموعة الأعداد الحقيقية."), math("f(x)=x^2-4x+5")]),
          section("solution", "الحل", "steps", [text("نساوي المشتقة بالصفر، ثم نفحص إشارتها حول النقطة الحرجة."), math("f'(x)=2x-4=0")]),
          section("summary", "النتيجة النهائية", "result", [text("تبلغ أصغر قيمة للدالة واحدًا عند س = 2.")]),
        ]
      } : { type: "educationBlock", attrs: { kind }, content: [text(samples[kind] ?? "تطبيق على تحديد إشارة المشتقة قبل النقطة الحرجة وبعدها.")] });
      el.editor.commands.setContent({ type: "doc", content }, true);
    });
    await page.locator(".document-title-input").fill("كتالوج الصناديق الأكاديمية");
    await page.getByRole("tab", { name: "ملف", exact: true }).click();
    const source = page.waitForEvent("download");
    await page.getByRole("button", { name: "تصدير المستند كملف قابل للتحرير" }).click();
    const backup = join(output, "academic-box-catalog.mathdoc");
    await (await source).saveAs(backup);
    const exported = JSON.parse(await readFile(backup, "utf8"));
    assert.equal(exported.title, "كتالوج الصناديق الأكاديمية");
    assert.equal(exported.content.content.filter(node => node.type === "educationBlock").length, 23);
    assert.equal(exported.content.content.find(node => node.attrs?.kind === "example").content.length, 3);
    await page.getByRole("button",{name:"طباعة / PDF",exact:true}).click();
    const preview=page.getByRole("region",{name:"معاينة الطباعة"});
    await preview.getByText(/صفحة A4/).waitFor();
    const marks = await page.locator(".print-sheet .academic-block-mark").allTextContents();
    assert.ok(marks.length >= 26);
    assert.equal(new Set(marks).size, 23);
    await page.screenshot({ path: join(output, "academic-box-catalog-preview.png") });
    const sheetCount = await page.locator(".print-sheet").count();
    await preview.getByRole("button", { name: "تصدير PDF تجريبي" }).click();
    const dialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
    for (const [mode, suffix] of [["color", "color"], ["gray", "gray"], ["economy", "economy"]]) {
      await dialog.getByLabel("مظهر").selectOption(mode);
      if (mode === "economy") {
        const labels = page.locator(".print-sheet .creative-block-label");
        assert.ok(await labels.evaluateAll(nodes => nodes.every(node =>
          getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)")));
      }
      const generate = dialog.getByRole("button", { name: "إنشاء PDF" });
      await generate.click();
      const link = dialog.getByRole("link", { name: "تنزيل PDF" });
      await link.or(dialog.getByRole("alert")).first().waitFor({ timeout: 60_000 });
      assert.deepEqual(await dialog.getByRole("alert").allTextContents(), []);
      const save = page.waitForEvent("download");
      await link.click();
      const file = join(output, `academic-box-catalog-${suffix}.pdf`);
      await (await save).saveAs(file);
      const info = execFileSync("pdfinfo", [file], { encoding: "utf8" });
      assert.match(info, new RegExp(`^Pages:\\s+${sheetCount}$`, "m"));
      assert.match(execFileSync("pdfimages", ["-list", file], { encoding: "utf8" }), /image\s+2480\s+3508/);
    }
  } finally {await page.close();}
}

async function captureTable(browser) {
  const page=await browser.newPage({viewport:{width:1280,height:1000}});
  try {
    await page.goto(home);
    await page.getByRole("button",{name:"مستند فارغ",exact:true}).click();
    await page.getByRole("tab",{name:"إدراج",exact:true}).click();
    await page.getByRole("button",{name:"إدراج جدول 3×3",exact:true}).click();
    const cell=page.locator(".editor-source table td").first();
    await cell.click();
    await page.keyboard.insertText("قيمة المشتقة");
    await page.getByLabel("خلفية الخلايا",{exact:true}).fill("#dceaf5");
    await page.getByLabel("حدود الخلايا",{exact:true}).fill("#193c6b");
    await page.getByLabel("محاذاة الخلايا",{exact:true}).selectOption("center");
    assert.equal(await cell.getAttribute("data-cell-align"),"center");
    await page.getByRole("button",{name:"طباعة / PDF",exact:true}).click();
    await page.getByRole("region",{name:"معاينة الطباعة"}).getByText(/1 صفحة A4/).waitFor();
    await page.locator('.print-sheet td[data-cell-fill="#dceaf5"]').waitFor();
    await page.pdf({path:join(output,"glass-table.pdf"),preferCSSPageSize:true});
  } finally {await page.close();}
}

(async()=>{
  const browser=await engine.launch(engine===chromium && process.env.MATHPRESS_CHROMIUM ?
    {executablePath:process.env.MATHPRESS_CHROMIUM} : {});
  try {
    await verifyShortMediaPrint(browser);
    const page=await browser.newPage({viewport:{width:1280,height:1000}});
    await page.goto(home);
    await page.getByRole("button",{name:"مستند فارغ",exact:true}).click();
    const body=page.locator(".editor-source .tiptap");
    await body.locator("p").first().click();
    await page.keyboard.insertText("تمارين على المشتقة");
    const configure=async()=>{
      await page.getByRole("tab",{name:"الصفحة",exact:true}).click();
      await page.getByRole("button",{name:"هوامش مخصصة، الرأس والتذييل، الترقيم"}).click();
      return page.getByRole("dialog",{name:"إعدادات الصفحة"});
    };
    const settings=await configure();
    // The redesigned studio opens by default; expand only when collapsed.
    const furnitureSection=settings.locator('details[data-page-design="furniture"]');
    if(!(await furnitureSection.evaluate(el=>el.open))) await furnitureSection.locator("summary").click();
    await settings.getByLabel("قالب الرأس والتذييل").waitFor({state:"visible"});
    await settings.getByLabel("قالب الرأس والتذييل").selectOption("academic");
    await settings.getByLabel("وسط الرأس").fill("المراجعة النهائية");
    await settings.getByLabel("وسط التذييل").fill("الفصل الأول");
    await settings.getByLabel("النص المقابل في الرأس").fill("شعبة الرياضيات");
    await settings.getByLabel("النص المقابل في التذييل").fill("العام الدراسي");
    await settings.getByLabel("بداية ترقيم الصفحات").fill("7");
    await settings.getByLabel("نوع العلامة المائية").selectOption("text");
    await settings.getByLabel("نص العلامة المائية").fill("مراجعة");
    await settings.getByRole("button",{name:"تطبيق",exact:true}).click();
    await page.locator(".watermark-editor .page-watermark").getByText("مراجعة",{exact:true}).waitFor();
    assert.equal(await body.locator("p").first().textContent(),"تمارين على المشتقة");
    if(output && engine===chromium){
      await mkdir(output,{recursive:true});
      await page.screenshot({path:join(output,"page-studio-editor.png")});
    }
    await page.getByRole("tab",{name:"ملف",exact:true}).click();
    const download=page.waitForEvent("download");
    await page.getByRole("button",{name:"تصدير المستند كملف قابل للتحرير"}).click();
    const exported=await download;
    const data=JSON.parse(await readFile(await exported.path(),"utf8"));
    assert.equal(data.schemaVersion,6);
    assert.equal(data.pageFurniture.numberStart,7);
    assert.equal(data.pageFurniture.arabicDigits,false);
    assert.equal(data.pageFurniture.preset,"academic");
    assert.equal(data.watermark.value,"مراجعة");
    if(output && engine===chromium) await exported.saveAs(join(output,"page-studio.mathdoc"));
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({
      name:"restored-page.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))
    });
    await page.getByText("تم فتح المستند بنجاح.",{exact:true}).waitFor();
    await page.getByRole("button",{name:"طباعة / PDF",exact:true}).click();
    await page.getByRole("region",{name:"معاينة الطباعة"}).getByText(/1 صفحة A4/).waitFor();
    const printed=page.locator(".print-sheet");
    await printed.getByText("مراجعة",{exact:true}).waitFor();
    assert.equal(await printed.locator("header").getAttribute("data-furniture-preset"),"academic");
    await printed.getByText("المراجعة النهائية",{exact:true}).waitFor();
    await printed.getByText("الفصل الأول",{exact:true}).waitFor();
    await printed.getByText("شعبة الرياضيات",{exact:true}).waitFor();
    await printed.getByText("العام الدراسي",{exact:true}).waitFor();
    await printed.getByText("صفحة 7 من 7",{exact:true}).waitFor();
    if(output && engine===chromium) {
      const path=join(output,"page-studio.pdf");
      await page.pdf({path,preferCSSPageSize:true,displayHeaderFooter:false});
      assert.match(execFileSync("pdfinfo",[path],{encoding:"utf8"}),/^Pages:\s+1$/m);
      const text=execFileSync("pdftotext",[path,"-"],{encoding:"utf8"});
      assert.match(text,/\b7\b/);
      assert.doesNotMatch(text,/https?:\/\//);
    }
    await page.getByRole("region",{name:"معاينة الطباعة"}).getByText("الرأس والتذييل",{exact:true}).click();
    await printed.getByText("شعبة الرياضيات",{exact:true}).waitFor({state:"detached"});
    await printed.getByText("صفحة 7 من 7",{exact:true}).waitFor();
    await page.getByRole("region",{name:"معاينة الطباعة"}).getByText("العلامة المائية",{exact:true}).click();
    await printed.locator(".page-watermark").waitFor({state:"detached"});
    await page.getByRole("button",{name:"العودة للتحرير"}).click();
    const logo=await configure();
    await logo.getByLabel("نوع العلامة المائية").selectOption("image");
    await logo.getByLabel("صورة العلامة المائية").setInputFiles(join(__dirname,"icon-512.png"));
    await page.waitForFunction(()=>!document.querySelector('.modal .primary-action')?.disabled);
    await logo.getByRole("button",{name:"تطبيق",exact:true}).click();
    await page.locator(".watermark-editor .page-watermark img").waitFor();
    await page.getByRole("button",{name:"طباعة / PDF",exact:true}).click();
    await printed.locator(".page-watermark img").waitFor();
    await printed.locator(".page-watermark img").evaluate(image=>image.decode());
    if(output && engine===chromium) await page.pdf({path:join(output,"page-studio-logo.pdf"),preferCSSPageSize:true});
    await page.getByRole("button",{name:"العودة للتحرير"}).click();
    await page.getByRole("tab",{name:"ملف",exact:true}).click();
    const logoFile=page.waitForEvent("download");
    await page.getByRole("button",{name:"تصدير المستند كملف قابل للتحرير"}).click();
    const logoBackup=await logoFile;
    const logoData=JSON.parse(await readFile(await logoBackup.path(),"utf8"));
    assert.equal(logoData.watermark.kind,"image");
    assert.match(logoData.watermark.value,/^data:image\//);
    if(output && engine===chromium) await logoBackup.saveAs(join(output,"page-studio-logo.mathdoc"));
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({
      name:"logo-backup.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(logoData))
    });
    await page.getByText("تم فتح المستند بنجاح.",{exact:true}).waitFor();
    await page.locator(".watermark-editor .page-watermark img").evaluate(image=>image.decode());
    if(output && engine===chromium) {
      await captureCatalog(browser);
      await captureTable(browser);
    }
    console.log(engine.name(),"page chrome, watermark, MathDoc 6 and print round-trip passed");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
