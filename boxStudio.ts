/** Opt-in publishing styles; legacy educationBlock attributes stay intact. */
export const academicLearningPaletteId = "academic-learning";
export const boxPalettes=[
 {id:"academic-learning",label:"التعلم الأكاديمي — هوية السبورة",primary:"#203E70",secondary:"#287D65",accent:"#287D65",question:"#B33340",surface:"#F3F6FA"},
 {id:"royal",label:"أزرق أكاديمي فاخر",primary:"#17477D",secondary:"#23679A",accent:"#825E1D",question:"#812B49",surface:"#EFF5FC"},
 {id:"emerald",label:"أخضر تعليمي",primary:"#165C50",secondary:"#256D60",accent:"#825E1D",question:"#812B49",surface:"#EFF8F4"},
 {id:"burgundy",label:"خمري وذهبي",primary:"#76243D",secondary:"#8C3C52",accent:"#825E1D",question:"#76243D",surface:"#FAF3F3"},
 {id:"ivory",label:"عاجي كلاسيكي",primary:"#64513B",secondary:"#796443",accent:"#825E1D",question:"#76243D",surface:"#FBF6EB"},
 {id:"math",label:"رياضيات عصرية",primary:"#263F69",secondary:"#47648E",accent:"#825E1D",question:"#882B48",surface:"#F0F3F9"},
 {id:"economy",label:"اقتصادي للطباعة",primary:"#333333",secondary:"#444444",accent:"#444444",question:"#333333",surface:"#FFFFFF"}
] as const;
export const boxKinds:Record<string,string>={
 chapter:"header",lesson:"header",subtitle:"side",definition:"side",concept:"side",law:"header",theorem:"double",proof:"steps",property:"side",rule:"header",example:"floating",solution:"steps",note:"alert",warning:"alert",idea:"floating","ministerial-idea":"floating","ministerial-question":"floating",exercise:"header",check:"comparison",summary:"result",homework:"header",illustration:"double",custom:"floating"
};
export function premiumBox(kind:string,paletteId:string,frame?:string|null){
 const p=boxPalettes.find(p=>p.id===paletteId)??boxPalettes.find(p=>p.id==="royal")!;
 if(p.id===academicLearningPaletteId){
 const green=["note","idea","summary","ministerial-idea"].includes(kind);
 const red=kind==="warning";
 return {appearance:"premium",frame:frame||boxKinds[kind]||"floating",accent:red?p.question:green?p.secondary:p.primary,
 background:red?"#FCF2F2":green?"#F0F7F4":p.surface,radius:5,padding:10,shadow:"none",surface:100,headingColor:null,headingFinish:null};
 }
 const gold=["note","warning","summary"].includes(kind),question=["example","ministerial-question","ministerial-idea"].includes(kind);
 return {appearance:"premium",frame:frame||boxKinds[kind]||"floating",accent:gold?p.accent:question?p.question:p.primary,
 background:p.id==="economy"?"#FFFFFF":gold?"#FCF5E5":question?"#FCF4F6":p.surface,
 radius:10,padding:10,shadow:"none",surface:100,headingColor:null,headingFinish:p.id==="economy"?null:"gradient"};
}

/** Semantic sections override only the new opt-in identity. */
export function exampleSectionDesign(kind:string,role:string,palette:string,frame:string){
 const base=premiumBox(kind,palette,frame);
 if(palette!==academicLearningPaletteId)return base;
 if(role==="given"||role==="required")return {...base,accent:"#B33340",background:"#FCF2F2"};
 if(role==="question")return {...base,accent:"#203E70",background:"#F3F6FA"};
 if(role==="result"||role==="note"||role==="idea")return {...base,accent:"#287D65",background:"#F0F7F4"};
 return {...base,accent:"#203E70",background:"#FFFFFF"};
}
