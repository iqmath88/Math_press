const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium, webkit } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL ?? "http://127.0.0.1:4174/";

async function run() {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    // Disable the service worker only in this fault-injection suite so routing is deterministic.
    const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: true });
    const page = await context.newPage();
    const panel = page.locator("#mp-startup");
    const editor = page.locator(".editor-source .tiptap");
    const title = page.getByLabel("عنوان المستند");
    const ready = async () => { await editor.waitFor(); await panel.waitFor({ state: "hidden" }); };
    const records = () => page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open("mathpress-local", 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("documents", "readonly");
        const all = tx.objectStore("documents").getAll();
        tx.oncomplete = () => { db.close(); resolve(all.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }));
    const readReport = async () => {
      const downloading = page.waitForEvent("download");
      await page.getByRole("button", { name: "تنزيل تقرير التشخيص" }).click();
      const file = await downloading;
      const raw = await readFile(await file.path(), "utf8");
      assert.doesNotMatch(raw, /PRIVATE-DOCUMENT|PRIVATE-FAILURE/);
      return JSON.parse(raw);
    };
    const fault = async code => {
      await panel.getByRole("heading", { name: "تعذّر تشغيل MathPress" }).waitFor();
      assert.equal((await readReport()).failure, code);
    };
    await page.goto(url);
    await ready();
    await page.getByRole("button", { name: "مستند فارغ", exact: true }).click();
    await title.fill("PRIVATE-DOCUMENT");
    await editor.click();
    await page.keyboard.insertText("نص اختبار سلامة المستند");
    await page.keyboard.press("Control+s");
    await page.getByText("محفوظ محليًا", { exact:true }).waitFor();
    // Seed a migration backup alongside the active document; compare every raw record.
    await page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open("mathpress-local", 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("documents", "readwrite");
        const store = tx.objectStore("documents");
        const all = store.getAll();
        all.onsuccess = () => {
          const doc = all.result.find(r => r.title === "PRIVATE-DOCUMENT");
          store.put({id: "\u0000mathpress-backup:" + doc.id, format: "mathpress-migration-backup",
            documentId: doc.id, original: doc});
        };
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }));
    const before = await records();
    assert.ok(before.some(r => r.title === "PRIVATE-DOCUMENT"));
    assert.ok(before.some(r => r.format === "mathpress-migration-backup"));

    // A missing main module must surface even without React or its CSS.
    const failModule = route => route.abort();
    await page.route(/\/assets\/main-[^/]+\.js(?:\?.*)?$/, failModule);
    await page.reload();
    await fault("module-load");
    assert.deepEqual(await records(), before);
    await page.getByRole("button", { name: "وضع التشخيص الآمن" }).click();
    await panel.getByRole("heading", { name: "وضع التشخيص الآمن" }).waitFor();
    assert.equal(await editor.count(), 0);
    assert.equal((await readReport()).state, "recovery");
    assert.deepEqual(await records(), before);
    await page.unroute(/\/assets\/main-[^/]+\.js(?:\?.*)?$/, failModule);
    await page.getByRole("button", { name: "إعادة التشغيل العادي" }).click();
    await ready();
    assert.equal(await title.inputValue(), "PRIVATE-DOCUMENT");
    assert.deepEqual(await records(), before);

    // The shell also survives failure of the tiny bootstrap entry itself.
    const entry = await page.locator('script[type="module"][src]').getAttribute("src");
    const entryUrl = new URL(entry, url).href;
    await page.route(entryUrl, failModule);
    await page.reload();
    await fault("module-load");
    assert.deepEqual(await records(), before);
    await page.unroute(entryUrl, failModule);
    await page.reload();
    await ready();

    // A storage failure is distinct from a render crash. Fail only the first application open.
    await page.addInitScript(() => {
      const open = IDBFactory.prototype.open;
      let first = true;
      IDBFactory.prototype.open = function (...args) {
        if (first && args[0] === "mathpress-local") {
          first = false;
          throw new Error("PRIVATE-FAILURE");
        }
        return open.apply(this, args);
      };
    });
    // StrictMode is not double-mounted in the production build.
    await page.reload();
    await fault("storage-read");
    assert.deepEqual(await records(), before);

    // A React render exception before DB access must be handled by the boundary.
    const crash = await context.newPage();
    await crash.addInitScript(() => {
      Object.defineProperty(Crypto.prototype, "randomUUID", {
        configurable: true, value() { throw new Error("PRIVATE-FAILURE"); }
      });
    });
    await crash.goto(url);
    await crash.locator("#mp-startup").getByRole("heading", { name: "تعذّر تشغيل MathPress" }).waitFor();
    assert.match(await crash.locator("#mp-startup-detail").innerText(), /render-error|runtime-error/);
    assert.deepEqual(await records(), before);

    // Safe mode must not open IndexedDB or import the editor, even with an active document.
    const safePage = await context.newPage();
    await safePage.addInitScript(() => {
      window.dbOpens = 0;
      const open = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (...args) { window.dbOpens++; return open.apply(this,args); };
    });
    const safeUrl = new URL(url);
    safeUrl.searchParams.set("mp-recovery","1");
    await safePage.goto(safeUrl.href);
    await safePage.locator("#mp-startup").getByRole("heading", { name: "وضع التشخيص الآمن" }).waitFor();
    await safePage.waitForLoadState("networkidle");
    assert.equal(await safePage.evaluate(() => window.dbOpens), 0);
    assert.equal(await safePage.locator(".editor-source").count(), 0);
    assert.deepEqual(await records(), before);
    console.log(engine.name(), "startup readiness, module failure, safe mode, retry, storage failure, render crash and record preservation passed");
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
