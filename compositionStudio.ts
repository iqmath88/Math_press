import type {JSONContent} from "@tiptap/core";
import {premiumBox} from "./boxStudio";
import {paragraph} from "./creativeDesign";
import {createLayout} from "./layoutStudio";
export const compositionPresets=[
 {id:"container",label:"حاوية تعليمية"},
 {id:"cards",label:"ثلاث بطاقات تعليمية"},
 {id:"mind-map",label:"خريطة ذهنية مركزية"},
 {id:"math-panel",label:"لوحة شرح ومعادلات ورسم"},
] as const;
function box(title:string,role:string,palette:string,content:JSONContent[],kind="custom"):JSONContent{
 return {type:"educationBlock",attrs:{kind,...premiumBox(kind,palette,role==="container"?"side":"header"),title,compositionRole:role,background:role==="container"?"#F5F6FA":"#FFFFFF",padding:role==="container"?8:5,radius:7},content};
}
function row(preset:string,columns:JSONContent[][]):JSONContent{
 const node=createLayout(preset);return {...node,attrs:{...node.attrs,gap:10,align:preset==="mind-map"?"center":"start"},content:columns.map(content=>({type:"column",content}))};
}
const card=(title:string,palette:string,body="اكتب المحتوى هنا.")=>box(title,"map-card",palette,[paragraph(body)]);
export function createComposition(id:string,palette="royal"):JSONContent{
 if(id==="mind-map"){
  return box("خريطة ذهنية","container",palette,[row("mind-map",[
   [card("الفرع الأول",palette),card("الفرع الثاني",palette),card("الفرع الثالث",palette)],
   [box("الفكرة الأساسية","map-center",palette,[paragraph("السؤال المركزي")])],
   [card("الفرع الرابع","emerald"),card("الفرع الخامس","emerald"),card("الفرع السادس","emerald")]
  ]),paragraph("")]);
 }
 if(id==="cards")return box("المفاهيم الأساسية","container",palette,[row("three",[[card("المفهوم الأول",palette)],[card("المفهوم الثاني","emerald")],[card("حالة خاصة","ivory")]])]);
 if(id==="math-panel")return box("لوحة الشرح الرياضي","container",palette,[row("three",[
  [box("الرسم","panel",palette,[paragraph("أدرج الرسم هنا.")])],
  [box("المعادلات","panel",palette,[{type:"mathBlock",attrs:{latex:"f(x)=x^2"}}])],
  [box("الشرح","panel",palette,[paragraph("اكتب الشرح هنا.")])]
 ])]);
 return box("عنوان الحاوية","container",palette,[paragraph("")]);
}
