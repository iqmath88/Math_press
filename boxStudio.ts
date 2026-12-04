/** Opt-in publishing styles; legacy educationBlock attributes stay intact. */
export const boxPalettes=[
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
 const p=boxPalettes.find(p=>p.id===paletteId)??boxPalettes[0];
 const gold=["note","warning","summary"].includes(kind),question=["example","ministerial-question","ministerial-idea"].includes(kind);
 return {appearance:"premium",frame:frame||boxKinds[kind]||"floating",accent:gold?p.accent:question?p.question:p.primary,
 background:p.id==="economy"?"#FFFFFF":gold?"#FCF5E5":question?"#FCF4F6":p.surface,
 radius:10,padding:10,shadow:"none",surface:100,headingColor:null,headingFinish:p.id==="economy"?null:"gradient"};
}

export function readBoxWidth(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 40 && value <= 100 ? value : null;
}

export const boxGeometry = {
  minHeightMm: { label: "أدنى ارتفاع (مم)", min: 0, max: 60, property: "--box-min-height", unit: "mm" },
  titleSize: { label: "حجم شارة العنوان", min: 10, max: 36, property: "--box-title-size", unit: "px" },
  numberSize: { label: "حجم شارة الترقيم", min: 8, max: 30, property: "--box-number-size", unit: "px" },
  stripeWidth: { label: "عرض الشريط الجانبي", min: 1, max: 16, property: "--box-stripe-width", unit: "px" }
} as const;
export type BoxGeometryField = keyof typeof boxGeometry;
export const boxGeometryFields = Object.keys(boxGeometry) as BoxGeometryField[];

export function readBoxGeometry(field: BoxGeometryField, value: unknown): number | null {
  const { min, max } = boxGeometry[field];
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;
}
