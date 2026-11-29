const assert = require("node:assert/strict");
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const JSZip = require("jszip");
const { chromium, webkit } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const output = process.env.MATHPRESS_QA_OUTPUT;
const base = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const m = "http://schemas.openxmlformats.org/officeDocument/2006/math";

async function worksheet() {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>');
  const rel = "http://schemas.openxmlformats.org/package/2006/relationships";
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
  zip.file("_rels/.rels", `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${office}officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/_rels/document.xml.rels", `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${office}numbering" Target="numbering.xml"/></Relationships>`);
  zip.file("word/numbering.xml", `<w:numbering xmlns:w="${w}"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`);
  const list = "<w:numPr><w:numId w:val=\"1\"/></w:numPr><w:bidi/>";
  zip.file("word/document.xml", `<w:document xmlns:w="${w}" xmlns:m="${m}"><w:body>
  <w:p><w:pPr><w:bidi/></w:pPr><w:r><w:t xml:space="preserve">مراجعة الكسور ١ — قارن </w:t></w:r>
  <m:oMath><m:f><m:num><m:r><m:t>١</m:t></m:r></m:num><m:den><m:r><m:t>٢</m:t></m:r></m:den></m:f></m:oMath>
  <w:r><w:t xml:space="preserve"> بنصف الواحد.</w:t></w:r></w:p>
  <w:p><w:pPr>${list}</w:pPr><w:r><w:t>السؤال الأول</w:t></w:r></w:p>
  <w:p><w:pPr><w:pageBreakBefore/>${list}</w:pPr><w:r><w:t>السؤال الثاني</w:t></w:r></w:p>
  <w:tbl><w:tr><w:tc><w:p><w:r><w:t>النتيجة</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>صحيح</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
  <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:left="1021" w:bottom="1134" w:right="1021"/></w:sectPr>
  </w:body></w:document>`);
  return zip.generateAsync({ type: "nodebuffer" });
}

(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    const docx = await worksheet();
    if (output) await mkdir(output, { recursive: true });
    await page.goto(base);
    await page.getByRole("tab", { name: "ملف", exact: true }).click();
    await page.locator('input[accept*=".docx"]').setInputFiles({
      name: "mathpress-arabic-worksheet.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: docx
    });
    const report = page.getByRole("dialog", { name: "تقرير الاستيراد" });
    await report.getByRole("button", { name: "متابعة" }).click();
    const root = page.locator(".editor-source .tiptap");
    await root.locator(".math-inline").waitFor();
    const imported = await root.evaluate(element => element.editor.getJSON().content);
    assert.deepEqual(imported.map(node => node.type), ["paragraph", "bulletList", "pageBreak", "bulletList", "table", "paragraph"]);
    assert.equal(imported[0].content[1].attrs.latex, "\\frac{1}{2}");
    assert.equal(imported[1].attrs.dir, "rtl");
    assert.match(imported[0].content[0].text, /1/);
    await page.getByRole("tab", { name: "ملف", exact: true }).click();
    const exported = page.waitForEvent("download");
    await page.getByRole("button", { name: "تصدير المستند كملف قابل للتحرير" }).click();
    const backup = JSON.parse(await readFile(await (await exported).path(), "utf8"));
    assert.equal(backup.content.content[2].type, "pageBreak");
    const reopenedTitle = "نسخة مستوردة محفوظة";
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({
      name: "restored-worksheet.mathdoc", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...backup, title: reopenedTitle }))
    });
    await page.waitForFunction(title => document.querySelector(".document-title-input")?.value === title, reopenedTitle);
    assert.deepEqual(await root.evaluate(element => element.editor.getJSON().content), imported);
    await page.getByRole("button", { name: "طباعة / PDF", exact: true }).click();
    await page.getByRole("region", { name: "معاينة الطباعة" }).getByText("2 صفحة A4", { exact: true }).waitFor();
    assert.match(await page.locator(".print-sheet").first().innerText(), /السؤال الأول/);
    assert.match(await page.locator(".print-sheet").last().innerText(), /السؤال الثاني/);
    if (output && engine === chromium) {
      await writeFile(join(output, "mathpress-arabic-worksheet.docx"), docx);
      await writeFile(join(output, "mathpress-arabic-worksheet.mathdoc"), JSON.stringify(backup, null, 2));
      await page.screenshot({ path: join(output, "rc-word-import.png") });
    }
    console.log(engine.name(), "DOCX → editable MathDoc → two-page A4 preview passed");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
