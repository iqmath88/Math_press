import {CALCULUS_LABELS} from "./graphCalculus";
import {parseConic} from "./graphConics";
import {compileExpr,evalNumber} from "./expr";
import {newItem,parsePoints,validateItem,type GraphItem} from "./graphSpec";
import {westernDigits} from "./numerals";

export function parseGraphCommand(raw:string,items:GraphItem[]):GraphItem {
 const s=westernDigits(raw).trim().replace(/[−–]/g,"-").replace(/²/g,"^2");
 if(!s||s.length>1000)throw Error("أدخل تعبيراً رياضياً من 1 إلى 1000 حرف.");
 const index=items.length;
 const vertical=/^x\s*=\s*(.+)$/i.exec(s);
 if(vertical){const x=evalNumber(vertical[1]);return {...newItem("line",index),type:"line",pts:`(${x},0) (${x},1)`,dashed:false};}
 const point=/^(?:([A-Za-z][A-Za-z0-9]*)\s*=\s*)?(\(.+\))$/.exec(s);
 if(point){
  let p:ReturnType<typeof parsePoints>|undefined;
  try{p=parsePoints(point[2]);}catch(e){if(point[1]||point[2].includes(","))throw e;}
  if(p?.length===1){const used=new Set(items.flatMap(i=>{if(!("pts" in i))return [];try{return parsePoints(i.pts).map(q=>q.name);}catch{return [];}}));
   let name=point[1];if(!name){let n=0;do{name=String.fromCharCode(65+n%26)+(n>=26?Math.floor(n/26):"");n++;}while(used.has(name));}
   if(used.has(name))throw Error("اسم النقطة مستخدم بالفعل.");
   return {...newItem("points",index),type:"points",pts:`${name}(${p[0].x},${p[0].y})`};
  }
 }
 // Explicitly support only axis-aligned circles in standard form; no symbolic guessing.
 const circle=/^(?:x\^2|\(x([+-][^()]+)\)\^2)\+(?:y\^2|\(y([+-][^()]+)\)\^2)=(.+)$/.exec(s.replace(/\s+/g,""));
 if(circle){const a=circle[1]?-evalNumber(circle[1]):0,b=circle[2]?-evalNumber(circle[2]):0,r=Math.sqrt(evalNumber(circle[3]));if(!Number.isFinite(r)||r<=0)throw Error("مربع نصف القطر يجب أن يكون موجباً.");return {...newItem("circle",index),type:"circle",pts:`(${a},${b})`,radius:String(r),fill:false};}
 const conic=parseConic(s);if(conic)return {...newItem("conic",index),type:"conic",equation:s,dashed:false,features:true};
 const named=/^([A-Za-z][A-Za-z0-9]*)\s*\(\s*x\s*\)\s*=\s*(.+)$/i.exec(s);
 const expr=named?named[2]:s.replace(/^y\s*=\s*/i,"");
 compileExpr(expr);
 const item:GraphItem={...newItem("function",index),type:"function",expr,from:"",to:"",dashed:false};
 const error=validateItem(item);if(error)throw Error(error);return item;
}
export function graphItemSummary(item:GraphItem):string{
 switch(item.type){
 case "calculus":return CALCULUS_LABELS[item.mode]+" · "+item.expr+(item.mode==="intersection"?" / "+item.other:item.mode==="tangent"||item.mode==="normal"?" @ "+item.at:"");
 case "conic":return item.equation;
 case "function":return "y = "+item.expr;
 case "circle":return "C: "+item.pts+" · r = "+item.radius;
 case "text":return item.text+" · "+item.pts;
 default:return item.pts;
 }
}
