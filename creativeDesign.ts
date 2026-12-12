import {defaultFurniture,defaultFurnitureDesign} from "./pageFurniture";
import {createLayout} from "./layoutStudio";
import {premiumBox,exampleSectionDesign,academicLearningPaletteId} from "./boxStudio";
import { normalizeNewContent } from "./numerals";
import type { JSONContent } from "@tiptap/core";
import type { MathPressDocument } from "./types";

export const blockTypes = [
  ["chapter","عنوان الفصل"], ["lesson","عنوان الدرس"], ["subtitle","عنوان فرعي"], ["definition","تعريف"],
  ["concept","مفهوم أساسي"], ["law","قانون"], ["theorem","نظرية"], ["proof","برهان"], ["property","خاصية"],
  ["rule","قاعدة"], ["example","مثال"], ["solution","حل"], ["note","ملاحظة"], ["warning","تنبيه"],
  ["idea","فكرة مهمة"], ["ministerial-idea","فكرة وزارية"], ["ministerial-question","سؤال وزاري"],
  ["exercise","تمرين"], ["check","اختبر فهمك"], ["summary","خلاصة"], ["homework","واجب"],
  ["illustration","وسيلة إيضاح"], ["custom","صندوق مخصص"]
] as const;
const blockMarks: Record<(typeof blockTypes)[number][0], string> = {
  chapter: "◆", lesson: "▣", subtitle: "▸", definition: "≔", concept: "◈",
  law: "ƒ", theorem: "⊢", proof: "∎", property: "∝", rule: "⇒",
  example: "◇", solution: "✓", note: "•", warning: "!", idea: "✦",
  "ministerial-idea": "✧", "ministerial-question": "؟", exercise: "✎",
  check: "☑", summary: "≡", homework: "▤", illustration: "△", custom: "□",
};
export const blockMark = (kind: unknown) => blockMarks[blockTypes.find(([id]) => id === kind)?.[0] ?? "custom"];

export const blockLabel = (kind: unknown) => blockTypes.find(([id]) => id === kind)?.[1] ?? "صندوق مخصص";

export const designs = [
  ["academic","أكاديمي أزرق","#193c6b","#eaf2fb","Noto Naskh Arabic","1.65","9px","3px"],
  ["minimal","عصري بسيط","#334155","#f3f5f7","Cairo","1.55","8px","1px"],
  ["emerald","أخضر تعليمي","#135643","#eaf6ef","Cairo","1.72","12px","2px"],
  ["ivory","عاجي وذهبي","#745411","#fff6e1","Amiri","1.8","13px","2px"],
  ["classic","رياضي كلاسيكي","#352b45","#f2eef5","Amiri","1.75","8px","3px"],
  ["economy","اقتصادي للطباعة","#171717","#ffffff","Noto Naskh Arabic","1.5","6px","1px"]
] as const;
export function designVariables(id: unknown): Record<string,string> {
  const design = designs.find(([name]) => name === id);
  if (!design) return {};
  const [, , accent, tint, font, leading, spacing, border] = design;
  return {"--creative-accent":accent,"--creative-tint":tint,"--creative-font":font,
    "--creative-leading":leading,"--creative-spacing":spacing,"--creative-border":border};
}

export const paragraph = (text: string): JSONContent => ({
  type:"paragraph", ...(text ? {content:[{type:"text",text}]} : {})
});
const heading = (text: string): JSONContent => ({type:"heading",attrs:{level:1},content:[{type:"text",text}]});
const equation = (latex: string): JSONContent => ({type:"mathBlock",attrs:{latex}});
export const educationBlock = (kind: string, content = [paragraph("")]): JSONContent =>
  ({type:"educationBlock",attrs:{kind},content});

export const blockFonts = ["Cairo", "Amiri", "Noto Naskh Arabic"] as const;
export type PublishingIdentity = {name:string;accent:string;tint:string;font:typeof blockFonts[number]; typography?:{size:number;leading:number;mathScale:number;spacing:number}; semantic?:boolean};

export function readDocumentIdentity(input: unknown): PublishingIdentity | undefined {
  if (!input || typeof input!=="object") return;
  const {name,accent,tint,font} = input as Record<string,unknown>;
  const color = /^#[0-9a-f]{6}$/i;
  const validFont=blockFonts.find(value=>value===font);
  if (typeof name!=="string" || !name.trim() || name.trim().length>60 || !validFont ||
      typeof accent!=="string" || !color.test(accent) || typeof tint!=="string" || !color.test(tint)) return;
  const typography=(input as PublishingIdentity).typography;
  const bounded=(v:unknown,min:number,max:number)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
  if(typography!==undefined&&(!typography||!bounded(typography.size,10,22)||!bounded(typography.leading,1.2,2)||!bounded(typography.mathScale,80,150)||!bounded(typography.spacing,3,20)))return;
  return {name:name.trim(),accent,tint,font:validFont,...(typography?{typography:{size:typography.size,leading:typography.leading,mathScale:typography.mathScale,spacing:typography.spacing}}:{}),...((input as PublishingIdentity).semantic===true?{semantic:true}:{})};
}

export function identityVariables(identity?:PublishingIdentity):Record<string,string>{
 if(!identity)return {};
 const t=identity.typography;
 return {"--creative-accent":identity.accent,"--creative-tint":identity.tint,"--creative-font":identity.font,
 ...(t?{"--identity-size":t.size+"pt","--creative-leading":String(t.leading),"--identity-math-scale":t.mathScale/100+"em","--creative-spacing":t.spacing+"px"}:{})};
}
export const academicDocumentIdentity:PublishingIdentity={name:"التعلم الأكاديمي",accent:"#203E70",tint:"#F3F6FA",font:"Noto Naskh Arabic",semantic:true,typography:{size:14,leading:1.5,mathScale:110,spacing:9}};

export const blockFrames = ["header", "side", "floating", "double", "steps", "comparison", "result", "alert"] as const;

export function solvedExample(number?: number): JSONContent {
  const example = educationBlock("example", [
    { ...educationBlock("custom", [paragraph("اكتب منطوق المثال هنا."), paragraph("المعطيات: "), paragraph("المطلوب: ")]),
      attrs: {kind:"custom", title:"السؤال", accent:"#9e2431", frame:"floating"} },
    { ...educationBlock("solution", [paragraph("اكتب خطوات الحل هنا.")]),
      attrs: { kind:"solution", title:"الحل", accent:"#193c6b", frame:"steps" } },
    { ...educationBlock("summary", [paragraph("اكتب النتيجة هنا.")]),
      attrs: { kind:"summary", title:"النتيجة النهائية", frame:"result" } }
  ]);
  return { ...example, attrs: { ...example.attrs, exampleNumber: number == null ? null : String(number) } };
}

export function premiumExampleSection(role:string,palette="royal"):JSONContent {
 const sections:Record<string,[string,string,string,string]>={
 question:["custom","السؤال","floating","اكتب منطوق السؤال هنا."],
 given:["definition","المعطيات","side",""],
 required:["concept","المطلوب","side",""],
 step:["solution","خطوة الحل","side",""],
 result:["summary","النتيجة النهائية","result",""],
 idea:["idea","فكرة الحل","side",""],
 diagram:["illustration","الرسم الهندسي","side","أدرج الرسم هنا."],
 note:["note","ملاحظة","alert",""]
 };
 const [kind,title,frame,placeholder]=sections[role]??sections.note;
 return {type:"educationBlock",attrs:{kind,...exampleSectionDesign(kind,role,palette,frame),title,exampleRole:role,examplePalette:palette},content:[paragraph(placeholder)]};
}
export function premiumSolvedExample(number:number,palette="royal",detailed=false):JSONContent {
 const solution:JSONContent={type:"educationBlock",attrs:{kind:"solution",...exampleSectionDesign("solution","solution",palette,"steps"),title:"خطوات الحل",exampleRole:"solution",examplePalette:palette},content:[premiumExampleSection("step",palette)]};
 return {type:"educationBlock",attrs:{kind:"example",...premiumBox("example",palette,"floating"),exampleNumber:String(number),exampleRole:"root",examplePalette:palette},content:[
 premiumExampleSection("question",palette),...(detailed?[premiumExampleSection("given",palette),premiumExampleSection("required",palette)]:[]),solution,premiumExampleSection("result",palette)]};
}

/** Opt-in structured example using the existing editable column engine. */
export function smartSolvedExample(number:number,palette:string=academicLearningPaletteId):JSONContent {
 const root=premiumSolvedExample(number,palette,true);
 const [question,given,required,solution,result]=root.content!;
 const layout=createLayout("wide-right");
 const idea=premiumExampleSection("idea",palette);
 const diagram=premiumExampleSection("diagram",palette);
 return {...root,content:[question,idea,{...layout,attrs:{...layout.attrs,gap:10},content:[
  {type:"column",content:[solution]},
  {type:"column",content:[diagram,given,required]}
 ]},result]};
}

const conicGraph = (caption: string, branches: string[], from = "", to = ""): JSONContent => ({
  type:"graph",attrs:{spec:{xmin:-5,xmax:5,ymin:-5,ymax:5,axes:true,grid:true,equal:true,widthPct:65,caption,
    items:branches.map((expr,index)=>({id:`conic-${index}`,type:"function",expr,color:"#193c6b",dashed:false,from,to}))}}
});

/** A native, editable reference example, using the existing layout and shape nodes. */
export function academicReferenceExample():JSONContent {
 const root=premiumSolvedExample(9,academicLearningPaletteId,true);
 const [question,given,,solution,result]=root.content!;
 question.content=[paragraph("متوازي سطوح مستطيل قاعدته مربعة الشكل، يزداد طول ضلع قاعدته بمعدل 0.3 cm/s، ويتناقص ارتفاعه بمعدل 0.5 cm/s. جد معدل تغير حجمه عندما يكون طول ضلع القاعدة 4 cm والارتفاع 3 cm.")];
 question.attrs={...question.attrs,frame:"floating",hideTitle:true};
 root.attrs={...root.attrs,frame:"header",background:"#FFFFFF"};
 given.content=[equation("\\frac{dx}{dt}=0.3\\,\\mathrm{cm/s}"),equation("\\frac{dh}{dt}=-0.5\\,\\mathrm{cm/s}"),equation("x=4,\\quad h=3"),paragraph("المطلوب"),equation("\\frac{dV}{dt}=?")];
 given.attrs={...given.attrs,title:"المعطيات والمطلوب"};
 const diagram=premiumExampleSection("diagram",academicLearningPaletteId);
 diagram.attrs={...diagram.attrs,hideTitle:true,background:"#FFFFFF"};
 diagram.content=[{type:"studioShape",attrs:{kind:"cuboid",widthMm:45,stroke:"#203E70",weight:2,label:"x × x × h"}}];
 solution.attrs={...solution.attrs,frame:"floating",background:"#FFFFFF"};
 solution.content=[paragraph("نفرض x طول ضلع القاعدة، و h الارتفاع، و V الحجم."),paragraph("بناء العلاقة الرياضية"),equation("V=x^2h"),paragraph("نشتق الطرفين بالنسبة للزمن"),equation("\\frac{dV}{dt}=x^2\\frac{dh}{dt}+2xh\\frac{dx}{dt}"),paragraph("بالتعويض عن المعطيات"),equation("=16(-0.5)+2(4)(3)(0.3)"),equation("=-8+7.2"),equation("\\frac{dV}{dt}=-0.8\\,\\mathrm{cm^3/s}")];
 result.content=[paragraph("يتناقص الحجم بمعدل 0.8 cm³/s.")];
 const idea=premiumExampleSection("idea",academicLearningPaletteId);
 idea.attrs={...idea.attrs,title:"فكرة المثال"};
 idea.content=[paragraph("عندما يكون الحجم حاصل ضرب متغيرين يعتمدان على الزمن، نستخدم قاعدة اشتقاق حاصل الضرب، ولا نعوض عن الأبعاد المتغيرة قبل الاشتقاق.")];
 const layout=createLayout("wide-left");
 layout.content=[{type:"column",content:[diagram,given]},{type:"column",content:[solution]}];
 return {...root,content:[question,layout,result,idea]};
}
/** Reusable starter lesson: native blocks, not a flattened PDF. */
export function relatedRatesStarter():JSONContent[]{
 const p=academicLearningPaletteId;
 const block=(kind:string,title:string,content:JSONContent[]):JSONContent=>({type:"educationBlock",attrs:{kind,...premiumBox(kind,p),title},content});
 return [
  heading("المعدلات المرتبطة بالزمن"),
  block("concept","المفهوم الأساسي",[paragraph("المعدل المرتبط بالزمن هو معدل تغير كمية بالنسبة إلى الزمن. نعبر عنه بالمشتقة بالنسبة إلى t."),equation("\\frac{dV}{dt},\\quad \\frac{dx}{dt}")]),
  block("rule","خطوات الحل",[paragraph("1. نفرض رموزاً للكميات المتغيرة ونحدد المعطيات والمطلوب."),paragraph("2. نكتب العلاقة الرياضية بين الكميات."),paragraph("3. نشتق طرفي العلاقة بالنسبة للزمن."),paragraph("4. نعوض عن قيم الكميات ومعدلاتها في اللحظة المطلوبة."),paragraph("5. نفسر الإشارة ونكتب وحدة القياس.")]),
  block("warning","انتبه",[paragraph("لا تعوض عن قيم الكميات المتغيرة قبل الاشتقاق. معدل التناقص سالب، ووحدات القياس يجب أن تكون متسقة.")]),
  {type:"pageBreak"},heading("المعدلات المرتبطة بالزمن"),academicReferenceExample(),
  {type:"pageBreak"},heading("تدريب وتطبيق"),smartSolvedExample(10,p),
  block("exercise","تمرين",[paragraph("مكعب يزداد طول حرفه بمعدل 2 cm/s. جد معدل تغير حجمه عندما يكون طول حرفه 5 cm.")])
 ];
}
export const creativeTemplates: { id: string; name: string; category: string; design: string; schemaVersion?: 5 | 6; content: JSONContent[] }[] = [
  {id:"related-rates-starter",name:"المعدلات المرتبطة بالزمن — درس جاهز للتحرير",category:"ملزمة",design:"academic",schemaVersion:6,content:relatedRatesStarter()},
  {id:"academic-hamdani",name:"الملزمة الأكاديمية — تصميم الحمداني",category:"ملزمة",design:"academic",schemaVersion:6,content:[heading("المعدلات المرتبطة بالزمن"),academicReferenceExample()]},
  {id:"lesson", name:"تطبيقات التفاضل", category:"ملزمة", design:"academic", schemaVersion:5, content:[
    educationBlock("chapter",[heading("تطبيقات التفاضل"),paragraph("ملزمة الرياضيات"),
      paragraph("الصف: ______    إعداد: ______    العام الدراسي: ______")]),
    educationBlock("summary",[paragraph("اختبارا المشتقتين، القيم القصوى، ومسائل التحسين.")]),
    {type:"pageBreak"},
    heading("تطبيقات التفاضل"), educationBlock("definition",[paragraph("النقطة الحرجة تقع في مجال الدالة وتكون المشتقة عندها صفرًا أو غير موجودة.")]),
    educationBlock("law",[paragraph("نبحث عن تبدّل إشارة المشتقة لتصنيف النقطة الحرجة."),equation("f'(x)=0")]),
    {type:"educationBlock",attrs:{kind:"example",exampleNumber:"1"},content:[
      {type:"educationBlock",attrs:{kind:"custom",title:"السؤال",accent:"#9e2431",frame:"floating"},
        content:[paragraph("أوجد القيمة الصغرى للدالة التربيعية."),equation("f(x)=x^2-4x+5")]},
      {type:"educationBlock",attrs:{kind:"solution",accent:"#193c6b",frame:"steps"},
        content:[equation("f'(x)=2x-4"),paragraph("نحل المعادلة ٢س − ٤ = ٠ فنحصل على س = ٢."),
          paragraph("تتغير إشارة المشتقة من سالبة إلى موجبة عند ٢.")]},
      {type:"educationBlock",attrs:{kind:"summary",title:"النتيجة النهائية",frame:"result"},
        content:[equation("f(2)=1")]}
    ]},
    {type:"pageBreak"}, educationBlock("lesson",[heading("٢. اختبار المشتقة الأولى")]),
    educationBlock("example",[paragraph("صنّف النقاط الحرجة للدالة التكعيبية."),equation("g(x)=x^3-3x")]),
    educationBlock("solution",[equation("g'(x)=3(x-1)(x+1)"),paragraph("المشتقة موجبة خارج الفترة من −١ إلى ١، وسالبة داخلها. عند −١ عظمى محلية، وعند ١ صغرى محلية.")]),
    {type:"graph",attrs:{spec:{xmin:-3,xmax:3,ymin:-4,ymax:4,axes:true,grid:true,equal:false,widthPct:64,
      caption:"منحنى يوضح القيمتين القصويين المحليتين",items:[{id:"derivative-cubic",type:"function",expr:"x^3-3*x",color:"#193c6b",dashed:false,from:"",to:""}]}}},
    {type:"pageBreak"}, educationBlock("lesson",[heading("٣. اختبار المشتقة الثانية")]),
    educationBlock("law",[paragraph("عند نقطة حرجة داخلية: إذا كانت المشتقة الثانية موجبة فهي نقطة صغرى محلية؛ وإذا كانت سالبة فهي نقطة عظمى محلية.")]),
    educationBlock("warning",[paragraph("إذا كانت المشتقة الثانية صفرًا فلا يمكن الحكم بهذا الاختبار وحده.")]),
    educationBlock("example",[equation("h(x)=x^4"),paragraph("المشتقة الثانية تساوي صفرًا عند الصفر، ومع ذلك توجد قيمة صغرى مطلقة عنده.")]),
    {type:"pageBreak"}, educationBlock("lesson",[heading("٤. مسألة المساحة العظمى")]),
    {type:"graph",attrs:{spec:{xmin:-1,xmax:9,ymin:-1,ymax:6,axes:false,grid:false,equal:true,widthPct:58,
      caption:"مستطيل يوضح متغيرَي المسألة",items:[{id:"max-area-rectangle",type:"polygon",pts:"A(0,0) B(8,0) C(8,4) D(0,4)",color:"#135643",fill:true}]}}},
    educationBlock("definition",[paragraph("مستطيل محيطه ٢٠ مترًا. أوجد بُعديه عندما تكون المساحة عظمى.")]),
    educationBlock("solution",[equation("A(x)=x(10-x)"),paragraph("تتغير إشارة المشتقة من موجبة إلى سالبة عند ٥. الشكل المطلوب مربع ضلعُه ٥ أمتار ومساحتُه ٢٥ مترًا مربعًا.")]),
    {type:"pageBreak"}, educationBlock("lesson",[heading("٥. مراجعة وتمارين")]),
    educationBlock("summary",[paragraph("حدّد المجال أولًا ثم النقاط الحرجة. افحص تغير إشارة المشتقة، وقارن قيم الأطراف إذا كان المجال مغلقًا.")]),
    educationBlock("exercise",[paragraph("أوجد القيمتين العظمى والصغرى المطلقَتين للدالة على الفترة [٠، ٤]."),equation("f(x)=x^2-4x+3")]),
    educationBlock("homework",[paragraph("اكتب مثالًا تكون فيه قيمة قصوى عند طرف الفترة، وفسّر لماذا يجب فحص الطرفين.")])
  ]},
  {id:"conics",name:"القطوع المخروطية",category:"ملزمة",design:"classic",content:[
    heading("القطوع المخروطية"),educationBlock("definition",[paragraph("الدائرة مجموعة نقاط المستوى التي تبعد مسافة ثابتة عن المركز.")]),
    educationBlock("law",[equation("x^2+y^2=4"),paragraph("المركز عند الأصل ونصف القطر ٢.")]),
    conicGraph("دائرة نصف قطرها ٢",["sqrt(4-x^2)","-sqrt(4-x^2)"],"-2","2"),
    {type:"pageBreak"},heading("القطع المكافئ"),
    educationBlock("example",[equation("x^2=4y"),paragraph("رأس القطع عند الأصل وبؤرته عند (٠، ١).")]),
    conicGraph("قطع مكافئ مفتوح نحو الأعلى",["x^2/4"]),
    {type:"pageBreak"},heading("القطع الناقص"),
    educationBlock("example",[equation("\\frac{x^2}{9}+\\frac{y^2}{4}=1"),paragraph("نصف المحور الأفقي ٣ ونصف المحور الرأسي ٢.")]),
    conicGraph("قطع ناقص بمحور أكبر أفقي",["2*sqrt(1-x^2/9)","-2*sqrt(1-x^2/9)"],"-3","3"),
    {type:"pageBreak"},heading("القطع الزائد"),
    educationBlock("example",[equation("y^2-x^2=1"),paragraph("رأسا القطع عند (٠، ١) و(٠، −١). المستقيمان ص = س وص = −س مقاربان.")]),
    conicGraph("فرعا قطع زائد بمحور رأسي",["sqrt(1+x^2)","-sqrt(1+x^2)"])
  ]},
  {id:"exam",name:"امتحان رياضيات متعدد الفروع",category:"امتحان",design:"economy",content:[
    heading("ورقة امتحان الرياضيات"), paragraph("المديرية: ______    المدرسة: ______    العام الدراسي: ______"),
    paragraph("المادة: الرياضيات   الصف: ______   الشعبة: ______   الفصل: ______"),
    paragraph("نوع الامتحان: ______   التاريخ: ______   الزمن: ______   الدرجة الكلية: ٤٠   المدرس: ______"),
    educationBlock("note",[paragraph("أجب عن الأسئلة جميعها، وبيّن خطوات الحل.")]),
    {type:"orderedList",attrs:{educationalList:"exam"},content:[
      ["أوجد مشتقة الدالة", "x^3-2x","هل توجد نقطة حرجة عند صفر؟"],
      ["أوجد قيمة التكامل", "\\int_0^1 2x\\,dx","تحقق باستخدام التكامل غير المحدد."],
      ["حل المعادلة", "x^2-5x+6=0","تحقق من الحلّين بالتعويض."],
      ["أوجد النهاية", "\\lim_{x\\to 0}\\frac{\\sin x}{x}","اذكر شرط قياس الزاوية."]
    ].map(([question,latex,branch])=>({type:"listItem",attrs:{points:"10"},content:[
      paragraph(question),equation(latex),
      {type:"orderedList",attrs:{educationalList:"branches"},content:[{type:"listItem",content:[paragraph(branch)]}]}
    ]}))},
    paragraph("مع تمنياتنا بالتوفيق.")
  ]},
  {id:"cover",name:"غلاف الفصل الدراسي",category:"غلاف",design:"ivory",content:[
    educationBlock("chapter",[heading("ملزمة الرياضيات"),paragraph("الفصل الدراسي: ______")]),
    educationBlock("subtitle",[paragraph("الصف: ______     إعداد: ______     العام الدراسي: ______")])
  ]},
  {id:"chapter-calculus",name:"غلاف فصل — التفاضل",category:"غلاف",design:"academic",content:[
    educationBlock("chapter",[heading("الفصل الثالث · تطبيقات التفاضل"),paragraph("ملزمة الرياضيات · السادس العلمي")]),
    educationBlock("subtitle",[paragraph("إعداد: ______   المدرسة: ______   العام الدراسي: ______")]),
    equation("f'(x)=0"),
    educationBlock("summary",[paragraph("في هذا الفصل: التزايد والتناقص، القيم القصوى، والمعدلات المرتبطة بالزمن.")]),
    {type:"pageBreak"},
    educationBlock("lesson",[heading("القيم القصوى المحلية")]),
    educationBlock("definition",[paragraph("تكون قيمة الدالة عظمى محلية إذا كانت أكبر من أو تساوي قيمها في جوار النقطة.")]),
    educationBlock("check",[paragraph("هل كل نقطة تحقق f'(x)=0 نقطة قيمة قصوى؟ علّل إجابتك.")]),
  ]},
  {id:"answer-model",name:"نموذج إجابة — تطبيقات التفاضل",category:"نموذج إجابة",design:"economy",content:[
    heading("نموذج إجابة · تطبيقات التفاضل"),
    paragraph("الصف: ______   الامتحان: ______   الدرجة الكلية: ١٠"),
    educationBlock("exercise",[paragraph("أوجد القيم القصوى للدالة الآتية على الفترة [٠، ٤]."),equation("f(x)=x^2-4x+3")]),
    educationBlock("solution",[paragraph("نشتق الدالة ثم نحدّد النقطة الحرجة داخل الفترة (٣ درجات)."),equation("f'(x)=2x-4=0\\Rightarrow x=2"),
      paragraph("نقارن قيم الدالة عند النقطة الحرجة وطرفي الفترة (٤ درجات)."),equation("f(0)=3,\\quad f(2)=-1,\\quad f(4)=3")]),
    educationBlock("summary",[paragraph("الصغرى −١ عند س = ٢، والعظمى ٣ عند س = ٠ أو س = ٤ (٣ درجات).")]),
  ]},
  {id:"practice",name:"تمارين على القيم القصوى",category:"تمارين",design:"minimal",content:[
    heading("ورقة تمارين: القيم القصوى"),paragraph("الاسم: ______  الصف: ______"),
    educationBlock("exercise",[paragraph("حدّد النقاط الحرجة وصنّفها."),equation("f(x)=x^3-12x")]),
    educationBlock("exercise",[paragraph("أوجد القيم القصوى المطلقة على الفترة المغلقة [٠، ٣]."),equation("g(x)=x^2-4x+1")]),
    educationBlock("check",[paragraph("متى يجب فحص طرفي الفترة؟ وضّح بمثال.")])
  ]},
  {id:"review",name:"مراجعة مركزة في التفاضل",category:"مراجعة",design:"classic",schemaVersion:5,content:[
    heading("مراجعة مركزة في التفاضل"),
    {type:"educationBlock",attrs:{kind:"law",frame:"comparison"},content:[
      paragraph("المشتقة الأولى: راقب اتجاه تغيّر الإشارة عند النقطة الحرجة."),
      paragraph("المشتقة الثانية: افحص إشارتها عند النقطة الساكنة، إن كانت غير صفرية.")
    ]},
    educationBlock("warning",[paragraph("يشترط اختبار المشتقة الثانية أن تكون المشتقة الأولى صفرًا عند النقطة محل الدراسة.")]),
    conicGraph("منحنى الدالة التربيعية",["x^2-4*x+5"],"-1","5"),
    educationBlock("exercise",[paragraph("قارن بين ناتجَي الاختبارين عند رأس المنحنى."),equation("f(x)=x^2-4x+5")])
  ]},
  {id:"rules",name:"ورقة قوانين التفاضل",category:"ورقة عمل",design:"emerald",content:[
    heading("قوانين التفاضل"),educationBlock("law",[paragraph("قاعدة القوة"),equation("\\frac{d}{dx}x^n=nx^{n-1}")]),
    educationBlock("law",[paragraph("قاعدة حاصل الضرب"),equation("(uv)'=u'v+uv'")]),
    educationBlock("check",[paragraph("استخدم القاعدتين لتفاضل الدالة الآتية."),equation("f(x)=x^2(x+1)")])
  ]}
];

export type SavedCreativeTemplate = { name: string; content: JSONContent; design?: string; identity?: PublishingIdentity };
export function makeTemplate(doc: MathPressDocument, id: string): MathPressDocument {
  const template = creativeTemplates.find(item => item.id === id);
  if (!template) return doc;
  return {...doc, title:template.name, schemaVersion:template.schemaVersion ?? 4,
    ...((id==="academic-hamdani"||id==="related-rates-starter")?{page:{size:"A4" as const,orientation:"portrait" as const,marginsMm:{top:15,bottom:15,right:12,left:12}},headerText:"الفصل الثالث | تطبيقات التفاضل",footerText:"مدرس الرياضيات: فائز جواد الحمداني",showPageNumbers:true,background:null,pageFrame:undefined,watermark:undefined,publishingIdentity:structuredClone(academicDocumentIdentity),pageFurniture:{...defaultFurniture,preset:"academic" as const,numberStyle:"academic" as const,headerEnd:"السادس العلمي",rule:true,design:{...defaultFurnitureDesign}}}:{}),
    creativeDesign:template.design, content:normalizeNewContent({type:"doc",content:structuredClone(template.content)})};
}
