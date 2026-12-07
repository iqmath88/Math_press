export const breakReasons = {
  manual: "فاصل يدوي",
  requested: "سياسة بدء صفحة جديدة",
  fixed: "حد صفحة تصميم ثابتة",
  block: "كتلة لا تتسع في المساحة المتبقية",
  together: "إبقاء الكتلة كاملة",
  pair: "إبقاء العنصر مع التالي",
  lines: "تقسيم فقرة عند حدود الأسطر",
  widows: "حماية أسطر بداية الفقرة أو نهايتها",
  table: "استمرار صفوف الجدول",
  list: "استمرار القائمة",
  section: "إبقاء القسم أو خطوة الحل كاملة",
  nested: "استمرار صندوق متداخل"
} as const;

export type PaginationBreak = {
  afterPage: number;
  reason: keyof typeof breakReasons;
  available: number;
  used: number;
  nextHeight: number | null;
  element: string | null;
  policy: string | null;
};
