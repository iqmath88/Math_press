export const headerTemplates = [
  ["fine-rule", "خط أكاديمي رفيع"], ["double-rule", "خط مزدوج رسمي"],
  ["center-lines", "عنوان مركزي وفواصل"], ["three-zones", "ثلاث مناطق"],
  ["geometry-band", "شريط هندسي"], ["open-frame", "إطار مفتوح"],
  ["side-stripe", "شريط جانبي"], ["asymmetric", "عنوان غير متماثل"],
  ["navy-gold", "كحلي وذهبي"], ["ivory-gold", "عاجي وذهبي"],
  ["floating-title", "عنوان عائم"], ["layered-rules", "طبقات رفيعة"],
  ["math-symbols", "رموز رياضية"], ["coordinate-grid", "شبكة إحداثيات"],
  ["geometry-points", "نقاط هندسية"], ["math-curve", "منحنى رياضي"],
  ["corners", "زوايا هندسية"], ["gradient-rules", "أشرطة متدرجة"],
  ["edge-tab", "تبويب جانبي"], ["chapter-badge", "شارة الفصل"],
  ["formal-mono", "أبيض وأسود رسمي"], ["hairlines", "خطوط اقتصادية"],
  ["single-tone", "أحادي اللون"], ["text-only", "نصي بسيط"]
] as const;

export const footerTemplates = [
  ["center-number", "رقم مركزي"], ["circle-number", "دائرة"], ["square-number", "مربع"],
  ["capsule-number", "كبسولة"], ["gold-number", "شارة ذهبية"], ["corner-number", "رقم عند الزاوية"],
  ["open-number", "إطار مفتوح"], ["band-number", "شريط ملون"], ["ruled-number", "خط أفقي"],
  ["double-number", "خطان متوازيان"], ["teacher-number", "اسم المدرس ورقم الصفحة"],
  ["chapter-number", "عنوان الفصل ورقم الصفحة"], ["three-zones", "ثلاث مناطق"],
  ["formal-rule", "خط أكاديمي رسمي"], ["asymmetric", "تكوين هندسي"],
  ["chapter-lesson", "عنوان الفصل والدرس"], ["transparent", "خلفية هادئة"], ["thin-frame", "إطار رفيع"],
  ["gradient", "تدرج ناعم"], ["math-symbols", "زخرفة رياضية"], ["luxury", "كلاسيكي فاخر"],
  ["mono", "أحادي اللون"], ["economy", "اقتصادي للطباعة"], ["text-only", "نصي بسيط"]
] as const;

export type HeaderTemplate = typeof headerTemplates[number][0];
export type FooterTemplate = typeof footerTemplates[number][0];
export type StudioFurniturePreset = `studio:${HeaderTemplate | ""}:${FooterTemplate | ""}`;

export function studioFurnitureTemplates(value: unknown) {
  if (typeof value !== "string") return;
  const parts = value.split(":");
  if (parts.length !== 3 || parts[0] !== "studio") return;
  const [, header, footer] = parts;
  const head = headerTemplates.find(([id]) => id === header)?.[0];
  const foot = footerTemplates.find(([id]) => id === footer)?.[0];
  if ((!head && header) || (!foot && footer) || (!head && !foot)) return;
  return { header: head, footer: foot };
}

export function studioFurniturePreset(header?: HeaderTemplate, footer?: FooterTemplate): StudioFurniturePreset | undefined {
  return header || footer ? `studio:${header ?? ""}:${footer ?? ""}` : undefined;
}
