import {evalNumber} from "./expr";
export type Conic={kind:"ellipse"|"hyperbola"|"parabola";h:number;k:number;a:number;b:number;vertical:boolean};
const number=(s:string)=>{const n=evalNumber(s);if(Math.abs(n)>1e6)throw Error("القيمة خارج مجال الرسم المدعوم");return n;};
const square=(axis:string)=>"(?:("+axis+"\\^2)|\\("+axis+"([+-][^()]+)\\)\\^2)";
export function parseConic(raw:string):Conic|null{
 const s=raw.replace(/\s+/g,"").replace(/²/g,"^2").replace(/[−–]/g,"-");
 for(const vertical of [false,true]){
  const x=vertical?"y":"x",y=vertical?"x":"y";
  const m=new RegExp("^"+square(x)+"/([^=]+?)([+-])"+square(y)+"/([^=]+)=1$").exec(s);
  if(m){const a2=number(m[3]),b2=number(m[7]);if(a2<=0||b2<=0)throw Error("مقاما القطع يجب أن يكونا موجبين");const u=m[2]?-number(m[2]):0,v=m[6]?-number(m[6]):0;return {kind:m[4]==="+"?"ellipse":"hyperbola",h:vertical?v:u,k:vertical?u:v,a:Math.sqrt(a2),b:Math.sqrt(b2),vertical};}
  const p=new RegExp("^"+square(y)+"=([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\*?(?:"+x+"|\\("+x+"([+-][^()]+)\\))$").exec(s);
  if(p){const q=number(p[3])/4;if(!q)throw Error("معامل القطع المكافئ لا يمكن أن يكون صفراً");const v=p[2]?-number(p[2]):0,u=p[4]?-number(p[4]):0;return {kind:"parabola",h:vertical?v:u,k:vertical?u:v,a:q,b:0,vertical};}
 }
 return null;
}
export function conicFeatures(c:Conic){
 const {h,k,a,b,vertical}=c;
 const point=(u:number,v=0)=>vertical?[h+v,k+u]:[h+u,k+v];
 if(c.kind==="parabola")return {vertices:[point(0)],foci:[point(a)],directrix:vertical?{axis:"y",value:k-a}:{axis:"x",value:h-a}};
 // For ellipses, either denominator may be larger. Choose the actual major axis.
 const swap=c.kind==="ellipse"&&b>a;
 const focal=c.kind==="ellipse"?Math.sqrt(Math.abs(a*a-b*b)):Math.hypot(a,b);
 const major=swap?b:a;
 const p=(v:number)=>swap?point(0,v):point(v);
 return {vertices:[p(-major),p(major)],foci:[p(-focal),p(focal)],directrix:null};
}
export function conicCurves(c:Conic,span:number){
 const xy=(u:number,v:number)=>c.vertical?[c.h+v,c.k+u]:[c.h+u,c.k+v];
 const curve=(fn:(t:number)=>number[],from:number,to:number)=>({x:(t:number)=>fn(t)[0],y:(t:number)=>fn(t)[1],from,to});
 if(c.kind==="ellipse")return [curve(t=>xy(c.a*Math.cos(t),c.b*Math.sin(t)),0,2*Math.PI)];
 if(c.kind==="hyperbola"){const limit=Math.min(24,Math.max(2,Math.asinh(span/Math.min(c.a,c.b))+1));return [-1,1].map(sign=>curve(t=>xy(sign*c.a*Math.cosh(t),c.b*Math.sinh(t)),-limit,limit));}
 const limit=span+Math.abs(c.h)+Math.abs(c.k);return [curve(t=>xy(t*t/(4*c.a),t),-limit,limit)];
}
