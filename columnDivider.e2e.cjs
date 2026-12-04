const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
(async()=>{
 const browser = await engine.launch(engine===chromium && process.env.MATHPRESS_CHROMIUM ? {executablePath:process.env.MATHPRESS_CHROMIUM}:{});
 try{
  for (const count of [2,3]) {
  const page=await browser.newPage(devices["iPad (gen 7) landscape"]);
  await page.goto(process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/");
  await page.getByRole("tab",{name:"ملف",exact:true}).tap();
  const column = text=>({type:"column",content:[{type:"paragraph",content:[{type:"text",text}]}]});
  const doc={format:"mathpress",schemaVersion:6,id:require("node:crypto").randomUUID(),updatedAt:new Date().toISOString(),title:"اختبار الأعمدة",page:{size:"A4",orientation:"portrait"},
    content:{type:"doc",content:[{type:"columns",attrs:{layout:count===2?"equal":"three"},content:[column("يمين"),column("يسار"),...(count===3?[column("الثالث")]:[])]}]}};
  await page.locator('input[accept^=".mathdoc"]').setInputFiles({name:"columns.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(doc))});
  const block=page.locator(".editor-source .columns-block");
  await block.getByText("يمين",{exact:true}).tap();
  const grip=page.getByRole("button",{name:"فاصل الأعمدة 1",exact:true});
  await grip.scrollIntoViewIfNeeded();
  const box=await grip.boundingBox();
  const width=(await block.boundingBox()).width;
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-width*.12,y,{steps:6});
  await page.mouse.up();
  const widths=JSON.parse(await block.getAttribute("data-column-widths"));
  assert.equal(widths.length,count);
  const expected = count===2?6300:4650;
  assert.ok(Math.abs(widths[0]-expected)<170, JSON.stringify(widths));
  assert.equal(widths.reduce((sum,width)=>sum+width,0),10000);
  if(count===3) assert.ok(Math.abs(widths[2]-3333)<20);
  assert.match(await block.innerText(),/يمين/);
  assert.match(await block.innerText(),/يسار/);
  await page.getByText("محفوظ محليًا",{exact:true}).waitFor();
  await page.reload();
  await block.waitFor();
  assert.deepEqual(JSON.parse(await block.getAttribute("data-column-widths")),widths);
  await page.getByRole("tab",{name:"ملف",exact:true}).tap();
  const backup=page.waitForEvent("download");
  await page.getByRole("button",{name:"تصدير المستند كملف قابل للتحرير",exact:true}).tap();
  const file=await backup;
  const stored=JSON.parse(await require("node:fs/promises").readFile(await file.path(),"utf8"));
  assert.equal(stored.schemaVersion,8);
  assert.deepEqual(stored.content.content[0].attrs.widths,widths);
  if(process.env.MATHPRESS_QA_OUTPUT) await file.saveAs(require("node:path").join(process.env.MATHPRESS_QA_OUTPUT,`columns-${count}-${engine.name()}.mathdoc`));
  await page.getByRole("button",{name:"طباعة / PDF",exact:true}).tap();
  const printed=page.locator(".print-sheet .columns-block");
  await printed.waitFor();
  assert.deepEqual(JSON.parse(await printed.getAttribute("data-column-widths")),widths);
  const ratio = await printed.evaluate(el=>{
    const widths=[...el.children].map(child=>child.getBoundingClientRect().width);
    return widths[0]/widths.reduce((a,b)=>a+b,0);
  });
  assert.ok(Math.abs(ratio-widths[0]/10000)<.005);
  await page.getByRole("button",{name:"تصدير PDF تجريبي",exact:true}).tap();
  const dialog=page.getByRole("dialog",{name:"تصدير PDF نقطي تجريبي"});
  await dialog.getByLabel("الدقة").selectOption("150");
  await dialog.getByRole("button",{name:"إنشاء PDF",exact:true}).tap();
  const link=dialog.getByRole("link",{name:"تنزيل PDF"});
  await link.or(dialog.getByRole("alert")).first().waitFor({timeout:60000});
  assert.deepEqual(await dialog.getByRole("alert").allTextContents(),[]);
  const transfer=page.waitForEvent("download");
  await link.click();
  const pdf=await transfer;
  if(process.env.MATHPRESS_QA_OUTPUT) await pdf.saveAs(require("node:path").join(process.env.MATHPRESS_QA_OUTPUT,`columns-${count}-${engine.name()}.pdf`));
  console.log("Direct column resize, reload and PDF:",engine.name(),widths);
  await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
