const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium } = require("playwright-core");

const url = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;
const designs = [
  ["navy-gold", "أكاديمي كحلي وذهبي", "#193c6b", "#f6f1e4", "navy-gold", "gold-number", "color"],
  ["burgundy", "تحريري عنابي", "#812b49", "#fcf3f6", "asymmetric", "asymmetric", "color"],
  ["emerald", "أخضر أكاديمي", "#135643", "#eaf6ef", "side-stripe", "thin-frame", "color"],
  ["ivory", "عاجي كلاسيكي", "#745411", "#fff6e1", "ivory-gold", "luxury", "color"],
  ["economy", "اقتصادي أبيض وأسود", "#171717", "#ffffff", "formal-mono", "economy", "gray"]
];
const paragraph = text => ({ type: "paragraph", content: [{ type: "text", text }] });
const box = (kind, title, content) => ({ type: "educationBlock", attrs: { kind, title }, content });

async function downloadMathDoc(page) {
  await page.getByRole("tab", { name: "ملف", exact: true }).click();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير المستند كملف قابل للتحرير", exact: true }).click();
  return wait;
}

async function sample(browser, base, [id, title, accent, tint, header, footer, mode], academic) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } });
  try {
    const doc = structuredClone(base);
    const example = doc.content.content[0];
    const updateAppearance = node => {
      if (node.type === "educationBlock") {
        node.attrs.accent = accent;
        node.attrs.background = tint;
      }
      for (const child of node.content ?? []) updateAppearance(child);
    };
    updateAppearance(example);
    doc.content.content = [
      box("chapter", "الفصل الثالث · تطبيقات التفاضل", [paragraph("تطبيق الاشتقاق على كميات تتغير مع الزمن.")]),
      box("lesson", "المعدلات المرتبطة بالزمن", [paragraph("نربط الكميات بعلاقة ثم نشتق طرفيها بالنسبة إلى الزمن.")]),
      box("rule", "قاعدة الحل", [{
        type: "orderedList", attrs: { dir: "rtl", educationalList: "solution" },
        content: ["نعرّف المتغيرات ونكتب العلاقة.", "نشتق ثم نعوّض في اللحظة المعطاة."].map(text => ({
          type: "listItem", content: [paragraph(text)]
        }))
      }]),
      example
    ];
    Object.assign(doc, {
      id: randomUUID(), title: `المعدلات المرتبطة بالزمن — ${title}`,
      headerText: "تطبيقات التفاضل", footerText: "السادس العلمي", showPageNumbers: true,
      publishingIdentity: { name: title, accent, tint, font: "Noto Naskh Arabic" },
      pageFurniture: { preset: `studio:${header}:${footer}`, headerCenter: "المعدلات المرتبطة بالزمن", headerEnd: "الرياضيات",
        footerCenter: "الفصل الثالث", footerEnd: "", numberStart: 1, arabicDigits: false, rule: false }
    });
    if (academic) {
      doc.pageFurniture.preset = "academic-frame";
      doc.pageFurniture.academic = academic;
      doc.headerText = "الأستاذ علي حسن";
    }
    await page.goto(url);
    await page.getByRole("tab", { name: "ملف", exact: true }).click();
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({
      name: `${id}.mathdoc`, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc))
    });
    await page.locator(".editor-source .studio-shape svg").waitFor({ state: "attached" });
    const backup = await downloadMathDoc(page);
    await backup.saveAs(join(output, `publishing-${id}.mathdoc`));
    assert.equal(JSON.parse(await readFile(await backup.path(), "utf8")).pageFurniture.preset, doc.pageFurniture.preset);
    await page.getByRole("button", { name: "طباعة / PDF", exact: true }).click();
    await page.locator(`.print-sheet header[${academic ? "data-academic-band" : "data-furniture-template"}="${header}"]`).first().waitFor();
    assert.equal(await page.locator(".print-sheet-overflow").count(), 0);
    await page.getByRole("button", { name: "تصدير PDF تجريبي", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
    await dialog.getByLabel("الدقة").selectOption("150");
    await dialog.getByLabel("مظهر").selectOption(mode);
    await dialog.getByRole("button", { name: "إنشاء PDF", exact: true }).click();
    const link = dialog.getByRole("link", { name: "تنزيل PDF" });
    await link.or(dialog.getByRole("alert")).first().waitFor({ timeout: 60_000 });
    assert.deepEqual(await dialog.getByRole("alert").allTextContents(), []);
    const wait = page.waitForEvent("download");
    await link.click();
    const file = join(output, `publishing-${id}.pdf`);
    await (await wait).saveAs(file);
    const info = execFileSync("pdfinfo", [file], { encoding: "utf8" });
    assert.equal(Number(/^Pages:\s+(\d+)$/m.exec(info)?.[1]), await page.locator(".print-sheet").count());
    console.log("Published reference:", id);
    return file;
  } finally { await page.close(); }
}

(async () => {
  assert.ok(output, "Set MATHPRESS_QA_OUTPUT for publishing reference samples");
  const browser = await chromium.launch(process.env.MATHPRESS_CHROMIUM ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    await mkdir(output, { recursive: true });
    const page = await browser.newPage();
    await page.goto(url);
    await page.getByRole("button", { name: "القوالب", exact: true }).click();
    await page.getByRole("button", { name: /السلم والانزلاق/ }).click();
    await page.locator(".editor-source .studio-shape svg").waitFor({ state: "attached" });
    const base = JSON.parse(await readFile(await (await downloadMathDoc(page)).path(), "utf8"));
    await page.close();
    if (process.argv[2] !== "academic") {
      for (const design of designs) await sample(browser, base, design);
    } else {
      const { PDFDocument } = require("pdf-lib");
      const { academicFrameTemplates, academicPalettes, defaultAcademicFrame, paletteColors } = require("./academicFrame.ts");
      const paletteOrder = [0,1,2,3,4,7,5,6,0,1,2,7];
      const catalog = await PDFDocument.create();
      for (const [index, [header, template]] of academicFrameTemplates.entries()) {
        const palette = academicPalettes[paletteOrder[index]];
        const [name, accent, , tint] = palette;
        const frame = defaultAcademicFrame();
        const colors = paletteColors(palette);
        frame.header = { ...frame.header, template: header, colors };
        frame.footer = { ...frame.footer, template: header, colors };
        const file = await sample(browser, base, [
          `frame-${header}`, `${template} · ${name}`, accent, tint, header, header, paletteOrder[index] === 7 ? "gray" : "color"
        ], frame);
        const pdf = await PDFDocument.load(await readFile(file));
        const [first] = await catalog.copyPages(pdf, [0]);
        catalog.addPage(first);
      }
      assert.equal(catalog.getPageCount(), 12);
      await writeFile(join(output, "academic-frame-catalog.pdf"), await catalog.save());
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
