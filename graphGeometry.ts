import {newItem,parsePoints,type GraphItem,type ParsedPoint} from "./graphSpec";
export type XY={x:number;y:number};
export type GeometryTool="points"|"segment"|"line"|"circle"|"polygon"|"angle";
export function pointNames(items:GraphItem[]){return new Set(items.flatMap(i=>{if(!("pts" in i))return [];try{return parsePoints(i.pts).map(p=>p.name);}catch{return [];}}));}
const finite=(p:XY)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
export function roundPoint(p:XY,snap:boolean):XY {const round=(n:number)=>snap?Math.round(n):Number(n.toPrecision(7));return {x:round(p.x),y:round(p.y)};}
export function buildGeometry(tool:GeometryTool,points:XY[],items:GraphItem[]):GraphItem{
 const min=tool==="points"?1:tool==="polygon"||tool==="angle"?3:2;
 if(points.length<min||(tool!=="polygon"&&points.length!==min)||points.some(p=>!finite(p)))throw Error("عدد النقاط أو إحداثياتها غير صالحة.");
 if(new Set(points.map(p=>JSON.stringify([p.x,p.y]))).size!==points.length)throw Error("اختر نقاطاً مختلفة.");
 const names=pointNames(items);let index=0;
 const name=()=>{let n:string;do{n=String.fromCharCode(65+index%26)+(index>=26?Math.floor(index/26):"");index++;}while(names.has(n));names.add(n);return n;};
 const named=(p:XY)=>name()+"("+p.x+","+p.y+")";
 const base=newItem(tool,items.length);
 if(tool==="circle")return {...base,type:"circle",pts:named(points[0]),radius:String(Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y)),fill:false};
 const pts=points.map(named).join(" ");
 if(tool==="angle"){const [a,b,c]=points;const u={x:a.x-b.x,y:a.y-b.y},v={x:c.x-b.x,y:c.y-b.y};const angle=Math.atan2(Math.abs(u.x*v.y-u.y*v.x),u.x*v.x+u.y*v.y)*180/Math.PI;return {...base,type:"angle",pts,label:Number(angle.toFixed(1))+"°"};}
 if(tool==="polygon"){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}if(Math.abs(area)<1e-10)throw Error("المضلع يحتاج مساحة غير صفرية.");return {...base,type:"polygon",pts,fill:true};}
 if(tool==="points")return {...base,type:"points",pts};
 return {...base,type:tool,pts,dashed:false};
}
export function moveStandalonePoint(item:GraphItem,index:number,p:XY):GraphItem{
 if(item.type!=="points"||!finite(p))return item;
 const pts=parsePoints(item.pts);if(!pts[index])return item;
 const next:ParsedPoint[]=pts.map((q,i)=>i===index?{...q,...p}:q);
 return {...item,pts:next.map(q=>q.name+"("+q.x+","+q.y+")").join(" ")};
}
