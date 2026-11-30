import {compileExpr,evalNumber,type CompiledExpr} from "./expr";
export type CalculusMode="derivative"|"second"|"tangent"|"normal"|"extrema"|"inflection"|"intersection";
export const CALCULUS_LABELS:Record<CalculusMode,string>={derivative:"المشتقة الأولى",second:"المشتقة الثانية",tangent:"المماس",normal:"العمودي",extrema:"النهايات المحلية",inflection:"نقاط الانقلاب",intersection:"نقاط التقاطع"};
export type CalculusSpec={mode:CalculusMode;expr:string;other:string;at:string;from:string;to:string};
export function derivative(f:CompiledExpr,x:number,order=1):number{
 const h=Math.max(1,Math.abs(x))*(order===1?1e-5:2e-4);
 const estimate=(d:number)=>{const a=f(x-d),b=f(x),c=f(x+d);if(![a,b,c].every(Number.isFinite))return NaN;
 if(order===2)return (a-2*b+c)/(d*d);
 const left=(b-a)/d,right=(c-b)/d;if(Math.abs(left-right)>Math.max(1,Math.abs(left),Math.abs(right))*.02)return NaN;
 return (c-a)/(2*d);};
 const a=estimate(h),b=estimate(h/2);return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=.02*Math.max(1,Math.abs(b))?(4*b-a)/3:NaN;
}
export function validateCalculus(c:CalculusSpec){try{
 if(!Object.prototype.hasOwnProperty.call(CALCULUS_LABELS,c.mode))throw Error("نوع التحليل غير مدعوم");
 if(c.expr.length>1000||c.other.length>1000)throw Error("التعبير طويل جداً");
 const f=compileExpr(c.expr);
 const a=evalNumber(c.from),b=evalNumber(c.to);if(!(b>a)||b-a>1e5||Math.max(Math.abs(a),Math.abs(b))>1e6)throw Error("مجال التحليل غير صالح");
 if(c.mode==="intersection")compileExpr(c.other);
 if(c.mode==="tangent"||c.mode==="normal"){const x=evalNumber(c.at);if(x<a||x>b||!Number.isFinite(f(x))||!Number.isFinite(derivative(f,x)))throw Error("لا يوجد ميل عددي موثوق عند هذه النقطة ضمن المجال");}
 return null;
 }catch(e){return e instanceof Error?e.message:"تعذر تحليل الدالة";}}
export type AnalysisPoint={x:number;y:number;label:string};
export function analyzeCalculus(c:CalculusSpec){
 const error=validateCalculus(c);if(error)throw Error(error);
 const f=compileExpr(c.expr),a=evalNumber(c.from),b=evalNumber(c.to);
 const points:AnalysisPoint[]=[];
 let curve:CompiledExpr|null=null;
 let line:number[][]|null=null;
 if(c.mode==="derivative"||c.mode==="second"){curve=x=>derivative(f,x,c.mode==="second"?2:1);}
 else if(c.mode==="tangent"||c.mode==="normal"){
 const x=evalNumber(c.at),y=f(x),m=derivative(f,x);const vertical=c.mode==="normal"&&Math.abs(m)<1e-8;
 const slope=c.mode==="normal"?-1/m:m;
 const norm=Math.hypot(1,slope);line=vertical?[[x,y],[x,y+1]]:[[x,y],[x+1/norm,y+slope/norm]];
 points.push({x,y,label:"P"});
 }else{
 const g=c.mode==="intersection"?compileExpr(c.other):null;
 const target=(x:number)=>g?f(x)-g(x):derivative(f,x,c.mode==="inflection"?2:1);
 const n=512,step=(b-a)/n;
 const push=(x:number,left:number,right:number)=>{
 if(!(x>a&&x<b)||points.some(p=>Math.abs(p.x-x)<step/4))return;
 const y=f(x),v=target(x);
 if(!Number.isFinite(y)||!Number.isFinite(v)||Math.abs(v)>1e-5*Math.max(1,Math.abs(left),Math.abs(right)))return;
 if(g&&Math.abs(y-g(x))>1e-6*Math.max(1,Math.abs(y),Math.abs(g(x))))return;
 const label=c.mode==="extrema"?(left>0&&right<0?"Max":"Min"):c.mode==="inflection"?"I":"P";
 points.push({x,y,label:label+(points.length+1)});
 };
 for(let i=0;i<n&&points.length<40;i++){
 let l=a+i*step,r=a+(i+1)*step,fl=target(l),fr=target(r);
 if(!Number.isFinite(fl)||!Number.isFinite(fr))continue;
 if(fl===0){const left=target(l-step/4),right=target(l+step/4);if(Number.isFinite(left)&&Number.isFinite(right)&&left*right<0)push(l,left,right);continue;}
 if(fl*fr>=0)continue;
 const left=fl,right=fr;
 for(let j=0;j<45;j++){const m=(l+r)/2,v=target(m);if(!Number.isFinite(v)){l=NaN;break;}if(v===0){l=r=m;break;}if(Math.sign(v)===Math.sign(fl)){l=m;fl=v;}else r=m;}
 push((l+r)/2,left,right);
 }
 }
 return {curve,line,points,a,b};
}
