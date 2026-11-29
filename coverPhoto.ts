/** Remove only background-coloured pixels connected to the image border.
 * Original image bytes remain untouched. This is not portrait segmentation.
 */
export function clearEdgeBackground(data:Uint8ClampedArray,width:number,height:number,tolerance:number){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length!==width*height*4)throw Error("Invalid image dimensions");
 const count=width*height;if(count>12_000_000)throw Error("الصورة كبيرة جداً لمعالجة الخلفية محلياً؛ استخدم نسخة لا تتجاوز 12 مليون بكسل.");
 const corners=[0,width-1,(height-1)*width,count-1];
 // Choose the corner colour supported by the most other corners.
 const distance=(a:number,b:number)=>Math.hypot(data[a*4]-data[b*4],data[a*4+1]-data[b*4+1],data[a*4+2]-data[b*4+2]);
 const t=Math.max(0,Math.min(160,tolerance));
 let reference=corners[0],best=-1;
 for(const c of corners){const score=corners.filter(k=>distance(c,k)<=t).length;if(score>best){reference=c;best=score;}}
 const seen=new Uint8Array(count),queue=new Uint32Array(count);let head=0,tail=0;
 const visit=(i:number)=>{if(seen[i])return;seen[i]=1;if(data[i*4+3]===0||distance(i,reference)<=t)queue[tail++]=i;};
 for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
 for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
 while(head<tail){const i=queue[head++];data[i*4+3]=0;const x=i%width;if(x>0)visit(i-1);if(x<width-1)visit(i+1);if(i>=width)visit(i-width);if(i<count-width)visit(i+width);}
 return tail;
}
export async function removePhotoBackground(src:string,tolerance:number){
 const image=new Image();image.src=src;await image.decode();
 const w=image.naturalWidth,h=image.naturalHeight;if(w*h>12_000_000)throw Error("إزالة الخلفية تدعم حتى 12 مليون بكسل دون تصغير الأصل.");
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
 try{const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("تعذرت معالجة الصورة");ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,w,h);clearEdgeBackground(pixels.data,w,h,tolerance);ctx.putImageData(pixels,0,0);return canvas.toDataURL("image/png");}finally{canvas.width=canvas.height=1;}
}
export type CoverHistory<T>={past:T[];present:T;future:T[];group:string|null;at:number};
export type CoverAction<T>={type:"set";update:T|((v:T)=>T);group:string|null;at:number}|{type:"undo"|"redo"}|{type:"reset";value:T};
export function initialCoverHistory<T>(present:T):CoverHistory<T>{return {past:[],present,future:[],group:null,at:0};}
export function coverHistory<T>(state:CoverHistory<T>,action:CoverAction<T>):CoverHistory<T>{
 if(action.type==="reset")return initialCoverHistory(action.value);
 if(action.type==="undo"){if(!state.past.length)return state;return {past:state.past.slice(0,-1),present:state.past[state.past.length-1],future:[state.present,...state.future],group:null,at:0};}
 if(action.type==="redo"){if(!state.future.length)return state;return {past:[...state.past,state.present].slice(-25),present:state.future[0],future:state.future.slice(1),group:null,at:0};}
 if(action.type!=="set")return state;
 const next=typeof action.update==="function"?(action.update as (v:T)=>T)(state.present):action.update;
 if(next===state.present)return state;
 const merge=action.group!==null&&action.group===state.group&&action.at-state.at<1200;
 return {past:merge?state.past:[...state.past,state.present].slice(-25),present:next,future:[],group:action.group,at:action.at};
}
