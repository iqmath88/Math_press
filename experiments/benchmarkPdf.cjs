const {chromium}=require('playwright-core');
const {statSync}=require('node:fs');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const [url, fixture, pageCount, file] = process.argv.slice(2);
const pages = Number(pageCount);
assert.ok(url && fixture && Number.isInteger(pages) && pages > 0 && file,
  "Usage: node experiments/benchmarkPdf.cjs URL FIXTURE PAGES OUTPUT.pdf");
(async()=>{
  const server=await chromium.launchServer({executablePath:process.env.MATHPRESS_CHROMIUM || undefined});
  const browser=await chromium.connect(server.wsEndpoint());
  try {
    const page=await browser.newPage({viewport:{width:1080,height:810},hasTouch:true,isMobile:true});
    await page.goto(url);
    await page.getByRole('tab',{name:'ملف',exact:true}).click();
    await page.locator('input[accept^=".mathdoc"]').setInputFiles(fixture);
    await page.waitForFunction(() => document.querySelector(".document-title-input")?.value.includes("ملزمة"));
    const prepareStart = performance.now();
    await page.getByRole("button", { name: "طباعة / PDF", exact: true }).click();
    const preview = page.getByRole("region", { name: "معاينة الطباعة" });
    await preview.getByText(pages + " صفحة A4", { exact: true }).waitFor({ timeout: 180_000 });
    const previewMs = performance.now() - prepareStart;
    await page.evaluate(() => window.addEventListener("mathpress-pdf-timings",
      event => { window.benchmarkPdfTimings = event.detail; }, { once: true }));
    await preview.getByRole("button",{name:"تصدير PDF تجريبي"}).click();
    const dialog=page.getByRole("dialog",{name:"تصدير PDF نقطي تجريبي"});
    const client=await page.context().newCDPSession(page); const base=(await client.send("Runtime.getHeapUsage")).usedSize;
    let peak=base;
    const sampler=setInterval(()=>{void client.send("Runtime.getHeapUsage").then(data=>{peak=Math.max(peak,data.usedSize);}).catch(()=>{}); },200);
    const start=Date.now();
    try {
      await dialog.getByRole("button",{name:"إنشاء PDF"}).click();
      const link=dialog.getByRole("link",{name:"تنزيل PDF"});
      await link.or(dialog.getByRole("alert")).first().waitFor({timeout:240000});
      assert.deepEqual(await dialog.getByRole("alert").allTextContents(),[]);
      const download=page.waitForEvent("download");await link.click();
      await (await download).saveAs(file);
      assert.match(execFileSync("pdfinfo",[file],{encoding:"utf8"}),new RegExp("^Pages:\\s+" + pages + "$", "m"));
      const imgs=execFileSync("pdfimages",["-list",file],{encoding:"utf8"});
      assert.equal((imgs.match(/\bimage\s+2480\s+3508\b/g)??[]).length, pages);
      console.log(JSON.stringify({pages, dpi:300, previewMs, totalMs:Date.now()-start, timings:await page.evaluate(() => window.benchmarkPdfTimings), bytes:statSync(file).size, sampledJsHeapBytes:{base,peak}}));
    } finally {clearInterval(sampler);}
  }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
