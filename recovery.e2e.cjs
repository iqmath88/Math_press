const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright-core");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL ?? "http://127.0.0.1:4174/";

async function test() {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const readRecords = tab => tab.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open("mathpress-local", 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("documents");
        const all = tx.objectStore("documents").getAll();
        tx.oncomplete = () => { db.close(); resolve(all.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }));
    const title = tab => tab.getByLabel("عنوان المستند");
    const root = tab => tab.locator(".editor-source .tiptap");
    const waitSaved = tab => tab.getByText("محفوظ محليًا", { exact: true }).waitFor();

    await page.goto(url);
    await root(page).waitFor();
    assert.equal((await readRecords(page)).length, 0);
    await page.reload();
    await root(page).waitFor();
    assert.equal((await readRecords(page)).length, 0);

    const text = "اختبار الاسترداد العربي ";
    await page.getByRole("button", { name: "مستند فارغ", exact: true }).click();
    await title(page).fill("مراجعة جبر");
    await root(page).click();
    await page.keyboard.insertText(text + "$x^2");
    await page.keyboard.press("$");
    await page.keyboard.press("Control+s");
    await waitSaved(page);
    const before = (await readRecords(page)).find(record => record.format === "mathpress");
    assert.equal(before.title, "مراجعة جبر");
    assert.equal(await page.locator(".last-saved-time").getAttribute("datetime"), before.updatedAt);
    await page.reload();
    await root(page).getByText(text.trim()).waitFor();
    await root(page).locator('math-field').waitFor();
    assert.equal(await title(page).inputValue(), before.title);
    assert.equal(await page.locator(".last-saved-time").getAttribute("datetime"), before.updatedAt);
    assert.equal((await readRecords(page)).filter(record => record.format === "mathpress").length, 1);

    // An unaccepted MathLive draft is recoverable without replacing the committed equation.
    const field = root(page).locator("math-field");
    await field.click();
    await field.evaluate(field => { field.position = field.lastOffset; });
    await page.keyboard.type("+1");
    await page.getByText("مسودة معادلة قابلة للاسترداد", { exact: true }).waitFor();
    const checkpoint = await readRecords(page);
    assert.deepEqual(checkpoint.find(record => record.id === before.id), before);
    const journal = checkpoint.find(record => record.format === "mathpress-recovery");
    assert.match(JSON.stringify(journal.document.content), /x\^2\+1/);
    await page.reload();
    await page.getByText(/مسودة قابلة للاسترداد · مراجعة جبر/).waitFor();
    await page.getByRole("button", { name: "استعادة التقدم", exact: true }).click();
    await waitSaved(page);
    await page.waitForFunction(() => document.querySelector(".editor-source math-field")?.value === "x^2+1");
    assert.equal((await readRecords(page)).some(record => record.format === "mathpress-recovery"), false);

    // A quota-like failure must not report success or replace the committed record.
    const stable = (await readRecords(page)).find(record => record.id === before.id);
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (record, ...args) {
        if (record.format === "mathpress") throw new DOMException("Simulated quota", "QuotaExceededError");
        return put.call(this, record, ...args);
      };
      window.restorePut = () => { IDBObjectStore.prototype.put = put; };
    });
    await title(page).fill("تعديل بعد امتلاء التخزين");
    await page.keyboard.press("Control+s");
    await page.getByText("مشكلة في الحفظ", { exact: true }).waitFor();
    assert.deepEqual((await readRecords(page)).find(record => record.id === before.id), stable);
    await page.evaluate(() => window.restorePut());
    await page.keyboard.press("Control+s");
    await waitSaved(page);

    // Input remains faster than the idle debounce, so a periodic save must commit.
    const start = Date.now();
    let progress = false;
    while (Date.now() - start < 5500 && !progress) {
      await title(page).press("End");
      await page.keyboard.type("1");
      await new Promise(resolve => setTimeout(resolve, 300));
      progress = (await readRecords(page)).some(record => record.id === before.id && record.title.endsWith("1"));
    }
    assert.ok(progress, "continuous edits reached IndexedDB before input stopped");
    await page.keyboard.press("Control+s");
    await waitSaved(page);

    const other = await context.newPage();
    await other.goto(url);
    await waitSaved(other);
    await title(page).fill("المراجعة الأحدث");
    await page.keyboard.press("Meta+s");
    await waitSaved(page);
    await title(other).fill("مراجعة متعارضة");
    await other.keyboard.press("Control+s");
    await other.getByText("مشكلة في الحفظ", { exact: true }).waitFor();
    assert.equal((await readRecords(page)).find(record => record.id === before.id).title, "المراجعة الأحدث");

    await page.reload();
    await waitSaved(page);
    assert.equal(await title(page).inputValue(), "المراجعة الأحدث");
    await title(page).fill("آخر تعديل قبل فتح نسخة");
    await page.getByRole("tab", { name: "ملف" }).click();
    await page.getByRole("button", { name: "حفظ نسخة مستقلة" }).click();
    await page.waitForFunction(() => document.querySelector(".document-title-input")?.value.endsWith("(نسخة)"));
    await waitSaved(page);
    const copies = (await readRecords(page)).filter(record => record.format === "mathpress");
    assert.equal(copies.length, 2);
    assert.equal(copies.find(record => record.id === before.id).title, "آخر تعديل قبل فتح نسخة");
    assert.deepEqual(copies[0].content, copies[1].content);

    console.log(engine.name(), "active restore, math draft recovery, quota recovery, continuous saves, revision conflicts, manual save and empty boot passed");
  } finally { await browser.close(); }
}
test().catch(error => { console.error(error); process.exitCode = 1; });
