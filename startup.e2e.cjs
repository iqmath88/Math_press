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

    // Recovery center: seed test-only draft, original image, lost image and future-format record.
    const imageId = "mathpress-asset:11111111-1111-4111-8111-111111111111";
    const missingId = "mathpress-asset:22222222-2222-4222-8222-222222222222";
    const imageBytes = Array.from(await readFile(require("node:path").join(__dirname, "icon-192.png")));
    await page.evaluate(async ({imageId, missingId, imageBytes}) => {
      const open = (name, store, keyPath) => new Promise((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(store, keyPath ? {keyPath} : undefined);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const assets = await open("mathpress-assets", "images");
      await new Promise((resolve, reject) => {
        const tx = assets.transaction("images", "readwrite");
        tx.objectStore("images").put({type:"image/png", bytes:Uint8Array.from(imageBytes).buffer, width:192}, imageId);
        tx.oncomplete = resolve; tx.onabort = () => reject(tx.error);
      }); assets.close();
      const db = await open("mathpress-local","documents","id");
      await new Promise((resolve, reject) => {
        const tx = db.transaction("documents","readwrite"), store = tx.objectStore("documents");
        const request = store.getAll();
        request.onsuccess = () => {
          const existing = request.result.find(x => x.title === "PRIVATE-DOCUMENT");
          const draft = { ...existing, title: "مسودة اختبار الاسترداد", schemaVersion:6,
            content: {type:"doc", content:[{type:"paragraph",content:[{type:"text",text:"معادلة محفوظة"}]},
              {type:"image",attrs:{src:imageId}}]} };
          store.put({id:"\u0000mathpress-recovery:"+existing.id, format:"mathpress-recovery", base:existing.updatedAt,
            writer:"qa-writer", document:draft});
          store.put({...draft, id:"qa-lost-image", title:"مستند صورة مفقودة",content:{type:"doc",content:[{type:"image",attrs:{src:missingId}}]}});
          store.put({id:"qa-future",format:"mathpress",schemaVersion:99,title:"مستند إصدار مستقبلي",content:{type:"doc",content:[]}});
        };
        tx.oncomplete = resolve; tx.onabort = () => reject(tx.error);
      }); db.close();
    }, {imageId,missingId,imageBytes});
    const centerBefore = await records();
    const assetRecord = tab => tab.evaluate(id => new Promise((resolve,reject) => {
      const request = indexedDB.open("mathpress-assets");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction("images","readonly"), get = tx.objectStore("images").get(id);
        tx.oncomplete = () => { const item = get.result; db.close(); resolve({...item,bytes:Array.from(new Uint8Array(item.bytes))}); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }), imageId);
    const assetBefore = await assetRecord(page);
    server.block(path => /\/assets\/main-[^/]+\.js$/.test(path));
    // Assert no write or schema-change method can run from the actual recovery UI.
    await safePage.evaluate(() => {
      window.recoveryWrites = 0;
      const tx = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (names, mode, ...args) {
        if (mode && mode !== "readonly") { window.recoveryWrites++; throw new Error("write attempt"); }
        return tx.call(this, names, mode, ...args);
      };
      for (const name of ["put","add","delete","clear"]) IDBObjectStore.prototype[name] = function() {
        window.recoveryWrites++; throw new Error("write attempt");
      };
      IDBDatabase.prototype.createObjectStore = function() { window.recoveryWrites++; throw new Error("schema change"); };
      IDBFactory.prototype.deleteDatabase = function() { window.recoveryWrites++; throw new Error("delete attempt"); };
    });
    await safePage.getByRole("button",{name:"فتح مركز الاسترداد"}).click();
    const center = safePage.getByRole("region",{name:"مركز استرداد المستندات"});
    await center.getByText("السجلات المتاحة للاسترداد: 5", {exact:true}).waitFor();
    const downloadItem = async name => {
      const event = safePage.waitForEvent("download");
      await center.getByRole("button",{name,exact:true}).click();
      const saved = await event;
      return {file: saved, data: JSON.parse(await readFile(await saved.path(),"utf8"))};
    };
    const savedEvent = safePage.waitForEvent("download");
    await center.locator("article").filter({hasText:"مستند محفوظ"}).getByRole("button",{name:"تنزيل MathDoc: PRIVATE-DOCUMENT",exact:true}).click();
    const savedDoc = {data:JSON.parse(await readFile(await (await savedEvent).path(),"utf8"))};
    assert.equal(savedDoc.data.title,"PRIVATE-DOCUMENT");
    const draftFile = await downloadItem("تنزيل MathDoc: مسودة اختبار الاسترداد");
    assert.equal(draftFile.data.content.content[1].attrs.src, "data:image/png;base64,"+Buffer.from(imageBytes).toString("base64"));
    const backup = await center.locator("article").filter({hasText:"نسخة قبل الترقية"}).getByRole("button",{name:"تنزيل نسخة خام: PRIVATE-DOCUMENT"});
    const backupDownload = safePage.waitForEvent("download");
    await backup.click();
    const backupPayload = JSON.parse(await readFile(await (await backupDownload).path(),"utf8"));
    assert.equal(backupPayload.record.format,"mathpress-migration-backup");
    const rawDraft = await downloadItem("تنزيل نسخة خام: مسودة اختبار الاسترداد");
    assert.equal(rawDraft.data.record.writer,"qa-writer");
    assert.equal(rawDraft.data.record.document.content.content[1].attrs.src,imageId);
    assert.equal(rawDraft.data.assets[imageId].original,draftFile.data.content.content[1].attrs.src);
    await center.getByRole("button",{name:"تنزيل MathDoc: مستند صورة مفقودة"}).click();
    await center.getByRole("status").getByText(/تعذّر العثور على أصل صورة محلية/).waitFor();
    const rawLost = await downloadItem("تنزيل نسخة خام: مستند صورة مفقودة");
    assert.deepEqual(rawLost.data.missingAssets,[missingId]);
    assert.equal(await center.getByRole("button",{name:"تنزيل MathDoc: مستند إصدار مستقبلي"}).count(),0);
    const unknown = await downloadItem("تنزيل نسخة خام: مستند إصدار مستقبلي");
    assert.equal(unknown.data.record.schemaVersion,99);
    const archiveEvent = safePage.waitForEvent("download");
    await center.getByRole("button",{name:"تنزيل نسخة احتياطية للمكتبة"}).click();
    const archiveFile = await archiveEvent;
    const archiveBuffer = await readFile(await archiveFile.path());
    const envelope = JSON.parse(archiveBuffer.toString());
    assert.equal(envelope.format,"mathpress-library-backup");
    assert.equal(require("node:crypto").createHash("sha256").update(envelope.payload).digest("hex"),envelope.sha256);
    const archive = JSON.parse(envelope.payload);
    assert.equal(archive.records.length,5);
    assert.equal(archive.assets[imageId].original,draftFile.data.content.content[1].attrs.src);
    assert.deepEqual(archive.missingAssets,[missingId]);
    assert.ok(archive.records.some(x=>x.record.schemaVersion===99));
    await center.getByRole("searchbox").fill("مسودة اختبار");
    assert.equal(await center.locator("article").count(),1);
    await center.getByRole("searchbox").clear();
    assert.equal(await safePage.evaluate(()=>window.recoveryWrites),0);
    assert.equal(await safePage.locator(".editor-source").count(),0);
    assert.equal(server.hits(),0, "recovery center never requested the editor");
    assert.deepEqual(await records(),centerBefore);
    assert.deepEqual(await assetRecord(page),assetBefore);
    server.block(null);

    // A fresh browser profile must not acquire a DB as a side effect of inspection.
    const emptyContext = await browser.newContext({serviceWorkers:"block"});
    const emptyPage = await emptyContext.newPage();
    await emptyPage.goto(safeUrl.href);
    await emptyPage.getByRole("button",{name:"فتح مركز الاسترداد"}).click();
    await emptyPage.getByText("لا توجد مستندات محفوظة في هذا المتصفح.", {exact:true}).waitFor();
    const absent = await emptyPage.evaluate(() => new Promise((resolve,reject) => {
      const request = indexedDB.open("mathpress-local");
      let created = false;
      request.onupgradeneeded = () => { created = true; request.transaction.abort(); };
      request.onerror = () => resolve(created);
      request.onsuccess = () => { request.result.close(); resolve(false); };
      request.onblocked = () => reject(new Error("blocked"));
    }));
    assert.equal(absent,true);
    await emptyContext.close();

    // The normal importer accepts the portable draft as a separate document.
    const importPage = await context.newPage();
    await importPage.goto(url);
    await importPage.locator(".editor-source .tiptap").waitFor();
    await importPage.getByRole("tab",{name:"ملف"}).click();
    if (!await importPage.locator(".library-panel").isVisible()) await importPage.getByRole("button",{name:"المستندات المحفوظة على هذا الجهاز"}).click();
    const libraryBackup = importPage.locator("fieldset[aria-label=\"النسخ الاحتياطي والاستعادة\"]");
    const fileInput = libraryBackup.locator('input[type=file]');
    const restoreButton = libraryBackup.getByRole("button",{name:"استعادة المستندات الصالحة كنسخ جديدة"});
    const restoreBefore = await records();
    const setArchive = buffer => fileInput.setInputFiles({name:"test.mathbackup",mimeType:"application/json",buffer});
    await setArchive(Buffer.from(JSON.stringify({...envelope,payload:envelope.payload+" "})));
    await libraryBackup.getByRole("status").getByText(/تعذّرت العملية/).waitFor();
    assert.deepEqual(await records(),restoreBefore);
    await setArchive(archiveBuffer);
    await libraryBackup.getByText(/صالحة للاستعادة: /).waitFor();
    assert.equal(await restoreButton.isEnabled(),true);
    await libraryBackup.getByRole("button",{name:"إلغاء الاستعادة"}).click();
    assert.deepEqual(await records(),restoreBefore);
    await setArchive(archiveBuffer);
    await restoreButton.waitFor();
    // Fail the second add in the transaction. The first pending add must roll back.
    await importPage.evaluate(()=>{
      const add=IDBObjectStore.prototype.add;
      let count=0;
      IDBObjectStore.prototype.add=function(...args){
        if(this.name==="documents" && ++count===2) throw new Error("QA rollback");
        return add.apply(this,args);
      };
      window.undoAddFault=()=>{IDBObjectStore.prototype.add=add;};
    });
    await restoreButton.click();
    await libraryBackup.getByRole("status").getByText(/تعذّرت العملية/).waitFor();
    assert.deepEqual(await records(),restoreBefore);
    await importPage.evaluate(()=>window.undoAddFault());
    await restoreButton.click();
    await libraryBackup.getByRole("status").getByText(/تمت استعادة/).waitFor();
    const batch = await records();
    for(const original of restoreBefore) assert.deepEqual(batch.find(x=>x.id===original.id),original);
    const restored = batch.filter(x=>!restoreBefore.some(y=>y.id===x.id));
    assert.ok(restored.length>=2);
    const restoredDraft = restored.find(x=>x.title==="مسودة اختبار الاسترداد (نسخة مستعادة)");
    assert.equal(restoredDraft.content.content[1].attrs.src,draftFile.data.content.content[1].attrs.src);
    assert.equal(await importPage.getByLabel("عنوان المستند").inputValue(),"PRIVATE-DOCUMENT");
    assert.deepEqual(await assetRecord(page),assetBefore);
    await importPage.getByRole("region",{name:"مكتبة المستندات"}).getByRole("button",{name:"إغلاق",exact:true}).click();
    console.log(engine.name(),"bulk archive checksum, cancel, injected rollback, non-overwrite restore passed");
    await importPage.locator('input[accept^=".mathdoc,.json"]').setInputFiles({
      name:"recovered.mathdoc",mimeType:"application/json",buffer:await readFile(await draftFile.file.path())
    });
    await importPage.getByLabel("عنوان المستند").waitFor();
    await importPage.waitForFunction(() => document.querySelector('input[aria-label="عنوان المستند"]')?.value === "مسودة اختبار الاسترداد");
    await importPage.keyboard.press("Control+s");
    await importPage.getByText("محفوظ محليًا",{exact:true}).waitFor();
    const afterImport = await records();
    const source = centerBefore.find(x=>x.title==="PRIVATE-DOCUMENT");
    assert.deepEqual(afterImport.find(x=>x.id===source.id),source);
    assert.ok(afterImport.some(x=>x.title==="مسودة اختبار الاسترداد" && x.id!==source.id));
    console.log(engine.name(), "read-only recovery center, original image, draft, raw backup, missing image, empty DB and separate import passed");
  } finally {
    await browser.close();
    if (server) await server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
