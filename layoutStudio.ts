import type {JSONContent} from "@tiptap/core";
export const layoutPresets=[
 {id:"equal",label:"عمودان متساويان",weights:[1,1]},
 {id:"wide-right",label:"واسع يميناً 60/40",weights:[3,2]},
 {id:"wide-left",label:"واسع يساراً 40/60",weights:[2,3]},
 {id:"two-thirds-right",label:"شرح يميناً ورسم يساراً 70/30",weights:[7,3]},
 {id:"two-thirds-left",label:"رسم يميناً وشرح يساراً 30/70",weights:[3,7]},
 {id:"three",label:"ثلاثة أعمدة",weights:[1,1,1]},
 {id:"stack-text-first",label:"النص أعلى والرسم أسفل",weights:[1,1]},
 {id:"stack-graphic-first",label:"الرسم أعلى والنص أسفل",weights:[1,1]},
 {id:"stack-center",label:"رسم بين فقرتين",weights:[1,1,1]},
 {id:"figure-comparison",label:"رسمان متجاوران للمقارنة",weights:[1,1]},
 {id:"question-side",label:"رسم بجانب منطوق السؤال",weights:[3,2]},
 {id:"solution-side",label:"رسم بجانب خطوات الحل",weights:[7,3]},
 {id:"step-figure",label:"رسم مستقل لكل خطوة",weights:[3,2]},
 {id:"stack-before-after",label:"رسم قبل الحل ورسم بعده",weights:[1,1,1]}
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

export function closestTwoColumnPreset(proportion:number) {
  if (proportion >= .65) return "two-thirds-right";
  if (proportion >= .55) return "wide-right";
  if (proportion >= .45) return "equal";
  if (proportion >= .35) return "wide-left";
  return "two-thirds-left";
}

export function readColumnWidths(value:unknown,count?:number):number[] | undefined {
  if(!Array.isArray(value) || ![2,3].includes(value.length) || (count!==undefined && value.length!==count) ||
    !value.every(width=>Number.isInteger(width)&&width>=1000&&width<=9000) ||
    value.reduce((sum,width)=>sum+width,0)!==10000) return;
  return [...value];
}

export function shiftColumnWidths(widths:number[],index:number,delta:number) {
  const next=[...widths];
  const change=Math.round(Math.min(next[index+1]-1000,Math.max(1000-next[index],delta)));
  next[index]+=change;
  next[index+1]-=change;
  return next;
}
