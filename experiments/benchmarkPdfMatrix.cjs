const assert = require("node:assert/strict");
const { mkdirSync, writeFileSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const [url, kind, rawPages, output, rawRounds = "3"] = process.argv.slice(2);
const pages = Number(rawPages), rounds = Number(rawRounds);
assert.ok(url && output && ["flow","hybrid"].includes(kind) && [10,50,100,200].includes(pages) && Number.isInteger(rounds) && rounds >= 1 && rounds <= 20,
  "Usage: node experiments/benchmarkPdfMatrix.cjs URL flow|hybrid 10|50|100|200 OUTPUT [ROUNDS]");
mkdirSync(output,{recursive:true});
const paragraph = value => ({type:"paragraph",content:[{type:"text",text:value}]});
const content=[];
let fixedCount=0;
for(let i=1;i<=pages;i++){
  if(i>1)content.push({type:"pageBreak"});
  if(kind==="hybrid" && i%5===1){
    fixedCount++;
    content.push({type:"fixedPage",attrs:{id:"fixed-"+i,role:"chapter",design:{format:"mathpress-free-layout",version:1,frames:[
      {id:"background",kind:"shape",value:"",x:18,y:22,width:174,height:46},
      {id:"title",kind:"text",value:"الفصل "+i+" · تطبيقات التفاضل",x:28,y:33,width:153,height:24},
      {id:"equation",kind:"math",value:"2x\\frac{dx}{dt}=\\frac{dA}{dt}",x:25,y:90,width:100,height:29}
    ]}}});
  }else{
    content.push({type:"heading",attrs:{level:2},content:[{type:"text",text:"الدرس "+i+" · تطبيقات التفاضل"}]},
      paragraph("نستخدم العلاقة بين الكميات المتغيرة لإيجاد المعدل اللحظي. نستخرج المعطيات ونحدد المطلوب ثم نشتق بالنسبة إلى الزمن."),
      {type:"mathBlock",attrs:{latex:"\\frac{d}{dt}(x^2+y^2)=2x\\frac{dx}{dt}+2y\\frac{dy}{dt}"}},
      paragraph("نتحقق من الإشارة والوحدات ونكتب النتيجة النهائية. رقم المثال "+i+"."),
      {type:"educationBlock",attrs:{kind:"definition"},content:[paragraph("المعدل الزمني هو مشتقة الكمية بالنسبة إلى الزمن." )]},
      {type:"mathBlock",attrs:{latex:"\\int_0^1 x^2\\,dx=\\frac{1}{3}"}});
  }
}
const fixture={format:"mathpress",schemaVersion:13,id:"00000000-0000-4000-8000-000000000001",title:"PDF benchmark "+kind+" "+pages,language:"ar",direction:"rtl",page:{size:"A4",orientation:"portrait",marginsMm:{top:16,right:16,bottom:16,left:16}},showPageNumbers:true,headerText:"ملزمة الرياضيات",footerText:"MathPress benchmark",updatedAt:"2026-12-07T00:00:00.000Z",content:{type:"doc",content}};
const bytes=JSON.stringify(fixture,null,2);
const fixturePath=join(output,"fixture.mathdoc");
writeFileSync(fixturePath,bytes);
const results=[];
const metrics=["previewMs","dialogSetupMs","renderMs","totalReadyMs","bytes","sampledBrowserTreeRssBytes","sampledBrowserTreePssBytes"];
for(let i=1;i<=rounds;i++){
  const pdf=join(output,"round-"+i+".pdf");
  const result=spawnSync(process.execPath,[join(__dirname,"benchmarkPdf.cjs"),url,fixturePath,String(pages),pdf],{stdio:"inherit",env:{...process.env,MATHPRESS_PDF_DPI:"300",MATHPRESS_PDF_WITH_COVER:"0"}});
  if(result.status===0){
    try{const record=JSON.parse(readFileSync(pdf+".json","utf8"));assert.equal(record.outputPages,pages);assert.equal(record.dpi,300);results.push({round:i,status:"passed",record});}
    catch(error){results.push({round:i,status:"failed",error:String(error)});}
  }else results.push({round:i,status:"failed",exitCode:result.status,signal:result.signal,error:result.error?.message});
  writeFileSync(join(output,"samples.json"),JSON.stringify(results,null,2));
}
const successful=results.filter(r=>r.status==="passed");
const summarize=values=>{const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);const n=sorted.length;if(!n)return null;return {n,min:sorted[0],median:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2,p95:sorted[Math.ceil(n*.95)-1],max:sorted[n-1]};};
const summary={kind,pages,fixedCount,dpi:300,rounds,passed:successful.length,failed:rounds-successful.length,fixtureSha256:createHash("sha256").update(bytes).digest("hex"),build:process.env.MATHPRESS_EXPECT_BUILD||null,method:"Cold browser per round; hosted runner pilot. P95 from three samples is a maximum, not a stable tail estimate. Memory is sampled browser-tree PSS/RSS, not physical iPad memory.",metrics:Object.fromEntries(metrics.map(key=>[key,summarize(successful.map(r=>r.record[key]))])),jsHeapPeak:summarize(successful.map(r=>r.record.sampledJsHeapBytes?.peak)),timings:Object.fromEntries([...new Set(successful.flatMap(r=>Object.keys(r.record.timings||{})))].map(key=>[key,summarize(successful.map(r=>r.record.timings?.[key]))]))};
writeFileSync(join(output,"summary.json"),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
if(successful.length!==rounds)process.exitCode=1;
