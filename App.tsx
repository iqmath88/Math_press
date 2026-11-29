import { normalizeNewContent, westernDigits } from "./numerals";
import { localizeImages, portableImages } from "./imageAssets";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { Sigma, Check, AlertTriangle, Trash2, FileText, RotateCcw, Moon, Sun, Layers } from "lucide-react";
import type { EducationalStyle } from "./educationalStyles";
import type { MathPressDocument } from "./types";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { creativeTemplates, makeTemplate, readDocumentIdentity, type SavedCreativeTemplate } from "./creativeDesign";
import { deleteDocument, loadLibrary, saveDocument } from "./storage";
import DocumentEditor from "./Editor";
import PageSettingsDialog, { type PageDesignSection } from "./PageSettingsDialog";
import { MAX_IMPORT_BYTES, preservesSuppliedContent, validateImportedContent } from "./importValidation";
import type { ImportResult } from "./docxImport";

const VERSION = import.meta.env.VITE_APP_VERSION;

type SaveState = "saved" | "saving" | "error";

function safeName(value: string) {
  return (value.trim().replace(/[\\/:*?"<>|]/g, "-") || "mathpress-document").slice(0, 80);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const buildInfo = useRef<HTMLDialogElement>(null);
  const [doc, setDoc] = useState<MathPressDocument>(() => createDocument());
  const [savedDocs, setSavedDocs] = useState<MathPressDocument[]>([]);
  const [migrationBackups, setMigrationBackups] = useState<Map<string, unknown>>(() => new Map());
  const [editorRevision, setEditorRevision] = useState(0);
  const latest = useRef(doc);
  const saveTimer = useRef<number>();
  const queue = useRef({ snapshot: null as MathPressDocument | null, tail: Promise.resolve() });
  const [saveState, setSaveState] = useState<SaveState>("saving");
  const [notice, setNotice] = useState(`مرحبًا بك في MathPress v${VERSION}`);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("mathpress-studio-theme") === "dark"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem("mathpress-studio-theme", dark ? "dark" : "light"); } catch { /* unavailable */ }
  }, [dark]);
  const [lowEffects, setLowEffects] = useState(() => {
    try { return localStorage.getItem("mathpress-studio-effects") === "low"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem("mathpress-studio-effects", lowEffects ? "low" : "standard"); } catch { /* unavailable */ }
  }, [lowEffects]);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showTemplates,setShowTemplates] = useState(false);
  const [templateQuery,setTemplateQuery] = useState("");
  const [savedTemplates,setSavedTemplates] = useState<SavedCreativeTemplate[]>(() => {
    try {
      const values: unknown = JSON.parse(localStorage.getItem("mathpress-creative-templates") ?? "[]");
      return Array.isArray(values) ? values.filter(item => typeof item?.name === "string" &&
        !!validateImportedContent(item.content,true)) : [];
    } catch { return []; }
  });
  const persistTemplates = (next: SavedCreativeTemplate[]) => {
    try {
      localStorage.setItem("mathpress-creative-templates",JSON.stringify(next));
      setSavedTemplates(next);
      return true;
    } catch { setNotice("تعذّر حفظ القوالب في التخزين المحلي."); return false; }
  };
  const exportTemplate = async (item: SavedCreativeTemplate) => {
    try {
      const content = await portableImages(item.content);
      const doc = protectEducationalDocument({...createDocument(item.name),content:item.content,
        creativeDesign:item.design,publishingIdentity:item.identity});
      const blob = new Blob([JSON.stringify({...doc,content})],{type:"application/json"});
      if (blob.size > MAX_IMPORT_BYTES) throw new Error("القالب أكبر من حد الاستيراد.");
      downloadBlob(blob,`${safeName(item.name)}.mathdoc`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "تعذّر تصدير القالب."); }
  };
  const importTemplate = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size>MAX_IMPORT_BYTES) throw new Error();
      const raw = JSON.parse(await file.text());
      const parsed = parseDocument(raw);
      const content = parsed && validateImportedContent(parsed.content);
      if (!parsed || !content || (parsed.schemaVersion>=4 && !preservesSuppliedContent(raw,{...parsed,content}))) throw new Error();
      const name = parsed.title.trim();
      if (!name || savedTemplates.some(item=>item.name===name)) {
        setNotice("اختر اسمًا فريدًا للقالب قبل استيراده.");
        return;
      }
      const local = parsed.schemaVersion>=5 ? await localizeImages(content) : content;
      if (persistTemplates([...savedTemplates,{name,content:local,design:parsed.creativeDesign,identity:parsed.publishingIdentity}]))
        setNotice("تم استيراد القالب دون استبدال المستند المفتوح.");
    } catch { setNotice("تعذّر استيراد القالب. احتُفظ بالمستند والمكتبة."); }
  };
  const [showPageSettings, setShowPageSettings] = useState<PageDesignSection | false>(false);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<{ title: string; result: ImportResult } | null>(null);

  const refreshLibrary = useCallback(async () => {
    try {
      const library = await loadLibrary();
      setSavedDocs(library.documents);
      setMigrationBackups(library.backups);
    } catch { /* قد يكون التخزين غير متاح في التصفح الخاص */ }
  }, []);
  useEffect(() => { void refreshLibrary(); }, [refreshLibrary]);

  const persist = useCallback((snapshot: MathPressDocument) => {
    const state = queue.current;
    if (state.snapshot === snapshot) return;
    state.snapshot = snapshot;
    state.tail = state.tail.then(async () => {
      try {
        await saveDocument(snapshot);
        if (latest.current === snapshot) setSaveState("saved");
      } catch {
        if (state.snapshot === snapshot) state.snapshot = null;
        if (latest.current === snapshot) setSaveState("error");
        setNotice(`تعذر حفظ «${snapshot.title}» محليًا. صدّر نسخة احتياطية قبل إغلاقه.`);
      }
    });
  }, []);

  useEffect(() => {
    if (showLibrary) void refreshLibrary();
  }, [showLibrary, refreshLibrary, saveState]);

  const scheduleSave = useCallback((snapshot: MathPressDocument) => {
    latest.current = snapshot;
    setSaveState("saving");
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => persist(snapshot), 650);
  }, [persist]);

  useLayoutEffect(() => {
    // Editor state owns the live content. UI settings can change independently.
    scheduleSave({ ...doc, content: latest.current.content });
  }, [doc, scheduleSave]);
  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  useEffect(() => {
    const flush = () => persist(latest.current);
    const hide = () => { if (document.visibilityState === "hidden") flush(); };
    const warn = (e: BeforeUnloadEvent) => {
      if (queue.current.snapshot !== latest.current || saveState !== "saved") { flush(); e.preventDefault(); e.returnValue = ""; }
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", warn);
    };
  }, [persist, saveState]);

  const replaceDocument = (next: MathPressDocument) => {
    persist(latest.current);
    latest.current = next;
    setDoc(next);
    setEditorRevision(value => value + 1);
  };

  const onContent = useCallback((content: JSONContent) => {
    scheduleSave({ ...latest.current, content });
  }, [scheduleSave]);
  const onStyles = useCallback((educationalStyles: EducationalStyle[]) => {
    setDoc(old => ({ ...old, educationalStyles }));
  }, []);
  const onNumberStart = useCallback((numberingStart: number) => setDoc(old => ({ ...old, numberingStart })), []);

  const exportMathDoc = async () => {
    const snapshot = latest.current;
    try {
      const content = await portableImages(snapshot.content);
      const blob = new Blob([JSON.stringify({ ...protectEducationalDocument(snapshot), content, updatedAt: new Date().toISOString() }, null, 2)], {type:"application/json;charset=utf-8"});
      if (blob.size > MAX_IMPORT_BYTES) throw new Error("النسخة الاحتياطية أكبر من حد الاستيراد (32 ميغابايت).");
      downloadBlob(blob, `${safeName(snapshot.title)}.mathdoc`);
      setNotice("تم تجهيز نسخة المستند القابلة للتحرير.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "تعذر تصدير المستند."); }
  };

  const openMathDoc = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error("ملف المستند أكبر من 32 ميغابايت.");
      const raw = JSON.parse(await file.text());
      if (raw?.format === "mathpress" && Number.isInteger(raw.schemaVersion) && raw.schemaVersion > 6)
        throw new Error("يتطلب هذا المستند إصدارًا أحدث من MathPress. لم يُستبدل المستند الحالي.");
      const parsed = parseDocument(raw);
      const protectedFormat = parsed != null && parsed.schemaVersion >= 4;
      const content = parsed && validateImportedContent(parsed.content);
      if (protectedFormat && (!content || !preservesSuppliedContent(raw, { ...parsed, content }))) {
        throw new Error("يتضمن ملف MathDoc محتوى أو خصائص غير مدعومة. احتُفظ بالمستند المفتوح وبالملف الأصلي.");
      }
      if (!parsed || !content) throw new Error("صيغة المستند غير معروفة أو غير مكتملة.");
      // Opening a backup must not overwrite the current local editing copy.
      replaceDocument({ ...parsed, id: crypto.randomUUID(), content: parsed.schemaVersion >= 5 ? await localizeImages(content) : content });
      setNotice("تم فتح المستند بنجاح.");
      setShowLibrary(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذر فتح الملف.");
    }
  };

  const openWord = async (file: File) => {
    if (importing) return;
    setImporting(true);
    setNotice(`جارٍ استيراد «${file.name}»…`);
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error("ملف Word أكبر من 32 ميغابايت.");
      const { importDocx } = await import("./docxImport");
      const result = await importDocx(await file.arrayBuffer());
      const title = file.name.replace(/\.docx$/i, "") || "مستند مستورد";
      const fresh = createDocument(title);
      const { scaleDataUrl } = await import("./imageUtil");
      const background = result.background ? await scaleDataUrl(result.background, 2000) : null;
      replaceDocument({
        ...fresh,
        background,
        showPageNumbers: background ? false : fresh.showPageNumbers,
        content: normalizeNewContent(result.content),
        page: result.page ? { ...fresh.page, orientation: result.page.orientation, marginsMm: result.page.marginsMm } : fresh.page
      });
      setReport({ title, result });
      setNotice(`تم استيراد «${file.name}». راجع التقرير.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذر استيراد ملف Word.");
    } finally {
      setImporting(false);
    }
  };

  const print = () => {
    setNotice("اختر «حفظ بتنسيق PDF» من نافذة الطباعة، وراجع عدد الصفحات قبل الحفظ.");
    window.print();
  };

  const status = useMemo(() => ({
    saved: { label: "محفوظ محليًا", icon: <Check size={15} /> },
    saving: { label: "جارٍ الحفظ…", icon: <RotateCcw size={15} className="spin" /> },
    error: { label: "مشكلة في الحفظ", icon: <AlertTriangle size={15} /> }
  }[saveState]), [saveState]);

  return (
    <div className="app-shell" data-theme={dark ? "dark" : "light"} data-effects={lowEffects ? "low" : "standard"}>
      <header className="topbar no-print">
        <div className="brand">
          <div className="brand-mark"><Sigma size={24} /></div>
          <div><strong>MathPress Studio <button type="button" className="version" dir="ltr" title="معلومات الإصدار والبناء" aria-label="معلومات الإصدار" onClick={() => buildInfo.current?.showModal()}>v{VERSION}</button></strong></div>
        </div>
        <input className="document-title-input" value={doc.title} onChange={e => setDoc(old => ({ ...old, title: westernDigits(e.target.value) }))} title="عنوان المستند" aria-label="عنوان المستند" placeholder="عنوان المستند" />
        <div className="glass-view-controls">
        <button type="button" className="studio-theme" title={dark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"} aria-label={dark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"} aria-pressed={dark}
          onClick={() => setDark(value => !value)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button type="button" className="studio-theme" title="تأثيرات بصرية منخفضة" aria-label="تأثيرات بصرية منخفضة"
            aria-pressed={lowEffects} onClick={() => setLowEffects(value => !value)}><Layers size={18} /></button>
        </div>
        <button type="button" className="workspace-templates" title="مكتبة قوالب المستندات" aria-expanded={showTemplates} onClick={()=>setShowTemplates(value=>!value)}>القوالب</button>
        <div className={`save-status ${saveState}`} aria-live="polite">{status.icon}<span>{status.label}</span></div>
      </header>
      <dialog ref={buildInfo} className="build-information no-print" aria-labelledby="build-information-title">
        <h2 id="build-information-title">معلومات الإصدار</h2>
        <dl>
          <dt>إصدار MathPress</dt><dd><bdi>v{VERSION}</bdi></dd>
          <dt>معرّف الالتزام</dt><dd><bdi>{import.meta.env.VITE_APP_BUILD}</bdi></dd>
          <dt>تاريخ البناء</dt><dd><bdi>{import.meta.env.VITE_APP_BUILD_DATE}</bdi></dd>
          <dt>محرك PDF</dt><dd>Print Edition · تصدير نقطي مستقل</dd>
        </dl>
        <form method="dialog"><button type="submit">إغلاق</button></form>
      </dialog>


      {showTemplates && <section className="creative-gallery library-panel no-print" aria-label="مكتبة القوالب">
        <div className="panel-heading"><strong>مكتبة القوالب</strong><button type="button" onClick={()=>setShowTemplates(false)}>إغلاق</button></div>
        <label>البحث <input type="search" value={templateQuery} onChange={event=>setTemplateQuery(event.target.value)}/></label>
        <div className="creative-gallery-grid">
          {creativeTemplates.filter(item=>`${item.name} ${item.category}`.includes(templateQuery)).map(item=>
            <button type="button" key={item.id} onClick={()=>{replaceDocument(makeTemplate(createDocument(),item.id));setShowTemplates(false);}}>
              <small>{item.category}</small><strong>{item.name}</strong>
              <span>{item.content.find(node=>node.type==="educationBlock")?.content?.[0]?.content?.[0]?.text}</span>
            </button>)}
          {savedTemplates.filter(item=>item.name.includes(templateQuery)).map(item=>
            <div className="creative-template-entry" key={item.name}><button type="button" onClick={()=>{
              replaceDocument(protectEducationalDocument({...createDocument(item.name),content:structuredClone(item.content),creativeDesign:item.design,publishingIdentity:readDocumentIdentity(item.identity)}));
              setShowTemplates(false);
            }}>{item.name}</button>
              <button type="button" onClick={()=>void exportTemplate(item)}>تصدير القالب</button>
              <button type="button" onClick={()=>{
                const name = window.prompt("الاسم الجديد للقالب",item.name)?.trim();
                if (!name || name===item.name || savedTemplates.some(other=>other.name===name)) return;
                persistTemplates(savedTemplates.map(other=>other===item?{...item,name}:other));
              }}>إعادة تسمية</button>
              <button type="button" onClick={()=>{
                if(window.confirm(`إزالة القالب «${item.name}» من المكتبة؟`))
                  persistTemplates(savedTemplates.filter(other=>other!==item));
              }}>إزالة القالب</button>
            </div>)}
        </div>
        <label>استيراد قالب <input type="file" accept=".mathdoc,application/json" onChange={event=>{
          const input=event.currentTarget;
          const file=input.files?.[0];
          void importTemplate(file).finally(()=>{if(input.files?.[0]===file) input.value="";});
        }}/></label>
        <button type="button" onClick={()=>{
          const name = window.prompt("اسم القالب",doc.title)?.trim();
          if (!name) return;
          const next = [...savedTemplates.filter(item=>item.name!==name),{name,content:latest.current.content,design:doc.creativeDesign,identity:doc.publishingIdentity}];
          if (persistTemplates(next)) setNotice("تم حفظ القالب على هذا الجهاز.");
        }}>حفظ المستند قالبًا</button>
      </section>}

      {showLibrary && <section className="library-panel no-print">
        <div className="panel-heading"><strong>المستندات المحفوظة على هذا الجهاز</strong><button className="icon-button" onClick={() => setShowLibrary(false)}>إغلاق</button></div>
        {savedDocs.length === 0 ? <p className="muted">لا توجد مستندات محفوظة بعد، أو أن التخزين المحلي غير متاح.</p> :
          savedDocs.map(item => <div className="library-item" key={item.id}>
            <button className="library-open" onClick={() => { if (item.id !== latest.current.id) replaceDocument(item); setShowLibrary(false); setNotice(`تم فتح: ${item.title}`); }}>
              <FileText size={18} /><span><b>{item.title}</b><small>{new Date(item.updatedAt).toLocaleString("ar-IQ", { numberingSystem: "latn" })}</small></span>
            </button>
            {migrationBackups.has(item.id) && <button type="button" onClick={() => {
              const original = migrationBackups.get(item.id);
              downloadBlob(new Blob([JSON.stringify(original, null, 2)], { type: "application/json" }),
                `${safeName(item.title)}-قبل-الترقية.mathdoc`);
            }}>نسخة قبل الترقية</button>}
            <button className="icon-button danger" aria-label={`حذف ${item.title}`} onClick={async () => {
              if (confirm(`حذف «${item.title}» من هذا الجهاز؟`)) { await deleteDocument(item.id); await refreshLibrary(); }
            }}><Trash2 size={16} /></button>
          </div>)}
      </section>}

      <main className="editor-area">
        <DocumentEditor
          key={editorRevision} doc={doc} onDesign={creativeDesign => setDoc(old=>({...old,creativeDesign,publishingIdentity:undefined}))}
          onIdentity={publishingIdentity => setDoc(old=>({...old,publishingIdentity}))} onChange={onContent} onStyles={onStyles} onNumberStart={onNumberStart} onNotice={setNotice}
          actions={{
            onNew: () => { replaceDocument(createDocument()); setNotice("تم إنشاء مستند جديد."); },
            onNewBlank: () => {
              replaceDocument({ ...createDocument("مستند فارغ"), content: { type: "doc", content: [{ type: "paragraph" }] } });
              setNotice("تم إنشاء مستند فارغ.");
            },
            onLibrary: () => setShowLibrary(v => !v),
            onExport: exportMathDoc,
            onOpenFile: f => { void openMathDoc(f); },
            onOpenWord: f => { void openWord(f); },
            onPrint: print,
            onPageSettings: (section: PageDesignSection = "layout") => setShowPageSettings(section),
            onQuickPage: q => setDoc(old => ({
              ...old,
              page: {
                ...old.page,
                orientation: q.orientation ?? old.page.orientation,
                marginsMm: q.marginMm !== undefined
                  ? { top: q.marginMm, bottom: q.marginMm, left: q.marginMm, right: q.marginMm }
                  : old.page.marginsMm
              }
            }))
          }}
        />
      </main>

      {showPageSettings && (
        <PageSettingsDialog
          section={showPageSettings}
          doc={doc}
          onClose={() => setShowPageSettings(false)}
          onApply={patch => { setDoc(old => ({ ...old, ...patch })); setShowPageSettings(false); setNotice("تم تطبيق إعدادات الصفحة."); }}
        />
      )}

      {report && (
        <div className="modal-backdrop no-print" onClick={() => setReport(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="تقرير الاستيراد" onClick={e => e.stopPropagation()}>
            <strong>تم استيراد «{report.title}»</strong>
            <ul className="import-stats">
              <li><b>{report.result.stats.equations}</b> معادلة محوّلة إلى LaTeX قابل للتحرير</li>
              <li><b>{report.result.stats.headings}</b> عنوان · <b>{report.result.stats.paragraphs}</b> فقرة · <b>{report.result.stats.lists}</b> قائمة</li>
              <li><b>{report.result.stats.tables}</b> جدول · <b>{report.result.stats.images}</b> صورة مستوردة</li>
              <li><b>{report.result.stats.unresolvedImages + report.result.stats.mathType}</b> رسم أو معادلة مضمّنة تحتاج مراجعة</li>
            </ul>
            {report.result.warnings.length > 0 && (<>
              <span className="setting-title">ما لم يُنقل أو يحتاج مراجعة</span>
              <ul className="import-warnings">{report.result.warnings.map(w => <li key={w}>{w}</li>)}</ul>
            </>)}
            <p className="muted">راجع المعادلات والجداول بعين المدقق قبل الطباعة، وقارن بالأصل في Word للتأكد.</p>
            <div className="modal-actions"><button type="button" className="primary-action" onClick={() => setReport(null)}>متابعة</button></div>
          </div>
        </div>
      )}

      <footer className="statusbar no-print"><span>{notice}</span><span className="status-right">حفظ محلي · لا يوجد حساب سحابي</span></footer>
    </div>
  );
}
