import type {JSONContent} from "@tiptap/core";
import {paragraph} from "./creativeDesign";
export const tableThemes=[
 {id:"royal",label:"أزرق أكاديمي",header:"#17477D",stripe:"#EFF5FC",border:"#9DB1CA"},
 {id:"emerald",label:"أخضر تعليمي",header:"#165C50",stripe:"#EFF8F4",border:"#9ABDB1"},
 {id:"burgundy",label:"خمري",header:"#76243D",stripe:"#FAF3F3",border:"#C5A3AE"},
 {id:"ivory",label:"عاجي وذهبي",header:"#64513B",stripe:"#FBF6EB",border:"#C7B795"},
 {id:"economy",label:"اقتصادي",header:"#FFFFFF",stripe:"#FFFFFF",border:"#666666"}
] as const;
export const tableTemplates=[
 {id:"blank",label:"جدول تعليمي فارغ"},
 {id:"trig",label:"قيم النسب المثلثية"},
 {id:"sign",label:"جدول الإشارات"},
 {id:"values",label:"جدول قيم الدالة"},
 {id:"compare",label:"جدول مقارنة"}
] as const;
type Entry=string|{latex:string};
const m=(latex:string)=>({latex});
const data:Record<string,Entry[][]>={
 blank:[["العنوان الأول","العنوان الثاني","العنوان الثالث"],["","",""],["","",""]],
 trig:[[m("\\theta"),m("0"),m("\\frac{\\pi}{6}"),m("\\frac{\\pi}{4}"),m("\\frac{\\pi}{3}"),m("\\frac{\\pi}{2}")],
 [m("\\sin\\theta"),m("0"),m("\\frac12"),m("\\frac{\\sqrt2}{2}"),m("\\frac{\\sqrt3}{2}"),m("1")],
 [m("\\cos\\theta"),m("1"),m("\\frac{\\sqrt3}{2}"),m("\\frac{\\sqrt2}{2}"),m("\\frac12"),m("0")],
 [m("\\tan\\theta"),m("0"),m("\\frac{\\sqrt3}{3}"),m("1"),m("\\sqrt3"),"غير معرّفة"]],
 sign:[[m("x"),m("x<0"),m("x=0"),m("x>0")],[m("f'(x)=2x"),m("-"),m("0"),m("+")],["سلوك الدالة","تناقص","قيمة صغرى","تزايد"]],
 values:[[m("x"),m("-2"),m("-1"),m("0"),m("1"),m("2")],[m("f(x)=x^2"),m("4"),m("1"),m("0"),m("1"),m("4")]],
 compare:[["وجه المقارنة","الحالة الأولى","الحالة الثانية"],["التعريف","",""],["الخصائص","",""],["مثال","",""]]
};
export function createStudioTable(template:string,theme="royal"):JSONContent{
 const rows=data[template]??data.blank;
 return {type:"table",attrs:{studioTheme:tableThemes.some(t=>t.id===theme)?theme:"royal",studioStripe:true,studioDensity:"compact",studioBorder:"grid"},content:rows.map((row,i)=>({type:"tableRow",content:row.map(entry=>({type:i===0?"tableHeader":"tableCell",attrs:{cellAlign:"center"},content:[typeof entry==="string"?paragraph(entry):{type:"paragraph",content:[{type:"mathInline",attrs:{latex:entry.latex}}]}]}))}))};
}
export function tableThemeVariables(id:unknown):Record<string,string>{
 const t=tableThemes.find(t=>t.id===id);return t?{"data-studio-table":t.id,style:`--table-header:${t.header};--table-stripe:${t.stripe};--table-border:${t.border}`}:{};
}
