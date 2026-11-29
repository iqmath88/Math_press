import { useMemo } from "react";
type V=[number,number,number];
type Face={a:V;b:V;c:V};
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:V):V=>{const n=Math.hypot(...a)||1;return [a[0]/n,a[1]/n,a[2]/n];};
export function conePoint(h:number,t:number):V{const r=Math.abs(h)*.72;return [r*Math.cos(t),h,r*Math.sin(t)];}
function mesh(kind:string):Face[]{
 const faces:Face[]=[];
 const point=(u:number,v:number):V=>{
  if(kind==="cone")return conePoint(v*2-1,u*Math.PI*2);
  if(kind==="torus"){const t=u*Math.PI*2,p=v*Math.PI*2,r=.69+.26*Math.cos(p);return [r*Math.cos(t),.26*Math.sin(p),r*Math.sin(t)];}
  if(kind==="sphere"){const t=u*Math.PI*2,p=v*Math.PI;return [Math.sin(p)*Math.cos(t)*.88,Math.cos(p)*.88,Math.sin(p)*Math.sin(t)*.88];}
  const x=(u*2-1)*.9,z=(v*2-1)*.9;return [x,.65*(x*x-z*z),z];
 };
 const n=kind==="cone"?48:40,m=kind==="cone"?20:24;
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=point(i/n,j/m),b=point((i+1)/n,j/m),c=point((i+1)/n,(j+1)/m),d=point(i/n,(j+1)/m);faces.push({a,b,c},{a,b:c,c:d});}
 return faces;
}
export default function CoverGeometry({kind="cone",azimuth=25,elevation=14,light=35,material="metal",accent="#7acac0"}:{kind?:string;azimuth?:number;elevation?:number;light?:number;material?:string;accent?:string}){
 const model=useMemo(()=>mesh(kind),[kind]);
 const a=azimuth*Math.PI/180,b=elevation*Math.PI/180;
 const rotate=([x,y,z]:V):V=>{const X=x*Math.cos(a)+z*Math.sin(a),Z=-x*Math.sin(a)+z*Math.cos(a);return [X,y*Math.cos(b)-Z*Math.sin(b),y*Math.sin(b)+Z*Math.cos(b)];};
 const project=([x,y,z]:V)=>[350+215*x/(1+z*.12),635-205*y/(1+z*.12)];
 const color=/^#[0-9a-f]{6}$/i.test(accent)?accent:"#7acac0";
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const L=unit([Math.cos(light*Math.PI/180),.8,Math.sin(light*Math.PI/180)]);
 const polygons=model.map(f=>{const a=rotate(f.a),b=rotate(f.b),c=rotate(f.c),n=unit(cross(sub(b,a),sub(c,a)));const diffuse=Math.abs(n[0]*L[0]+n[1]*L[1]+n[2]*L[2]);const highlight=material==="metal"?Math.pow(diffuse,14)*.52:material==="glass"?Math.pow(1-Math.abs(n[2]),3)*.6:0;const shade=.23+.72*diffuse;return {z:(a[2]+b[2]+c[2])/3,points:[a,b,c].map(p=>project(p).map(v=>v.toFixed(2)).join(",")).join(" "),fill:"rgb("+rgb.map(v=>Math.round(Math.min(255,v*shade+255*highlight))).join(",")+")"};}).sort((a,b)=>b.z-a.z);
 // For a plane h = h0 + slope*x with h0 positive and |slope*.72| < 1,
 // the analytic cone intersection is a closed ellipse on the upper nappe.
 const h0=.38,slope=.36;
 const section=Array.from({length:97},(_,i)=>{const t=i/96*Math.PI*2;const h=h0/(1-slope*.72*Math.cos(t));return project(rotate(conePoint(h,t))).map(v=>v.toFixed(2)).join(",");}).join(" ");
 return <g><ellipse cx="350" cy="852" rx="155" ry="14" fill="#000" opacity=".13"/>{polygons.map((p,i)=><polygon key={i} points={p.points} fill={p.fill} stroke={p.fill} strokeWidth=".65" opacity={material==="glass"?.38:1}/>)}{kind==="cone"&&<polyline points={section} stroke="#fff4d2" strokeWidth="3.5" fill="none" strokeLinejoin="round"/>}</g>;
}
