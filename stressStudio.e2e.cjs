const assert = require("node:assert/strict");
const {randomUUID} = require("node:crypto");
const {readFileSync,writeFileSync,mkdirSync} = require("node:fs");
const {join} = require("node:path");
const {chromium,webkit} = require("playwright-core");
const {PDFDocument} = require("pdf-lib");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const sizes = (process.env.MATHPRESS_STRESS_PAGES || "10,50,100,200").split(",").map(Number);
assert.ok(sizes.every(n=>[10,50,100,200].includes(n)));
const url = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const image = "data:image/png;base64," + readFileSync(join(__dirname,"icon-192.png")).toString("base64");
const token = n => "STRESS-PAGE-"+String(n).padStart(3,"0");
const formula = n => String.raw`\frac{x^{2}+${n}}{3}=\sqrt{y}`;
const text = value=>({type:"text",text:value});
const para = content=>({type:"paragraph",content});
function fixture(n) {
  return {format:"mathpress",schemaVersion:5,id:randomUUID(),title:"Stress "+n,language:"ar",direction:"rtl",
    page:{size:"A4",orientation:"portrait",marginsMm:{top:20,right:20,bottom:20,left:20}},
    headerText:"STRESS HEADER",footerText:"STRESS FOOTER",showPageNumbers:true,background:null,
    updatedAt:new Date().toISOString(),content:{type:"doc",content:Array.from({length:n},(_,i)=>[
      ...(i?[{type:"pageBreak"}]:[]),
      para([text(token(i+1)+" مثال رياضي — للصف السادس العلمي")]),
      para([text("الحل: "),{type:"mathInline",attrs:{latex:formula(i+1)}}]),
      para([text("نص عربي مع تنسيق رياضي وتعليمي لاختبار سلامة المستند.")]),
      ...(i%10===0?[{type:"image",attrs:{src:image,width:"80"}}]:[])
    ]).flat()}};
}
const wait = {timeout:Number(process.env.MATHPRESS_STRESS_TIMEOUT || 180000)};
const source = ".editor-source .tiptap";
async function stored(page,title) {
  return page.evaluate(title=>new Promise((resolve,reject)=>{
    const req=indexedDB.open("mathpress-local",1);
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("documents","readonly"),get=tx.objectStore("documents").getAll();
      tx.oncomplete=()=>{db.close();resolve(get.result.find(r=>r.title===title));};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  }),title);
}
async function waitSaved(page,title) {
  await page.waitForFunction(title=>new Promise(resolve=>{
    const req=indexedDB.open("mathpress-local",1);
    req.onerror=()=>resolve(false);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("documents","readonly"),get=tx.objectStore("documents").getAll();
      tx.oncomplete=()=>{db.close();resolve(get.result.some(r=>r.title===title));};
      tx.onabort=()=>{db.close();resolve(false);};
    };
  }),title,wait);
  await page.getByText("محفوظ محليًا",{exact:true}).waitFor(wait);
}
async function measure(browser,n) {
  // A clean, test-only storage origin/profile for each workload.
  const context=await browser.newContext({viewport:{width:1080,height:810},hasTouch:true,acceptDownloads:true,serviceWorkers:"block"});
  let page=await context.newPage();
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const metrics={pages:n,mathNodes:n,imageNodes:Math.ceil(n/10),engine:engine.name(),browser:browser.version(),viewport:"1080x810 touch emulation",status:"running"};
  let cdp,sampler;
  const stage=name=>console.log(engine.name(),n,name);
  let peakHeap=0;
  try {
    stage("start");
    await page.goto(url);
    await page.locator(source).waitFor(wait);
    if(engine===chromium){
      cdp=await context.newCDPSession(page);
      const sample=async()=>{try{peakHeap=Math.max(peakHeap,(await cdp.send("Runtime.getHeapUsage")).usedSize);}catch{}};
      await sample();sampler=setInterval(sample,500);
    }
    await page.getByRole("tab",{name:"ملف",exact:true}).click();
    const start=performance.now();
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({name:"stress.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture(n)))});
    await page.waitForFunction(({n,title})=>{
      const el=document.querySelector(".editor-source .tiptap");
      return document.querySelector(".document-title-input")?.value===title && el?.querySelectorAll("math-field").length===n;
    },{n,title:"Stress "+n},wait);
    await page.evaluate(()=>document.fonts.ready);
    stage("imported");
    metrics.importMs=Math.round(performance.now()-start);
    await waitSaved(page,"Stress "+n);
    metrics.importAndSaveMs=Math.round(performance.now()-start);
    let doc=await stored(page,"Stress "+n);
    const images=doc.content.content.filter(x=>x.type==="image");
    assert.equal(images.length,Math.ceil(n/10));
    assert.equal(new Set(images.map(x=>x.attrs.src)).size,1,"identical image data shares one asset per import");
    assert.match(images[0].attrs.src,/^mathpress-asset:/);
    const contentBefore=doc.content;
    const assetBefore=await page.evaluate(id=>new Promise((resolve,reject)=>{
      const req=indexedDB.open("mathpress-assets");
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction("images"),get=tx.objectStore("images").get(id);
        tx.oncomplete=()=>{db.close();resolve(Array.from(new Uint8Array(get.result.bytes)));};
        tx.onabort=()=>{db.close();reject(tx.error);};
      };req.onerror=()=>reject(req.error);
    }),images[0].attrs.src);
    assert.deepEqual(Buffer.from(assetBefore),readFileSync(join(__dirname,"icon-192.png")));
    // Write failure must preserve the complete previous document. Retry from
    // the live editor, then discard the page and verify the saved replacement.
    const title=page.getByLabel("عنوان المستند");
    if(n===50){
      await page.evaluate(()=>{
        const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(...args){
          if(this.name==="documents")throw new DOMException("QA storage full","QuotaExceededError");
          return put.apply(this,args);
        };
        window.restorePut=()=>{IDBObjectStore.prototype.put=put;};
      });
      await title.fill("Failed stress "+n);
      await page.getByText(/تعذر حفظ «Failed stress/).waitFor(wait);
      assert.deepEqual(await stored(page,"Stress "+n),doc);
      assert.equal(await stored(page,"Failed stress "+n),undefined);
      await page.evaluate(()=>window.restorePut());
    }
    const saveStart=performance.now();
    await title.fill("Saved stress "+n);
    await page.locator(source).evaluate(el=>{
      const editor=el.editor;
      editor.commands.insertContentAt(editor.state.doc.firstChild.nodeSize-1," تحرير محفوظ");
    });
    await waitSaved(page,"Saved stress "+n);
    stage("autosaved");
    metrics.autosaveMs=Math.round(performance.now()-saveStart);
    const saved=await stored(page,"Saved stress "+n);
    assert.equal(saved.id,doc.id);
    assert.match(saved.content.content[0].content.map(x=>x.text||"").join(""),/تحرير محفوظ/);
    assert.deepEqual(saved.content.content.slice(1),contentBefore.content.slice(1));
    const reopen=performance.now();
    await page.reload();
    await page.waitForFunction(({n,title})=>document.querySelector(".document-title-input")?.value===title &&
      document.querySelectorAll(".editor-source math-field").length===n,{n,title:"Saved stress "+n},wait);
    metrics.reloadMs=Math.round(performance.now()-reopen);
    assert.deepEqual(await stored(page,"Saved stress "+n),saved);
    const editorMath=await page.locator(".editor-source .math-node[data-latex]").evaluateAll(nodes=>nodes.map(node=>node.dataset.latex));
    assert.deepEqual(editorMath,Array.from({length:n},(_,i)=>formula(i+1)));
    // Preview must cover every logical page, including every equation and image.
    const previewStart=performance.now();
    await page.getByRole("button",{name:"طباعة / PDF",exact:true}).click();
    const preview=page.getByRole("region",{name:"معاينة الطباعة"});
    await preview.getByText(n+" صفحة A4",{exact:true}).waitFor(wait);
    stage("preview ready");
    metrics.previewMs=Math.round(performance.now()-previewStart);
    const sheets=page.locator(".print-sheet");
    assert.equal(await sheets.count(),n);
    assert.deepEqual((await sheets.allTextContents()).map(t=>t.match(/STRESS-PAGE-\d{3}/)?.[0]),Array.from({length:n},(_,i)=>token(i+1)));
    assert.equal(await page.locator(".print-sheet math-field").count(),n);
    assert.equal(await page.locator(".print-sheet .math-node[data-latex]").count(),n);
    assert.equal(await page.locator(".print-sheet img").count(),images.length);
    await page.waitForFunction(()=>[...document.querySelectorAll(".print-sheet img")].every(img=>img.complete&&img.naturalWidth>0),null,wait);
    await preview.getByRole("button",{name:"تصدير PDF تجريبي"}).click();
    const dialog=page.getByRole("dialog",{name:"تصدير PDF نقطي تجريبي"});
    await dialog.locator("select").first().selectOption("150");
    if(n===200){
      await dialog.getByRole("button",{name:"إنشاء PDF"}).click();
      await dialog.getByRole("button",{name:"إلغاء التصدير"}).click();
      await dialog.getByText("أُلغي التصدير.",{exact:true}).waitFor(wait);
      assert.equal(await dialog.getByRole("link",{name:"تنزيل PDF"}).count(),0);
      assert.equal(await page.locator('iframe[data-mathpress-print-stage]').count(),0,"staging frame must be released");
      metrics.cancelled=true;
    }
    const first=n<=50?1:n-2;
    await dialog.locator("input[type=number]").first().fill(String(first));
    await dialog.locator("input[type=number]").nth(1).fill(String(n));
    stage("PDF export");
    const pdfStart=performance.now();
    await dialog.getByRole("button",{name:"إنشاء PDF"}).click();
    const link=dialog.getByRole("link",{name:"تنزيل PDF"});
    await link.or(dialog.getByRole("alert")).first().waitFor({timeout:300000});
    assert.deepEqual(await dialog.getByRole("alert").allTextContents(),[]);
    const download=page.waitForEvent("download");
    await link.click();
    const bytes=readFileSync(await (await download).path());
    metrics.pdfMs=Math.round(performance.now()-pdfStart);
    const pdf=await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(),n-first+1);
    for(const p of pdf.getPages()){
      assert.ok(Math.abs(p.getWidth()-210/25.4*72)<.5);
      assert.ok(Math.abs(p.getHeight()-297/25.4*72)<.5);
    }
    assert.equal(await page.locator("iframe[data-mathpress-print-stage]").count(),0,"staging frame released after success");
    metrics.pdfPages=pdf.getPageCount();metrics.pdfBytes=bytes.length;metrics.dpi=150;
    await dialog.getByRole("button",{name:"إغلاق",exact:true}).click();
    await preview.getByRole("button",{name:"العودة للتحرير"}).click();
    assert.deepEqual(await stored(page,"Saved stress "+n),saved);
    assert.deepEqual(errors,[]);
    metrics.status="passed";
  } catch(e) {metrics.status="failed";metrics.error=String(e); console.error("Last UI:",(await page.locator("body").innerText().catch(()=>"unavailable")).slice(0,1800));throw e;}
  finally {
    if(sampler)clearInterval(sampler);
    metrics.sampledChromiumJsHeapBytes=engine===chromium?peakHeap:null;
    console.log(JSON.stringify(metrics));
    if(process.env.MATHPRESS_QA_OUTPUT){
      mkdirSync(process.env.MATHPRESS_QA_OUTPUT,{recursive:true});
      writeFileSync(join(process.env.MATHPRESS_QA_OUTPUT,`stress-${engine.name()}-${n}.json`),JSON.stringify(metrics,null,2));
    }
    await context.close();
  }
}
(async()=>{
  const browser=await engine.launch(engine===chromium&&process.env.MATHPRESS_CHROMIUM?{executablePath:process.env.MATHPRESS_CHROMIUM}:{});
  try {for(const n of sizes)await measure(browser,n);}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
