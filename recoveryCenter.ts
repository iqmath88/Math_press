import { exportArchive, exportRecovery, listRecovery, RecoveryError, type RecoveryItem } from "./recoveryData";

const labels = { document: "مستند محفوظ", draft: "مسودة استرداد", backup: "نسخة قبل الترقية", unknown: "سجل غير معروف" };
const errors: Record<RecoveryError["code"], string> = {
  unavailable: "تعذّر الوصول إلى التخزين المحلي. لم يُجرَ أي تعديل.",
  blocked: "التخزين مشغول في نافذة أخرى. احفظ عملك وأغلق النوافذ الأخرى ثم حاول مجددًا.",
  timeout: "استغرقت قراءة التخزين وقتًا أطول من المتوقع. لم يُجرَ أي تعديل.",
  schema: "بنية التخزين غير معروفة. لم تُجرَ أي ترقية أو إصلاح تلقائي.",
  missing: "لم يعد السجل موجودًا. حدّث القائمة وحاول مجددًا.",
  unsupported: "صيغة هذا السجل غير مدعومة بهذا النوع من التصدير. جرّب النسخة الخام.",
  oversize: "يتجاوز الملف حد التصدير الآمن (32 ميغابايت لـ MathDoc و64 للنسخة الخام أو الجماعية). لم تُنزّل نسخة ناقصة.",
  asset: "تعذّر العثور على أصل صورة محلية. يمكنك تنزيل النسخة الخام مع قائمة الصور المفقودة."
};
const message = (error: unknown) => error instanceof RecoveryError ? errors[error.code] : "تعذّر تنفيذ العملية. بقيت السجلات المحلية دون تعديل.";
function button(text: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.style.cssText = "font:inherit;padding:8px 12px;border:1px solid #b4a48f;border-radius:6px;background:#fff;color:#29251f;cursor:pointer";
  element.onclick = action;
  return element;
}
function filename(item: RecoveryItem, raw: boolean) {
  const name = item.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 80) || "مستند";
  return name + (item.kind === "draft" ? "-مسودة" : item.kind === "backup" ? "-قبل-الترقية" : "") + (raw ? ".mathrecovery.json" : ".mathdoc");
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function mountRecoveryCenter(host: HTMLElement) {
  host.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = "مركز استرداد المستندات";
  const info = document.createElement("p");
  info.textContent = "القراءة فقط. يمكنك تصدير المستندات والمسودات، ثم فتح ملف MathDoc في المحرر كنسخة جديدة بعد عودته للعمل. النسخة الخام مخصصة للاسترداد اليدوي ولا تُستورد مباشرة.";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const list = document.createElement("div");
  list.style.cssText = "display:grid;gap:10px;margin-top:10px";
  let busy = false;
  let filter = "";
  let items: RecoveryItem[] = [];
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "بحث في المستندات والمسودات";
  search.setAttribute("aria-label", search.placeholder);
  search.style.cssText = "font:inherit;width:100%;box-sizing:border-box;padding:8px;margin:10px 0;border:1px solid #b4a48f;border-radius:6px";
  search.oninput = () => { filter = search.value.trim(); render(); };
  const bulk = button("تنزيل نسخة احتياطية للمكتبة", () => void (async () => {
    if (busy) return;
    lock(true);
    status.textContent = "جارٍ تجهيز النسخة الجماعية…";
    try {
      const result = await exportArchive();
      download(result.blob,"MathPress-library.mathbackup");
      status.textContent = "تم تجهيز النسخة الجماعية: "+result.count+" سجل؛ أصول صور مفقودة: "+result.missing+".";
    } catch(error) { status.textContent = message(error); }
    finally { lock(false); }
  })());
  const refresh = button("تحديث قائمة الاسترداد", () => void load());
  function lock(value: boolean) {
    busy = value;
    for (const control of host.querySelectorAll<HTMLButtonElement>("button")) control.disabled = value;
  }
  async function save(item: RecoveryItem, raw: boolean) {
    if (busy) return;
    lock(true);
    status.textContent = "جارٍ تجهيز النسخة…";
    try {
      const result = await exportRecovery(item.key, raw);
      download(result.blob, filename(item, raw));
      status.textContent = result.missing ? "تم تجهيز النسخة الخام، لكن بعض أصول الصور مفقودة؛ الملف يوضحها." : "تم تجهيز ملف الاسترداد للتنزيل. لم يُعدّل السجل الأصلي.";
    } catch (error) { status.textContent = message(error); }
    finally { lock(false); }
  }
  function render() {
    list.replaceChildren();
    for (const item of items.filter(item => item.title.includes(filter))) {
      const row = document.createElement("article");
      row.style.cssText = "padding:12px;border:1px solid #ded3c6;border-radius:8px;overflow-wrap:anywhere";
      const title = document.createElement("strong");
      title.textContent = item.title;
      const meta = document.createElement("p");
      meta.style.cssText = "margin:4px 0 10px;color:#695c4f;font-size:14px";
      meta.textContent = [labels[item.kind], item.version !== undefined ? "MathDoc " + item.version : "", item.date ?? ""].filter(Boolean).join(" · ");
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
      const portable = button("تنزيل MathDoc", () => void save(item, false));
      portable.setAttribute("aria-label", "تنزيل MathDoc: " + item.title);
      portable.disabled = busy;
      const raw = button("تنزيل نسخة خام", () => void save(item, true));
      raw.setAttribute("aria-label", "تنزيل نسخة خام: " + item.title);
      raw.disabled = busy;
      if (item.kind !== "unknown" && [1,2,3,4,5,6].includes(item.version ?? 0)) actions.append(portable);
      actions.append(raw);
      row.append(title, meta, actions);
      list.append(row);
    }
  }
  async function load() {
    if (busy) return;
    lock(true);
    status.textContent = "جارٍ قراءة سجلات الاسترداد…";
    try {
      items = await listRecovery();
      status.textContent = items.length ? "السجلات المتاحة للاسترداد: " + items.length : "لا توجد مستندات محفوظة في هذا المتصفح.";
      render();
    } catch (error) {
      items = []; render();
      status.textContent = message(error);
    } finally { lock(false); }
  }
  host.append(heading, info, refresh, bulk, search, status, list);
  void load();
}
