import { normalizeNewContent, westernDigits } from "./numerals";
import { localizeImages, portableImages } from "./imageAssets";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { Sigma, Check, AlertTriangle, Trash2, FileText, RotateCcw, Moon, Sun, Layers, BookOpen, Search, LayoutTemplate, Download } from "lucide-react";
import type { EducationalStyle } from "./educationalStyles";
import type { MathPressDocument } from "./types";
import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import { creativeTemplates, makeTemplate, readDocumentIdentity, type SavedCreativeTemplate } from "./creativeDesign";
import { deleteDocument, DocumentConflict, loadLibrary, rememberActiveDocument, saveDocument } from "./storage";
import DocumentEditor from "./Editor";
import LibraryBackup from "./LibraryBackup";
import { startup } from "./startup";
import PageSettingsDialog, { type PageDesignSection } from "./PageSettingsDialog";
import { MAX_IMPORT_BYTES, preservesSuppliedContent, validateImportedContent } from "./importValidation";
import type { ImportResult } from "./docxImport";

const CoverStudio = lazy(() => import("./CoverStudio"));

const VERSION = import.meta.env.VITE_APP_VERSION;

type SaveState = "new" | "saved" | "saving" | "recovery" | "error";
type Library = Awaited<ReturnType<typeof loadLibrary>>;
const SAVE_IDLE_MS = 650;
const SAVE_MAX_MS = 2500;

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
  const maxTimer = useRef<number>();
  const revisions = useRef(new Map<string, string>());
  const libraryRevisions = useRef(new Map<string, string>());
  const migrationRequired = useRef(new Set<string>());
  const writer = useRef(crypto.randomUUID());
  const recoveryToAccept = useRef<string | undefined>();
  const draft = useRef<(() => JSONContent | null) | null>(null);
  const committed = useRef(doc);
  const needsSave = useRef(false);
  const selectionRequest = useRef(0);
  const queue = useRef({ tail: Promise.resolve(true), sequence: 0 });
  const [ready, setReady] = useState(false);
  const [startupError, setStartupError] = useState(false);
  const [recovery, setRecovery] = useState<Library["recovery"]>([]);
  const [saveState, setSaveState] = useState<SaveState>("new");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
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
  const [showCoverStudio,setShowCoverStudio] = useState(false);
  const [templateQuery,setTemplateQuery] = useState("");
  const [libraryQuery,setLibraryQuery] = useState("");
  const [librarySort,setLibrarySort] = useState("recent");
  const [templateCategory,setTemplateCategory] = useState("");
  const visibleDocs=useMemo(()=>savedDocs.filter(item=>item.title.toLocaleLowerCase().includes(libraryQuery.trim().toLocaleLowerCase())).sort((a,b)=>librarySort==="name"?a.title.localeCompare(b.title,"ar"):b.updatedAt.localeCompare(a.updatedAt)),[savedDocs,libraryQuery,librarySort]);
  const visibleTemplates=creativeTemplates.filter(item=>(!templateCategory||item.category===templateCategory)&&`${item.name} ${item.category}`.includes(templateQuery.trim()));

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

  const showStored = useCallback((library: Library) => {
    libraryRevisions.current = library.revisions;
    migrationRequired.current = library.migrationRequired;
    setSavedDocs(library.documents);
    setMigrationBackups(library.backups);
    setRecovery(library.recovery);
  }, []);
  const refreshLibrary = useCallback(async () => {
    try { showStored(await loadLibrary()); }
    catch { setNotice("تعذّر قراءة المستندات المحفوظة."); }
  }, [showStored]);
  const boot = useCallback(async (cancelled: () => boolean) => {
    setStartupError(false);
    startup.stage("library-read");
    try {
      const library = await loadLibrary();
      if (cancelled()) return;
      startup.stage("active-restore");
      showStored(library);
      revisions.current = new Map(library.revisions);
      const active = library.documents.find(item => item.id === library.activeId);
      if (active) {
        latest.current = committed.current = active;
        setDoc(active);
        setLastSavedAt(library.revisions.get(active.id) || active.updatedAt);
        setSaveState("saved");
      }
      setShowLibrary((!active && library.documents.length > 0) || library.recovery.length > 0);
      startup.stage("editor-init");
      setReady(true);
    } catch {
      if (!cancelled()) { setStartupError(true); startup.fail("storage-read"); }
    }
  }, [showStored]);
  useEffect(() => {
    let cancelled = false;
    void boot(() => cancelled);
    return () => { cancelled = true; };
  }, [boot]);

  const flush = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    window.clearTimeout(maxTimer.current);
    maxTimer.current = undefined;
    if (!needsSave.current) return queue.current.tail;
    const snapshot = latest.current;
    const acceptedRecovery = recoveryToAccept.current;
    const readDraft = draft.current;
    const math = readDraft?.();
    const state = queue.current;
    const sequence = ++state.sequence;
    state.tail = state.tail.then(async () => {
      if (state.sequence !== sequence || !needsSave.current) return true;
      const expected = revisions.current.get(snapshot.id) ?? null;
      try {
        const save = () => saveDocument(math ? { ...snapshot, content: math } : snapshot,
          { expected, active: true, recovery: !!math, writer: writer.current, acceptedRecovery });
        const stamp = await save().catch(error => {
          if (error instanceof DOMException && ["AbortError", "UnknownError"].includes(error.name)
            && state.sequence === sequence && latest.current === snapshot && draft.current === readDraft) return save();
          throw error;
        });
        if (!math) {
          revisions.current.set(snapshot.id, stamp);
          if (recoveryToAccept.current === acceptedRecovery) recoveryToAccept.current = undefined;
        }
        if (latest.current === snapshot && draft.current === readDraft) {
          if (!math) setLastSavedAt(stamp);
          needsSave.current = false;
          setSaveState(math ? "recovery" : "saved");
        }
        return true;
      } catch (error) {
        if (latest.current === snapshot) setSaveState("error");
        setNotice(error instanceof DocumentConflict
          ? "تغيّرت النسخة في نافذة أخرى. صدّر عملك الحالي قبل إعادة فتح المستند."
          : `تعذر حفظ «${snapshot.title}» محليًا. أعد المحاولة أو صدّر نسخة احتياطية.`);
        return false;
      }
    });
    return state.tail;
  }, []);

  const markDirty = useCallback(() => {
    needsSave.current = true;
    setSaveState("saving");
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flush, SAVE_IDLE_MS);
    maxTimer.current ??= window.setTimeout(flush, SAVE_MAX_MS);
  }, [flush]);

  useEffect(() => {
    if (showLibrary && ready) void refreshLibrary();
  }, [showLibrary, ready, refreshLibrary, saveState]);

  useLayoutEffect(() => {
    if (!ready || doc === committed.current) return;
    latest.current = { ...doc, content: latest.current.content };
    markDirty();
  }, [doc, markDirty, ready]);

  useEffect(() => {
    if (!ready) return;
    const hide = () => { if (document.visibilityState === "hidden") void flush(); };
    const warn = (event: BeforeUnloadEvent) => {
      if (!needsSave.current) return;
      void flush();
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(maxTimer.current);
      maxTimer.current = undefined;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", warn);
    };
  }, [flush, ready]);

  const replaceDocument = async (next: MathPressDocument, stored = false, recover?: { writer: string; base: string | null }) => {
    const request = ++selectionRequest.current;
    do {
      if (!await flush() || request !== selectionRequest.current) return false;
    } while (needsSave.current);
    if (stored) revisions.current.set(next.id, libraryRevisions.current.get(next.id) === "" ? "" : next.updatedAt);
    if (recover && (revisions.current.get(next.id) ?? null) !== recover.base) {
      setNotice("تغيّرت النسخة المحفوظة. استعد المسودة كنسخة مستقلة أو صدّرها.");
      return false;
    }
    recoveryToAccept.current = recover?.writer;
    latest.current = committed.current = next;
    draft.current = null;
    setDoc(next);
    setLastSavedAt(stored ? (revisions.current.get(next.id) || next.updatedAt) : null);
    setEditorRevision(value => value + 1);
    if (stored && !migrationRequired.current.has(next.id)) {
      setSaveState("saved");
      queue.current.tail = queue.current.tail.then(async () => {
        try { await rememberActiveDocument(next.id); return true; }
        catch { setNotice("تعذّر حفظ موضع العمل للاستئناف."); return true; }
      });
    } else markDirty();
    return true;
  };

  const onContent = useCallback((content: JSONContent) => {
    if (latest.current.id !== doc.id) return;
    draft.current = null;
    latest.current = { ...latest.current, content };
    markDirty();
  }, [doc.id, markDirty]);
  const onDraft = useCallback((reader: (() => JSONContent | null) | null) => {
    if (latest.current.id !== doc.id) return;
    draft.current = reader;
    markDirty();
  }, [doc.id, markDirty]);
  const onStyles = useCallback((educationalStyles: EducationalStyle[]) => {
    setDoc(old => ({ ...old, educationalStyles }));
  }, []);
  const onNumberStart = useCallback((numberingStart: number) => setDoc(old => ({ ...old, numberingStart })), []);

  const exportMathDoc = async (source?: MathPressDocument) => {
    try {
      const activeDraft = source ? null : draft.current?.();
      const snapshot = source ?? (activeDraft ? {...latest.current, content: activeDraft} : latest.current);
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
      if (!await replaceDocument({ ...parsed, id: crypto.randomUUID(), content: parsed.schemaVersion >= 5 ? await localizeImages(content) : content })) return;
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
      if (!await replaceDocument({
        ...fresh,
        background,
        showPageNumbers: background ? false : fresh.showPageNumbers,
        content: normalizeNewContent(result.content),
        page: result.page ? { ...fresh.page, orientation: result.page.orientation, marginsMm: result.page.marginsMm } : fresh.page
      })) return;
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
    new: { label: "مستند جديد", icon: <FileText size={15} /> },
    saved: { label: "محفوظ محليًا", icon: <Check size={15} /> },
    recovery: { label: "مسودة معادلة قابلة للاسترداد", icon: <Check size={15} /> },
    saving: { label: "جارٍ الحفظ…", icon: <RotateCcw size={15} className="spin" /> },
    error: { label: "مشكلة في الحفظ", icon: <AlertTriangle size={15} /> }
  }[saveState]), [saveState]);

  if (!ready) return <main className="editor-area" dir="rtl">
    <p role="status">{startupError ? "تعذّر فتح التخزين المحلي. أعد المحاولة." : "جارٍ استعادة المستندات…"}</p>
    {startupError && <button type="button" onClick={() => void boot(() => false)}>إعادة المحاولة</button>}
  </main>;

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
        <div className={`save-status ${saveState}`} aria-live="polite">{status.icon}<span>{status.label}</span>{saveState === "saved" && lastSavedAt && <time className="last-saved-time" dateTime={lastSavedAt} title="وقت آخر حفظ ناجح" dir="ltr">{new Date(lastSavedAt).toLocaleTimeString("ar-IQ",{numberingSystem:"latn",hour12:false})}</time>}</div>
      </header>
      {saveState === "error" && <section className="save-recovery-alert no-print" role="alert">
        <span>لم يكتمل حفظ التعديلات. لا تغلق الصفحة قبل تصدير نسخة من عملك.</span>
        <button type="button" onClick={() => void exportMathDoc()}>تنزيل نسخة احتياطية الآن</button>
        <button type="button" onClick={() => void flush()}>إعادة محاولة الحفظ</button>
      </section>}
      <dialog ref={buildInfo} className="build-information no-print" aria-labelledby="build-information-title">
        <h2 id="build-information-title">معلومات الإصدار</h2>
        <dl>
          <dt>إصدار MathPress</dt><dd><bdi>v{VERSION}</bdi></dd>
          <dt>معرّف الالتزام</dt><dd><bdi>{import.meta.env.VITE_APP_BUILD}</bdi></dd>
          <dt>تاريخ البناء</dt><dd><bdi>{import.meta.env.VITE_APP_BUILD_DATE}</bdi></dd>
          <dt>محرك PDF</dt><dd>Print Edition · تصدير نقطي مستقل</dd>
          <dt>سجل التغييرات</dt><dd>الهوية الملكية الزجاجية، مساحة العمل، مكتبة المستندات والقوالب، شريط الأدوات، النوافذ، وتحسين التنسيق العربي.</dd>
        </dl>
        <form method="dialog"><button type="submit">إغلاق</button></form>
      </dialog>


      {showTemplates && <section className="creative-gallery library-panel royal-library no-print" aria-label="مكتبة القوالب">
        <div className="panel-heading"><strong><LayoutTemplate size={20} aria-hidden="true"/> مكتبة القوالب</strong><button type="button" onClick={()=>setShowTemplates(false)}>إغلاق</button></div>
        <button type="button" className="primary-action" onClick={()=>setShowCoverStudio(true)}>استوديو الأغلفة الاحترافية</button>{doc.coverImage&&<div className="grow-row"><img src={doc.coverImage} alt="الغلاف المعتمد" style={{width:65,height:"auto"}}/><button type="button" onClick={()=>{if(confirm("إزالة الغلاف من المستند الحالي؟"))setDoc(old=>{const next={...old};delete next.coverImage;return next;});}}>إزالة غلاف المستند</button></div>}
        <div className="royal-library-tools"><label><Search size={16} aria-hidden="true"/> البحث <input type="search" value={templateQuery} onChange={event=>setTemplateQuery(event.target.value)}/></label><label>تصنيف القوالب<select value={templateCategory} onChange={e=>setTemplateCategory(e.target.value)}><option value="">جميع التصنيفات</option>{[...new Set(creativeTemplates.map(item=>item.category))].map(category=><option key={category}>{category}</option>)}</select></label></div>
        <div className="creative-gallery-grid">
          {visibleTemplates.map(item=>
            <button type="button" key={item.id} onClick={()=>{replaceDocument(makeTemplate(createDocument(),item.id));setShowTemplates(false);}}>
              <span className="royal-template-preview" aria-hidden="true"><span/><span/><span/><span/></span><small>{item.category}</small><strong>{item.name}</strong>
              <span>{item.content.find(node=>node.type==="educationBlock")?.content?.[0]?.content?.[0]?.text}</span>
            </button>)}
          {savedTemplates.filter(item=>!templateCategory&&item.name.includes(templateQuery.trim())).map(item=>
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

      {showLibrary && <section className="library-panel royal-library no-print" aria-label="مكتبة المستندات">
        <div className="panel-heading"><strong><BookOpen size={20} aria-hidden="true"/> المستندات المحفوظة على هذا الجهاز</strong><button className="icon-button" onClick={() => setShowLibrary(false)}>إغلاق</button></div>
        <LibraryBackup flush={flush} refresh={refreshLibrary} download={downloadBlob}/>
        {recovery.map(({ document: item, base, writer: recoveryWriter }) => <div className="library-item" key={`recovery-${item.id}`}>
          <span>مسودة قابلة للاسترداد · {item.title}</span>
          <button type="button" onClick={() => void exportMathDoc(item)}>تصدير المسودة</button>
          <button type="button" onClick={() => void replaceDocument({ ...item, id: crypto.randomUUID(), title: `${item.title} (استرداد)` })}>استعادة كنسخة</button>
          {(revisions.current.get(item.id) ?? null) === base && <button type="button" onClick={() => void replaceDocument(item, false, { writer: recoveryWriter, base })}>استعادة التقدم</button>}
        </div>)}
        <div className="royal-library-tools"><label><Search size={16} aria-hidden="true"/> البحث في المستندات<input type="search" value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)}/></label><label>ترتيب المستندات<select value={librarySort} onChange={e=>setLibrarySort(e.target.value)}><option value="recent">الأحدث تعديلاً</option><option value="name">الاسم</option></select></label><span role="status">{visibleDocs.length} من {savedDocs.length} مستند</span></div>
        {savedDocs.length === 0 ? <p className="muted">لا توجد مستندات محفوظة بعد، أو أن التخزين المحلي غير متاح.</p> :
          visibleDocs.length===0?<p className="muted">لا توجد نتائج مطابقة للبحث.</p>:visibleDocs.map(item => <div className="library-item royal-document-card" key={item.id}>
            <button className="library-open" onClick={() => { void (async () => { if (item.id !== latest.current.id && !await replaceDocument(item, true)) return; setShowLibrary(false); setNotice(`تم فتح: ${item.title}`); })(); }}>
              <FileText size={22} /><span><b>{item.title}</b>{item.id===doc.id&&<small className="royal-current-doc">المستند الحالي</small>}<small>{new Date(item.updatedAt).toLocaleString("ar-IQ", { numberingSystem: "latn" })}</small></span>
            </button>
            <button type="button" aria-label={`تصدير نسخة من ${item.title}`} onClick={()=>void exportMathDoc(item)}><Download size={16} aria-hidden="true"/> نسخة</button>
            {migrationBackups.has(item.id) && <button type="button" onClick={() => {
              const original = migrationBackups.get(item.id);
              downloadBlob(new Blob([JSON.stringify(original, null, 2)], { type: "application/json" }),
                `${safeName(item.title)}-قبل-الترقية.mathdoc`);
            }}>نسخة قبل الترقية</button>}
            <button className="icon-button danger" aria-label={`حذف ${item.title}`} onClick={async () => {
              if (item.id === latest.current.id) {
                setNotice("افتح مستندًا آخر قبل حذف المستند المفتوح.");
                return;
              }
              if (confirm(`حذف «${item.title}» من هذا الجهاز؟`)) {
                try { await deleteDocument(item.id); await refreshLibrary(); }
                catch { setNotice("تعذّر حذف المستند من التخزين المحلي."); }
              }
            }}><Trash2 size={16} /></button>
          </div>)}
      </section>}

      <main className="editor-area">
        <DocumentEditor
          key={editorRevision} doc={doc} onDesign={creativeDesign => setDoc(old=>({...old,creativeDesign,publishingIdentity:undefined}))}
          onIdentity={publishingIdentity => setDoc(old=>({...old,publishingIdentity}))} onChange={onContent} onDraft={onDraft} onStyles={onStyles} onNumberStart={onNumberStart} onNotice={setNotice}
          actions={{
            onNew: () => { void replaceDocument(createDocument()).then(ok => { if (ok) setNotice("تم إنشاء مستند جديد."); }); },
            onNewBlank: () => {
              void replaceDocument({ ...createDocument("مستند فارغ"), content: { type: "doc", content: [{ type: "paragraph" }] } })
                .then(ok => { if (ok) setNotice("تم إنشاء مستند فارغ."); });
            },
            onLibrary: () => setShowLibrary(v => !v),
            onSave: () => {
              if (!revisions.current.has(latest.current.id)) needsSave.current = true;
              void flush().then(ok => { if (ok) setNotice("تم حفظ المستند محليًا."); });
            },
            onSaveCopy: () => {
              const math = draft.current?.();
              const original = math ? {...latest.current,content:math} : latest.current;
              void replaceDocument({ ...original, id: crypto.randomUUID(), title: `${original.title} (نسخة)` });
            },
            onExport: () => { void exportMathDoc(); },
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

      {showCoverStudio && <Suspense fallback={<div className="modal-backdrop no-print"><div className="modal" role="status">جارٍ تحميل استوديو الأغلفة…</div></div>}><CoverStudio onClose={()=>setShowCoverStudio(false)} onAttach={image=>{setDoc(old=>({...old,schemaVersion:6,coverImage:image}));setNotice("أضيف الغلاف إلى المستند الحالي.");}}/></Suspense>}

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
