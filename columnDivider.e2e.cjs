const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
(async()=>{
 const browser = await engine.launch(engine===chromium && process.env.MATHPRESS_CHROMIUM ? {executablePath:process.env.MATHPRESS_CHROMIUM}:{});
 try{
  const page=await browser.newPage(devices["iPad (gen 7) landscape"]);
  await page.goto(process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/");
  await page.getByRole("tab",{name:"ملف",exact:true}).tap();
  const column = text=>({type:"column",content:[{type:"paragraph",content:[{type:"text",text}]}]});
  const doc={format:"mathpress",schemaVersion:6,id:require("node:crypto").randomUUID(),updatedAt:new Date().toISOString(),title:"اختبار الأعمدة",page:{size:"A4",orientation:"portrait"},
    content:{type:"doc",content:[{type:"columns",attrs:{layout:"equal"},content:[column("يمين"),column("يسار")]}]}};
  await page.locator('input[accept^=".mathdoc"]').setInputFiles({name:"columns.mathdoc",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(doc))});
  const block=page.locator(".editor-source .columns-block");
  await block.getByText("يمين",{exact:true}).tap();
  const grip=page.getByRole("button",{name:"اسحب لتغيير نسبة العمودين"});
  await grip.scrollIntoViewIfNeeded();
  const box=await grip.boundingBox();
  const width=(await block.boundingBox()).width;
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-width*.12,y,{steps:6});
  await page.mouse.up();
  assert.equal(await block.getAttribute("data-layout-preset"),"wide-right");
  assert.match(await block.innerText(),/يمين/);
  assert.match(await block.innerText(),/يسار/);
  await page.getByText("محفوظ محليًا",{exact:true}).waitFor();
  await page.reload();
  await block.waitFor();
  assert.equal(await block.getAttribute("data-layout-preset"),"wide-right");
  console.log("Direct column resize and reload:",engine.name());
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
