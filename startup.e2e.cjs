const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const http = require("node:http");
const { chromium, webkit } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const upstream = new URL(process.env.MATHPRESS_QA_URL ?? "http://127.0.0.1:4174/");

// Fail real HTTP asset requests at the server rather than page.route(), which can
// miss cached module responses or service-worker requests in WebKit.
// Every response is non-cacheable; SW registration is prevented on this isolated
// test origin only. Normal offline/PWA behavior is exercised by its own suite.
async function faultServer() {
  let blocked = null;
  let hits = 0;
  let generation = 0;
  const server = http.createServer(async (request, response) => {
    try {
      const target = new URL(request.url, upstream);
      // WebKit can retain ES modules in its memory cache even on reload and
      // with no-store. Namespace each document's built asset graph by path,
      // while keeping the page origin (and IndexedDB) unchanged. Relative
      // imports, styles and fonts retain the same hierarchy.
      target.pathname = target.pathname.replace(/\/assets\/qa-\d+\//, "/assets/");
      response.setHeader("Cache-Control", "no-store, max-age=0");
      if (target.pathname.endsWith("/sw.js") || (blocked && blocked(target.pathname))) {
        if (!target.pathname.endsWith("/sw.js")) hits++;
        response.writeHead(404, { "Content-Type": "text/plain" });
        response.end("QA: asset missing");
        return;
      }
      const fetched = await fetch(target, { cache: "no-store" });
      // Forward the real production output, not a mock bootstrap or editor.
      const type = fetched.headers.get("content-type") || "application/octet-stream";
      response.writeHead(fetched.status, { "Content-Type": type });
      if (type.includes("text/html")) {
        const html = await fetched.text();
        response.end(html.replaceAll("./assets/", "./assets/qa-" + (++generation) + "/"));
      } else {
        response.end(Buffer.from(await fetched.arrayBuffer()));
      }
    } catch {
      response.writeHead(502);
      response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const local = new URL(upstream);
  local.protocol = "http:";
  local.hostname = "127.0.0.1";
  local.port = String(server.address().port);
  return {
    url: local.href,
    block(predicate) { blocked = predicate; hits = 0; },
    hits: () => hits,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

async function run() {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  let server;
  try {
    server = await faultServer();
    const url = server.url;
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
      try {
        await panel.getByRole("heading", { name: "تعذّر تشغيل MathPress" }).waitFor();
      } catch (error) {
        console.error("Startup fault diagnostic:", { code, blockedRequests: server.hits(),
          panel: await panel.innerText().catch(() => "unavailable"),
          panelVisible: await panel.isVisible().catch(() => false) });
        throw error;
      }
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
    server.block(path => /\/assets\/main-[^/]+\.js$/.test(path));
    await page.reload();
    await fault("module-load");
    assert.ok(server.hits() > 0, "the missing asset was actually requested");
    assert.deepEqual(await records(), before);
    await page.getByRole("button", { name: "وضع التشخيص الآمن" }).click();
    await panel.getByRole("heading", { name: "وضع التشخيص الآمن" }).waitFor();
    assert.equal(await editor.count(), 0);
    assert.equal((await readReport()).state, "recovery");
    assert.deepEqual(await records(), before);
    server.block(null);
    await page.getByRole("button", { name: "إعادة التشغيل العادي" }).click();
    await ready();
    assert.equal(await title.inputValue(), "PRIVATE-DOCUMENT");
    assert.deepEqual(await records(), before);

    // The shell also survives failure of the tiny bootstrap entry itself.
    const entry = await page.locator('script[type="module"][src]').getAttribute("src");
    const entryName = new URL(entry, url).pathname.split("/").pop();
    server.block(path => path.endsWith("/" + entryName));
    await page.reload();
    await fault("module-load");
    assert.ok(server.hits() > 0, "the missing asset was actually requested");
    assert.deepEqual(await records(), before);
    server.block(null);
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
  } finally {
    await browser.close();
    if (server) await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
