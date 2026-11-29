const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { readFile, mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit, devices } = require("playwright-core");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://localhost:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;
const image = "data:image/png;base64," + require("node:fs").readFileSync(join(__dirname, "icon-192.png")).toString("base64");
const source = {
  format: "mathpress", schemaVersion: 6, id: randomUUID(), title: "Interaction fixture",
  content: { type: "doc", content: [
    { type: "paragraph", content: [
      { type: "text", text: "القيمة ۲٥ وتعويض ١٢ " }, { type: "mathInline", attrs: { latex: "x+٣" } }
    ] },
    ...["rectangle", "circle", "square", "triangle"].map(kind => ({
      type: "studioShape", attrs: { kind, widthMm: 42, dimension: "٤", pointNames: "أ١,ب٢" }
    })),
    { type: "image", attrs: { src: image, widthMm: 42 } },
    { type: "graph", attrs: { spec: { xmin: -3, xmax: 3, ymin: -2, ymax: 2, equal: true, widthPct: 30,
      caption: "المخطط ﻷ", items: [{ id: "function-۱", type: "function", expr: "x", color: "#193c6b", from: "", to: "" }] } } }
  ] }
};

async function open(page, data) {
  const tab = page.getByRole("tab", { name: "ملف", exact: true });
  const picker = page.locator('input[accept^=".mathdoc"]');
  if (!await picker.count()) await tab.click();
  await picker.setInputFiles({ name: "interaction.mathdoc", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await page.waitForFunction(title => document.querySelector(".document-title-input")?.value === title, data.title);
}

async function run() {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
    await page.goto(url);
    await open(page, source);
    const root = page.locator(".editor-source .tiptap");
    const state = () => root.evaluate(element => element.editor.getJSON().content);
    const imported = await state();
    assert.match(imported[0].content[0].text, /۲٥/);
    await page.getByRole("tab", { name: "ملف", exact: true }).click();
    await page.getByRole("button", { name: "تحويل جميع الأرقام إلى الإنجليزية", exact: true }).click();
    assert.match((await state())[0].content[0].text, /25 وتعويض 12/);
    assert.equal((await state())[0].content[1].attrs.latex, "x+3");
    assert.equal((await state())[5].attrs.src, imported[5].attrs.src);
    assert.equal((await state())[6].attrs.spec.items[0].id, "function-۱");
    assert.equal((await state())[1].attrs.pointNames, "أ1,ب2");
    await root.evaluate(node => node.editor.commands.undo());
    assert.match((await state())[0].content[0].text, /۲٥/);
    await root.evaluate(node => node.editor.commands.redo());
    await root.evaluate(node => node.editor.commands.focus(1));
    await page.waitForFunction(() => document.activeElement?.matches(".editor-source .tiptap"));
    await page.keyboard.insertText("٣.۱۴ ");
    await page.waitForFunction(() => document.querySelector(".editor-source .tiptap").editor.state.doc.textContent.startsWith("3.14 "));
    await root.evaluate(el => {
      const data = new DataTransfer();
      data.setData("text/html", '<strong>المدى [٠, ۴]</strong>');
      data.setData("text/plain", "المدى [٠, ۴]");
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    });
    assert.ok((await state())[0].content.some(node => node.text === "المدى [0, 4]" && node.marks?.some(mark => mark.type === "bold")));
    await root.locator('bdi[dir="ltr"]').getByText("[0, 4]", { exact: true }).waitFor();

    const rectangle = root.locator('.studio-shape').first();
    const select = (item) => item.evaluate(dom => {
      const editor = dom.closest(".tiptap").editor;
      editor.commands.setNodeSelection(editor.view.posAtDOM(dom.parentNode, [...dom.parentNode.childNodes].indexOf(dom)));
    });
    async function drag(item, edge, dx, dy) {
      const grip = item.locator('[data-resize="' + edge + '"]');
      await grip.scrollIntoViewIfNeeded();
      const box = await grip.boundingBox();
      assert.ok(box);
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 5 });
      await page.mouse.up();
    }
    await rectangle.click();
    await rectangle.locator('[data-resize="w"]').waitFor();
    assert.equal(await rectangle.locator('[data-resize]').count(), 9);
    const beforeHeight = await rectangle.locator("svg").evaluate(svg => svg.getBoundingClientRect().height);
    await drag(rectangle, "w", -28, 0);
    let attrs = (await state())[1].attrs;
    assert.ok(attrs.widthMm > 42);
    assert.ok(Math.abs(await rectangle.locator("svg").evaluate(svg => svg.getBoundingClientRect().height) - beforeHeight) < 2);
    const width = attrs.widthMm;
    await page.getByRole("tab", { name: "عرض", exact: true }).click();
    await page.getByLabel("تكبير العرض").selectOption("1.25");
    await drag(rectangle, "s", 0, 20);
    attrs = (await state())[1].attrs;
    assert.equal(attrs.widthMm, width);
    assert.ok(attrs.heightMm > beforeHeight / 3.8);
    await page.getByLabel("تكبير العرض").selectOption("1");
    await drag(rectangle, "rotate", 25, 12);
    assert.notEqual((await state())[1].attrs.rotation, 0);
    for (const index of [1, 2, 3]) {
      const shape = root.locator(".studio-shape").nth(index);
      await select(shape);
      const before = await shape.locator("svg").boundingBox();
      await drag(shape, "sw", -28, 20);
      let next = (await state())[index + 1].attrs;
      assert.ok(next.widthMm > 42);
      assert.ok(Math.abs(next.widthMm / next.heightMm - before.width / before.height) < .04);
      assert.equal(next.dimension, "4");
      const expanded = next.widthMm;
      await drag(shape, "sw", 13, -10);
      next = (await state())[index + 1].attrs;
      assert.ok(next.widthMm < expanded);
      assert.equal(next.kind, ["circle", "square", "triangle"][index - 1]);
    }
    for (const [selector, index] of [[".studio-image", 5], [".graph-node", 6]]) {
      const item = root.locator(selector);
      await item.locator(index === 5 ? "img[src]" : ".graph-box svg").first().waitFor();
      await select(item);
      await drag(item, "sw", -24, 16);
      assert.ok((await state())[index].attrs.heightMm > 0);
    }
    const edited = (await state())[6].attrs;
    await root.evaluate(node => node.editor.commands.undo());
    assert.equal((await state())[6].attrs.heightMm, null);
    await root.evaluate(node => node.editor.commands.redo());
    assert.equal((await state())[6].attrs.heightMm, edited.heightMm);
    assert.equal((await state())[6].attrs.spec.xmin, -3);

    const tab = page.getByRole("tab", { name: "ملف", exact: true });
    if (await tab.getAttribute("aria-selected") !== "true") await tab.click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "تصدير المستند كملف قابل للتحرير" }).click();
    const backup = JSON.parse(await readFile(await (await download).path(), "utf8"));
    assert.equal(backup.schemaVersion, 6);
    const reopened = { ...backup, title: "Interaction reopened" };
    await open(page, reopened);
    assert.equal((await state())[6].attrs.heightMm, edited.heightMm);
    await page.getByRole("button", { name: "طباعة / PDF", exact: true }).click();
    const preview = page.getByRole("region", { name: "معاينة الطباعة" });
    await preview.getByText(/صفحة A4/).waitFor();
    assert.equal(await page.locator(".print-sheet .studio-resize-handle").count(), 0);
    assert.match(await page.locator(".print-sheet").first().innerText(), /3\.14/);
    await page.locator('.print-sheet bdi[dir="ltr"]').getByText("[0, 4]", { exact: true }).waitFor();
    if (output && engine === chromium) {
      await mkdir(output, { recursive: true });
      await writeFile(join(output, "interaction-reference.mathdoc"), JSON.stringify(backup, null, 2));
      await preview.getByRole("button", { name: "تصدير PDF تجريبي" }).click();
      const dialog = page.getByRole("dialog", { name: "تصدير PDF نقطي تجريبي" });
      await dialog.getByRole("button", { name: "الصفحة الحالية" }).click();
      for (const [dpi, mode] of [[300, "color"], [300, "gray"], [600, "economy"]]) {
        await dialog.getByLabel("الدقة").selectOption(String(dpi));
        await dialog.getByLabel("مظهر").selectOption(mode);
        await dialog.getByRole("button", { name: "إنشاء PDF" }).click();
        const link = dialog.getByRole("link", { name: "تنزيل PDF" });
        await link.or(dialog.getByRole("alert")).first().waitFor({ timeout: 60_000 });
        assert.deepEqual(await dialog.getByRole("alert").allTextContents(), []);
        const save = page.waitForEvent("download");
        await link.click();
        const file = join(output, `interaction-${dpi}-${mode}.pdf`);
        await (await save).saveAs(file);
        assert.match(execFileSync("pdfinfo", [file], { encoding: "utf8" }), /^Pages:\s+1$/m);
        assert.match(execFileSync("pdfimages", ["-list", file], { encoding: "utf8" }), new RegExp("\\b" + dpi + "\\s+" + dpi + "\\b"));
      }
    }
    const ipad = await browser.newPage(devices["iPad (gen 7) landscape"]);
    await ipad.goto(url);
    await open(ipad, source);
    const touchShape = ipad.locator(".editor-source .studio-shape").first();
    await touchShape.tap();
    await touchShape.locator('[data-resize="nw"]').waitFor();
    if (engine === chromium) {
      const grip = touchShape.locator('[data-resize="w"]');
      await grip.scrollIntoViewIfNeeded();
      const box = await grip.boundingBox();
      const cdp = await ipad.context().newCDPSession(ipad);
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 24, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      assert.ok(await touchShape.evaluate(el => JSON.parse(el.dataset.studioShape).widthMm > 42));
    }
    console.log(engine.name(), "numerals, eight-handle resizing, rotation, history, reopen, print and iPad interaction passed");
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
