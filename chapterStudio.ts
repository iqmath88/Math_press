import type {JSONContent} from "@tiptap/core";
import {premiumBox} from "./boxStudio";
import {paragraph} from "./creativeDesign";

export const chapterPresets=[
 {id:"royal",label:"افتتاحية فصل أكاديمية",kind:"chapter",palette:"royal",frame:"header"},
 {id:"ivory",label:"افتتاحية فصل عاجية ذهبية",kind:"chapter",palette:"ivory",frame:"double"},
 {id:"emerald",label:"افتتاحية فصل خضراء",kind:"chapter",palette:"emerald",frame:"side"},
 {id:"burgundy",label:"افتتاحية فصل خمرية",kind:"chapter",palette:"burgundy",frame:"header"},
 {id:"lesson",label:"عنوان درس مرقم",kind:"lesson",palette:"royal",frame:"header"},
 {id:"divider",label:"فاصل موضوع",kind:"subtitle",palette:"ivory",frame:"side"},
 {id:"economy",label:"افتتاحية اقتصادية",kind:"chapter",palette:"economy",frame:"double"}
] as const;

export function createChapterDesign(id:string):JSONContent {
 const p=chapterPresets.find(item=>item.id===id)??chapterPresets[0];
 const chapter=p.kind==="chapter";
 const heading:JSONContent={type:"heading",attrs:{level:chapter?1:2},content:[{type:"text",text:chapter?"عنوان الفصل":p.kind==="lesson"?"عنوان الدرس":"عنوان الموضوع"}]};
 return {type:"educationBlock",attrs:{kind:p.kind,...premiumBox(p.kind,p.palette,p.frame),title:chapter?"الفصل 1":p.kind==="lesson"?"الدرس 1":"موضوع جديد",sourceTag:chapter?"الرياضيات":null,padding:chapter?18:8,radius:p.palette==="economy"?0:6,headingFinish:null},content:chapter?[heading,paragraph("اكتب مقدمة الفصل هنا."),paragraph("الموضوعات الرئيسة: ______")]:[heading]};
}
