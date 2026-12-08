import type {JSONContent} from "@tiptap/core";
export const layoutPresets=[
 {id:"equal",label:"عمودان متساويان",weights:[1,1]},
 {id:"wide-right",label:"واسع يميناً 60/40",weights:[3,2]},
 {id:"wide-left",label:"واسع يساراً 40/60",weights:[2,3]},
 {id:"two-thirds-right",label:"شرح يميناً ورسم يساراً 70/30",weights:[7,3]},
 {id:"two-thirds-left",label:"رسم يميناً وشرح يساراً 30/70",weights:[3,7]},
 {id:"three",label:"ثلاثة أعمدة",weights:[1,1,1]},
 {id:"mind-map",label:"خريطة ذهنية مركزية",weights:[5,3,5]}
] as const;
export function layoutWeights(preset:unknown,count:number):readonly number[]{
 const p=layoutPresets.find(p=>p.id===preset&&p.weights.length===count);
 return p?.weights??Array.from({length:count},()=>1);
}
export function layoutGap(gap:unknown):number{return typeof gap==="number"&&Number.isFinite(gap)?Math.min(24,Math.max(0,Math.round(gap))):12;}
export function createLayout(preset:string="equal"):JSONContent{
 const p=layoutPresets.find(p=>p.id===preset)??layoutPresets[0];
 return {type:"columns",attrs:{layout:p.id,gap:12,separator:false,align:"start"},content:p.weights.map(()=>({type:"column",content:[{type:"paragraph"}]}))};
}
export function flattenLayout(node:JSONContent):JSONContent[]{
 return (node.content??[]).flatMap(c=>c.content??[]);
}

/** Integer percentages, minimum 15% per column. Keep the sum exactly 100. */
export function normalizeLayoutWidths(value:unknown,count:number):number[]|null{
 if((count!==2&&count!==3)||!Array.isArray(value)||value.length!==count||
 value.some(v=>typeof v!=="number"||!Number.isFinite(v)||v<15||v>85))return null;
 const rounded=value.map(v=>Math.round(v));
 return rounded.reduce((a,b)=>a+b,0)===100?rounded:null;
}
export function defaultLayoutWidths(preset:unknown,count:number):number[]{
 const weights=layoutWeights(preset,count);const sum=weights.reduce((a,b)=>a+b,0);
 const result=weights.map(w=>Math.round(w/sum*100));result[count-1]+=100-result.reduce((a,b)=>a+b,0);return result;
}
export function resizeLayoutBoundary(widths:number[],boundary:number,delta:number):number[]{
 const valid=normalizeLayoutWidths(widths,widths.length);if(!valid||!Number.isInteger(boundary)||boundary<0||boundary>=valid.length-1||!Number.isFinite(delta))return widths.slice();
 const change=Math.max(15-valid[boundary],Math.min(valid[boundary+1]-15,Math.round(delta)));
 valid[boundary]+=change;valid[boundary+1]-=change;return valid;
}
