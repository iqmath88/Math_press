const assert=require("node:assert/strict");
const {chromium,webkit}=require("playwright-core");
const {PDFDocument}=require("pdf-lib");
const {readFileSync,mkdirSync}=require("node:fs");
const {join}=require("node:path");
const engine=process.argv[2]==="webkit"?webkit:chromium;
const url=process.env.MATHPRESS_QA_URL||"http://127.0.0.1:4174/";
(async()=>{
 const browser=await engine.launch();
 try{
 const context=await browser.newContext({viewport:{width:1194,height:834},hasTouch:true,acceptDownloads:true});
 const page=await context.newPage();page.setDefaultTimeout(30000);
 await page.goto(url);await page.getByRole("button",{name:"مستند فارغ",exact:true}).click();
 async function open(){
  // The cover studio entry is in the templates gallery.
  const templates=page.getByRole("button",{name:"القوالب",exact:true});if(await templates.getAttribute("aria-expanded")!=="true")await templates.click();
  await page.getByRole("button",{name:"استوديو الأغلفة الاحترافية",exact:true}).click();
  const studio=page.getByRole("dialog",{name:"استوديو الأغلفة",exact:true});
  await studio.getByText("الغلاف محفوظ محلياً",{exact:true}).waitFor();return studio;
 }
 let studio=await open();
 page.once("dialog",d=>d.accept());
 await studio.getByRole("button",{name:"صفحة فارغة",exact:true}).click();
 await studio.getByRole("button",{name:"إضافة نص حر",exact:true}).click();
 await studio.getByRole("group",{name:"تحرير العناصر والطبقات",exact:true}).getByLabel("النص",{exact:true}).fill("اختبار غلاف عربي");
 await studio.locator(".cover-art svg text").filter({hasText:"اختبار غلاف عربي"}).waitFor();
 await studio.getByRole("button",{name:"إضافة شكل هندسي",exact:true}).click();
 await studio.getByRole("button",{name:"تراجع",exact:true}).click();
 await studio.getByRole("button",{name:"إعادة",exact:true}).click();
 const photo=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=480;const x=c.getContext("2d");x.fillStyle="white";x.fillRect(0,0,320,480);x.fillStyle="#234d70";x.fillRect(60,70,200,340);return c.toDataURL("image/png").split(",")[1];});
 await studio.getByLabel("إضافة صورة شخصية أو عنصر مصور",{exact:true}).setInputFiles({name:"photo.png",mimeType:"image/png",buffer:Buffer.from(photo,"base64")});
 await studio.getByRole("button",{name:"إزالة الخلفية المتجانسة",exact:true}).click();
 await studio.getByRole("button",{name:"إرجاع الخلفية الأصلية",exact:true}).waitFor();
 await studio.getByRole("button",{name:"إرجاع الخلفية الأصلية",exact:true}).click();
 await studio.getByText("الغلاف محفوظ محلياً",{exact:true}).waitFor();
 const output=process.env.MATHPRESS_QA_OUTPUT||".";
 mkdirSync(output,{recursive:true});
 for(const dpi of [300,600]){
  await studio.getByLabel("الدقة",{exact:true}).selectOption(String(dpi));
  const event=page.waitForEvent("download",{timeout:180000});
  await studio.getByRole("button",{name:"تصدير PDF",exact:true}).click();
  const download=await event;
  const path=join(output,"cover-"+engine.name()+"-"+dpi+".pdf");
  await download.saveAs(path);
  const pdf=await PDFDocument.load(readFileSync(path));
  assert.equal(pdf.getPageCount(),1);
  assert.ok(Math.abs(pdf.getPage(0).getWidth()-210/25.4*72)<.1);
 }
 await studio.getByRole("button",{name:/اعتماد الغلاف في المستند الحالي/}).click();
 await studio.getByText("أضيف الغلاف إلى المستند؛ راقب حالة حفظ المستند.",{exact:true}).waitFor();
 await studio.getByRole("button",{name:"إغلاق",exact:true}).click();
 await page.getByText("محفوظ محليًا",{exact:true}).waitFor();
 await page.reload();
 await page.getByText("محفوظ محليًا",{exact:true}).waitFor();
 const stored=await page.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open("mathpress-local",1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result;const tx=db.transaction("documents");const q=tx.objectStore("documents").getAll();tx.oncomplete=()=>{db.close();resolve(q.result.find(x=>x.format==="mathpress"&&x.coverImage)?.coverImage?.startsWith("data:image/png;base64,"));};};}));
 assert.equal(stored,true);
 studio=await open();await studio.locator(".cover-art svg text").filter({hasText:"اختبار غلاف عربي"}).waitFor();
 console.log(engine.name(),"cover design, undo/redo, image cleanup, PDF downloads and document persistence passed");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
