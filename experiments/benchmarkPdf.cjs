const {chromium}=require('playwright-core');
const {statSync,readFileSync}=require('node:fs');
const {PDFDocument}=require('pdf-lib');
const {platform,arch,totalmem,cpus}=require('node:os');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const [url, fixture, pageCount, file] = process.argv.slice(2);
const pages = Number(pageCount);
const dpi=Number(process.env.MATHPRESS_PDF_DPI||300);
assert.ok([150,216,300,450,600].includes(dpi),'Invalid DPI');
const includeCover=process.env.MATHPRESS_PDF_WITH_COVER==="1";
const timeout=Number(process.env.MATHPRESS_PDF_TIMEOUT_MS||900000);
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
    const importedTitle = JSON.parse(readFileSync(fixture, "utf8")).title;
    await page.waitForFunction(title => document.querySelector(".document-title-input")?.value === title, importedTitle);
    const prepareStart = performance.now();
    const client=await page.context().newCDPSession(page); const base=(await client.send("Runtime.getHeapUsage")).usedSize;
    let peak=base;
    let peakTreeRss=0, peakTreePss=0, pssSamples=0;
    const rootPid=server.process().pid;
    const sampleMemory=()=>{if(platform()!=="linux")return;try{const rows=execFileSync("ps",["-eo","pid=,ppid=,rss="],{encoding:"utf8"}).trim().split("\n").map(l=>l.trim().split(/\s+/).map(Number));const ids=new Set([rootPid]);let changed=true;while(changed){changed=false;for(const [pid,ppid] of rows)if(ids.has(ppid)&&!ids.has(pid)){ids.add(pid);changed=true;}}peakTreeRss=Math.max(peakTreeRss,rows.filter(([pid])=>ids.has(pid)).reduce((sum,row)=>sum+row[2]*1024,0));let pss=0;for(const pid of ids){const match=readFileSync(`/proc/${pid}/smaps_rollup`,"utf8").match(/^Pss:\s+(\d+) kB/m);if(!match)return;pss+=Number(match[1])*1024;}peakTreePss=Math.max(peakTreePss,pss);pssSamples++;}catch{}};
    sampleMemory();
    const sampler=setInterval(()=>{void client.send("Runtime.getHeapUsage").then(data=>{peak=Math.max(peak,data.usedSize);}).catch(()=>{});},500);
    const rssSampler=setInterval(sampleMemory,1000);
    try {
    await page.getByRole("button", { name: "طباعة / PDF", exact: true }).click();
    const preview = page.getByRole("region", { name: "معاينة الطباعة" });
    await preview.getByText(pages + " صفحة A4", { exact: true }).waitFor({ timeout: 180_000 });
    const previewMs = performance.now() - prepareStart;
    await page.evaluate(() => window.addEventListener("mathpress-pdf-timings",
      event => { window.benchmarkPdfTimings = event.detail; }, { once: true }));
    await preview.getByRole("button",{name:"تصدير PDF تجريبي"}).click();
    const dialog=page.getByRole("dialog",{name:"تصدير PDF نقطي تجريبي"});
    await dialog.getByLabel("الدقة").selectOption(String(dpi));
    const coverOption=dialog.getByRole("checkbox",{name:/إضافة الغلاف/});
    if(includeCover) await coverOption.check();
    else if(await coverOption.count()) await coverOption.uncheck();
    const outputPages=pages+Number(includeCover);
    const start=performance.now();
      await dialog.getByRole("button",{name:"إنشاء PDF"}).click();
      const link=dialog.getByRole("link",{name:"تنزيل PDF"});
      await link.or(dialog.getByRole("alert")).first().waitFor({timeout});
      assert.deepEqual(await dialog.getByRole("alert").allTextContents(),[]);
      const renderMs=performance.now()-start;
      const totalReadyMs=performance.now()-prepareStart;
      clearInterval(sampler);clearInterval(rssSampler);
      const download=page.waitForEvent("download");await link.click();
      await (await download).saveAs(file);
      assert.match(execFileSync("pdfinfo",[file],{encoding:"utf8"}),new RegExp("^Pages:\\s+" + outputPages + "$", "m"));
      const pdf=await PDFDocument.load(require("node:fs").readFileSync(file));
      if(process.env.MATHPRESS_EXPECT_BUILD)assert.ok(pdf.getSubject()?.includes('Git Commit SHA: '+process.env.MATHPRESS_EXPECT_BUILD),'unexpected PDF build identity');
      assert.equal(pdf.getPageCount(),outputPages);
      for(const p of pdf.getPages()){assert.ok(Math.abs(p.getWidth()-210/25.4*72)<.5);assert.ok(Math.abs(p.getHeight()-297/25.4*72)<.5);}
      const rows=execFileSync("pdfimages",["-list",file],{encoding:"utf8"}).split("\n").map(l=>l.trim().split(/\s+/)).filter(r=>/^\d+$/.test(r[0])&&r[2]==="image");
      const w=Math.round(210/25.4*dpi),h=Math.round(297/25.4*dpi);
      for(let p=1+Number(includeCover);p<=outputPages;p++){
        const images=rows.filter(r=>Number(r[0])===p);
        assert.ok(images.length>0,"missing raster data on page "+p);
        for(const row of images){assert.ok(Math.abs(Number(row[12])-dpi)<=2&&Math.abs(Number(row[13])-dpi)<=2,"wrong effective DPI on page "+p);}
        const area=images.reduce((a,r)=>a+Number(r[3])*Number(r[4]),0);
        assert.ok(area>=w*h*.999,"insufficient image area on page "+p);
        assert.ok(area<=w*h*1.15,"unexpected raster overlap on page "+p);
      }
      const report={pages,outputPages,includeCover,dpi,previewMs,renderMs,totalReadyMs,dialogSetupMs:totalReadyMs-previewMs-renderMs,timings:await page.evaluate(()=>window.benchmarkPdfTimings),pdfSubject:pdf.getSubject(),bytes:statSync(file).size,sampledJsHeapBytes:{base,peak},sampledBrowserTreeRssBytes:platform()==="linux"?peakTreeRss:null,sampledBrowserTreePssBytes:pssSamples?peakTreePss:null,pssSamples,host:{platform:platform(),arch:arch(),ramBytes:totalmem(),cpu:cpus()[0]?.model},browser:browser.version(),validation:"page dimensions, image count, effective DPI, aggregate image area; not positional coverage or visual seam proof"};
      console.log(JSON.stringify(report));
      require("node:fs").writeFileSync(file+".json",JSON.stringify(report,null,2));
    } finally {clearInterval(sampler);clearInterval(rssSampler);}
  }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
