import type {JSONContent} from "@tiptap/core";
import {academicLearningPaletteId,premiumBox} from "./boxStudio";
import {paragraph,smartSolvedExample} from "./creativeDesign";
export const academicPagePresets=[
 {id:"opening",label:"افتتاح الفصل"},
 {id:"concept",label:"شرح المفهوم"},
 {id:"rules",label:"القوانين والقواعد"},
 {id:"worked",label:"الأمثلة المحلولة"},
 {id:"ministerial",label:"الأسئلة الوزارية"},
 {id:"practice",label:"التمارين والتقويم"},
 {id:"review",label:"المراجعة والخلاصة"}
] as const;
const math=(latex:string):JSONContent=>({type:"mathBlock",attrs:{latex}});
const box=(kind:string,title:string,content:JSONContent[],palette:string):JSONContent=>({type:"educationBlock",attrs:{kind,...premiumBox(kind,palette),title},content});
export function createAcademicPage(id:string,palette:string=academicLearningPaletteId):JSONContent[]{
 const p=academicPagePresets.find(p=>p.id===id);if(!p)return [];
 const b=(kind:string,title:string,...content:JSONContent[])=>box(kind,title,content,palette);
 const h=(title:string)=>b("lesson",title,{type:"heading",attrs:{level:2},content:[{type:"text",text:"عنوان الموضوع"}]});
 switch(p.id){
 case "opening":return [b("chapter","افتتاح الفصل",{type:"heading",attrs:{level:1},content:[{type:"text",text:"عنوان الفصل"}]},paragraph("الصف: ______"),paragraph("مدرس المادة: ______")),b("concept","تمهيد",paragraph("اكتب مدخل الفصل.")),b("summary","محاور الفصل",paragraph("أضف الموضوعات والأهداف."))];
 case "concept":return [h("شرح المفهوم"),b("definition","التعريف",paragraph("اكتب التعريف الرياضي.")),b("idea","الفكرة الأساسية",paragraph("فسّر المفهوم وربطه بما سبق.")),b("illustration","الرسم التوضيحي",paragraph("أدرج رسماً أو معادلة.")),b("check","اختبر فهمك",paragraph("اكتب سؤالاً قصيراً."))];
 case "rules":return [h("القوانين والقواعد"),b("law","القانون",math("V=x^2h"),paragraph("استبدل العلاقة بالمحتوى المطلوب.")),b("rule","خطوات الاستخدام",paragraph("اكتب شروط القانون وخطوات تطبيقه.")),b("warning","انتبه",paragraph("اكتب خطأً شائعاً."))];
 case "worked":return [h("الأمثلة المحلولة"),smartSolvedExample(1,palette),b("check","اختبر نفسك",paragraph("اكتب مسألة مشابهة."))];
 case "ministerial":return [h("الأسئلة الوزارية"),...Array.from({length:2},(_,i)=>({...b("ministerial-question","السؤال",paragraph("أدرج نص السؤال الوزاري الموثق.")),attrs:{kind:"ministerial-question",...premiumBox("ministerial-question",palette),exampleNumber:String(i+1),sourceTag:"السنة والدور: ______"}}))];
 case "practice":return [h("التمارين والتقويم"),...Array.from({length:3},(_,i)=>b("exercise", "تمرين "+(i+1),paragraph("اكتب السؤال."),paragraph(""),paragraph(""))),b("check","التقويم الذاتي",paragraph("ما المهارة التي أتقنتها؟"))];
 case "review":return [h("المراجعة والخلاصة"),b("summary","أهم الأفكار",paragraph("لخّص المفاهيم.")),b("law","أهم القوانين",math("f'(x)=0")),b("warning","أخطاء شائعة",paragraph("أضف التنبيهات.")),b("check","اختبر نفسك",paragraph("أضف سؤال مراجعة."))];
 }
}
