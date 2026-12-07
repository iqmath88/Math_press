type Point = readonly [number,number];
export const trianglePresets=[["scalene","مثلث مختلف الأضلاع"],["right","مثلث قائم الزاوية"],["isosceles","مثلث متساوي الساقين"],["equilateral","مثلث متساوي الأضلاع"]] as const;
export const triangleConstructions=[["none","بدون خطوط مساعدة"],["altitude","ارتفاع من A"],["median","متوسط من A"],["bisector","منصف زاوية A"],["incircle","الدائرة الداخلية"],["circumcircle","الدائرة المحيطة"],["ladder-motion","اتجاه حركة السلم"]] as const;
const add=(a:Point,b:Point):Point=>[a[0]+b[0],a[1]+b[1]];
const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1]];
const mul=(a:Point,k:number):Point=>[a[0]*k,a[1]*k];
const len=(a:Point)=>Math.hypot(...a);
const unit=(a:Point)=>mul(a,1/len(a));
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1];
export function triangleGeometry(kind:unknown, rightRatio?:unknown){
 const ratio=kind==="right" && typeof rightRatio==="number" && Number.isFinite(rightRatio) && rightRatio>=.25 && rightRatio<=4 ? rightRatio : null;
 const base=ratio!==null ? Math.min(110,76/ratio) : 123;
 const a:Point=kind==="right"?[44,ratio===null?29:105-base*ratio]:kind==="scalene"?[76,23]:kind==="equilateral"?[100,15]:[100,23];
 const b:Point=kind==="right"?[44,105]:kind==="equilateral"?[48.03847577,105]:[33,105];
 const c:Point=kind==="equilateral"?[151.96152423,105]:kind==="right"?[44+base,105]:[167,105];
 // equilateral height = sqrt(3)/2 * side
 const A:Point=kind==="equilateral"?[100,15]:a;
 const B:Point=kind==="equilateral"?[100-90/Math.sqrt(3),105]:b;
 const C:Point=kind==="equilateral"?[100+90/Math.sqrt(3),105]:c;
 const ab=len(sub(A,B)),ac=len(sub(A,C)),bc=len(sub(B,C));
 const altitude=add(B,mul(sub(C,B),dot(sub(A,B),sub(C,B))/(bc*bc)));
 const median=mul(add(B,C),.5);
 const bisector=mul(add(mul(B,ac),mul(C,ab)),1/(ab+ac));
 const inc=mul(add(add(mul(A,bc),mul(B,ac)),mul(C,ab)),1/(ab+ac+bc));
 const area=Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))/2;
 const d=2*(A[0]*(B[1]-C[1])+B[0]*(C[1]-A[1])+C[0]*(A[1]-B[1]));
 const sq=(p:Point)=>dot(p,p);
 const circum:Point=[(sq(A)*(B[1]-C[1])+sq(B)*(C[1]-A[1])+sq(C)*(A[1]-B[1]))/d,(sq(A)*(C[0]-B[0])+sq(B)*(A[0]-C[0])+sq(C)*(B[0]-A[0]))/d];
 return {vertices:[A,B,C] as const,altitude,median,bisector,inc, inradius:2*area/(ab+ac+bc),circum,circumradius:len(sub(A,circum)),lengths:[ab,ac,bc]};
}
const NS="http://www.w3.org/2000/svg";
function element(tag:string,attrs:Record<string,string|number>,value?:string){
 const n=document.createElementNS(NS,tag);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
 if(value!==undefined)n.textContent=value;
 return n;
}
const p=(v:Point)=>v.map(x=>Number(x.toFixed(4))).join(" ");
export function drawAcademicTriangle(attrs:Record<string,unknown>,ink:string,fill:string,weight:number){
 const g=element("g",{"stroke-linejoin":"round","stroke-linecap":"round","font-family":"Times New Roman, serif"});
 const geom=triangleGeometry(attrs.trianglePreset,attrs.triangleRightRatio),[a,b,c]=geom.vertices;
 const line=(x:Point,y:Point,extra:Record<string,string|number>={})=>g.append(element("path",{d:"M"+p(x)+" L"+p(y),fill:"none",stroke:ink,"stroke-width":1.25,...extra}));
 g.append(element("polygon",{points:[a,b,c].map(p).join(" "),fill:attrs.filled===true?fill:"none",stroke:ink,"stroke-width":weight,...(attrs.dashed===true?{"stroke-dasharray":"5 4"}:{})}));
 const construction=attrs.triangleConstruction;
 if(construction==="altitude"||construction==="median"||construction==="bisector"){
 const target=geom[construction];if(len(sub(a,target))>1e-8)line(a,target,{"stroke-dasharray":"4 3"});
 if(construction==="altitude"&&len(sub(target,c))>1e-8&&len(sub(a,target))>1e-8){const u=mul(unit(sub(c,target)),7),v=mul(unit(sub(a,target)),7);g.append(element("path",{d:"M"+p(add(target,u))+" L"+p(add(add(target,u),v))+" L"+p(add(target,v)),fill:"none",stroke:ink,"stroke-width":1}));}
 }else if(construction==="incircle"||construction==="circumcircle"){
 const center=construction==="incircle"?geom.inc:geom.circum,r=construction==="incircle"?geom.inradius:geom.circumradius;
 g.append(element("circle",{cx:center[0],cy:center[1],r,fill:"none",stroke:ink,"stroke-width":1,"stroke-dasharray":"4 3"}));
 }
 if(attrs.triangleMarks!==false){
 if(attrs.trianglePreset==="right"){const u=mul(unit(sub(a,b)),10),v=mul(unit(sub(c,b)),10);g.append(element("path",{d:"M"+p(add(b,u))+" L"+p(add(add(b,u),v))+" L"+p(add(b,v)),fill:"none",stroke:ink,"stroke-width":1.3}));}
 const tick=(x:Point,y:Point)=>{const mid=mul(add(x,y),.5),d=unit(sub(y,x)),n:Point=[-d[1]*4,d[0]*4];line(sub(mid,n),add(mid,n));};
 if(attrs.trianglePreset==="isosceles"||attrs.trianglePreset==="equilateral"){tick(a,b);tick(a,c);if(attrs.trianglePreset==="equilateral")tick(b,c);}
 }
 const center=mul(add(add(a,b),c),1/3);
 const names=typeof attrs.pointNames==="string"&&attrs.pointNames.trim()?attrs.pointNames.split(/[,،]/):["A","B","C"];
 const text=(v:Point,value:string,size=12)=>g.append(element("text",{x:v[0],y:v[1],"text-anchor":"middle","dominant-baseline":"central","font-size":size,...(/^[ -~]+$/.test(value)?{direction:"ltr"}:{}),fill:ink,stroke:"#ffffff","stroke-width":2,"paint-order":"stroke"},value.slice(0,24)));
 if(attrs.triangleLabels!==false)geom.vertices.forEach((v,i)=>{g.append(element("circle",{cx:v[0],cy:v[1],r:1.8,fill:ink}));text(add(v,mul(unit(sub(v,center)),10)),(names[i]??"").trim());});
 const labels=typeof attrs.triangleSideLabels==="string"?attrs.triangleSideLabels.split(/[,،]/):[];
 [[a,b],[a,c],[b,c]].forEach(([x,y],i)=>{if(!labels[i]?.trim())return;const mid=mul(add(x,y),.5);text(add(mid,mul(unit(sub(mid,center)),11)),labels[i].trim(),10);});
 if (construction === "ladder-motion" && attrs.trianglePreset === "right") {
   const arrow = (from: Point, to: Point) => {
     const back = mul(unit(sub(from, to)), 5);
     const normal: Point = [-back[1] * .55, back[0] * .55];
     line(from, to, { "data-ladder-motion": "" });
     line(to, add(add(to, back), normal));
     line(to, sub(add(to, back), normal));
   };
   arrow([a[0] - 20, a[1]], [a[0] - 20, Math.min(a[1] + 25, b[1])]);
   arrow([c[0] + 2, c[1]], [c[0] + 29, c[1]]);
 }
 if(attrs.triangleAngles===true)geom.vertices.forEach((v,i)=>{
 const u=unit(sub(geom.vertices[(i+1)%3],v)),w=unit(sub(geom.vertices[(i+2)%3],v));const angle=Math.acos(Math.max(-1,Math.min(1,dot(u,w))));const dir=unit(add(u,w));text(add(v,mul(dir,25)),(angle*180/Math.PI).toFixed(1).replace(/\.0$/,"")+"°",9);
 });
 return g;
}
