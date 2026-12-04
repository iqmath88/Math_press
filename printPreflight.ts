export type PrintAdvisory = {
  page?: number;
  severity: "error" | "warning" | "info";
  message: string;
};

export function printAdvisories(target: HTMLElement, widthMm: number, heightMm: number, hasCover: boolean): PrintAdvisory[] {
  const findings: PrintAdvisory[] = [];
  const sheets = [...target.querySelectorAll<HTMLElement>(".print-sheet")];
  sheets.forEach((sheet, index) => {
    const body = sheet.querySelector(".print-sheet-content");
    if (!body) return;
    const page = index + 1;
    if (!body.querySelector('[data-fixed-role="blank"]') && !body.textContent?.trim() && !body.querySelector("img, svg, canvas, math-field, table, hr, .graph-node"))
      findings.push({ page, severity: "warning", message: "لا يظهر محتوى في متن هذه الصفحة. تحقق من فواصل الصفحات." });

    if ([...sheet.querySelectorAll("img")].some(image => !image.complete || !image.naturalWidth))
      findings.push({ page, severity: "error", message: "تعذر تحميل صورة في هذه الصفحة." });
    if (sheet.classList.contains("print-sheet-overflow"))
      findings.push({ page, severity: "error", message: "توجد كتلة تتجاوز المساحة الطباعية في هذه الصفحة." });

    const paperWidth = sheet.getBoundingClientRect().width;
    if (!paperWidth) return;
    let minimumDpi = Infinity;
    for (const image of body.querySelectorAll("img")) {
      if (!image.complete || !image.naturalWidth) continue;
      const physicalWidth = image.getBoundingClientRect().width / paperWidth * widthMm / 25.4;
      const originalWidth = Number(image.dataset.originalWidth) || image.naturalWidth;
      if (physicalWidth > 0) minimumDpi = Math.min(minimumDpi, originalWidth / physicalWidth);
    }
    if (minimumDpi < 150)
      findings.push({ page, severity: "warning", message: `قد تظهر صورة بدقة منخفضة. الدقة المقدرة: ${Math.round(minimumDpi)} DPI.` });
  });

  for (const role of ["front", "back"] as const) {
    const covers = sheets.flatMap((sheet, index) => sheet.querySelector(`[data-fixed-role="${role}"]`) ? [index + 1] : []);
    const duplicate = covers.slice(role === "front" && hasCover ? 0 : 1);
    for (const page of duplicate) findings.push({ page, severity: "warning",
      message: role === "front" ? "يوجد أكثر من غلاف أمامي في مشروع الطباعة." : "يوجد أكثر من غلاف خلفي في مشروع الطباعة." });
  }

  if (hasCover && (Math.abs(widthMm - 210) > .1 || Math.abs(heightMm - 297) > .1))
    findings.push({ severity: "info", message: "الغلاف A4 عمودي. يختلف مقاسه أو اتجاهه عن صفحات المتن عند إرفاقه في PDF." });
  return findings;
}
