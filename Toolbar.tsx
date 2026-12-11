import {chapterPresets,createChapterDesign} from "./chapterStudio";
import {createStudioTable,tableThemes,tableTemplates} from "./tableStudio";
import {compositionPresets,createComposition} from "./compositionStudio";
import {layoutPresets} from "./layoutStudio";
import { Save } from "lucide-react";
import QuickCommands, { type QuickCommand } from "./QuickCommands";
import { educationBlock, solvedExample } from "./creativeDesign";
import type {Transaction} from "@tiptap/pm/state";
import { NodeSelection } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";
import { useEffect, useReducer, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import {
  Undo2, Redo2, Bold, Italic, Underline, Subscript, Superscript, List, ListOrdered,
  AlignRight, AlignCenter, AlignLeft, AlignJustify, Table as TableIcon, ImagePlus, Sigma,
  Highlighter, Palette, SeparatorHorizontal, Quote, Minus, Code2, Eraser, RemoveFormatting,
  LineChart, Columns2, FilePlus2, FolderOpen, Download, Printer, SlidersHorizontal,
  RectangleHorizontal, RectangleVertical, ChevronUp, ChevronDown, FileUp, FileText
} from "lucide-react";
import type { PageSettings } from "./types";
import type { PageDesignSection } from "./PageSettingsDialog";
import { storeImage } from "./imageAssets";
import { returnFromMath } from "./MathNodes";
import type { MathfieldElement } from "mathlive";

const FONTS = [
  { label: "نسخ", value: '"Noto Naskh Arabic", serif' },
  { label: "أميري", value: "Amiri, serif" },
  { label: "القاهرة", value: "Cairo, sans-serif" },
  { label: "Times", value: '"Times New Roman", serif' },
  { label: "Arial", value: "Arial, sans-serif" }
];
const SIZES = ["10", "11", "12", "13", "14", "16", "18", "20", "24", "28", "32", "40"];
const MARGIN_PRESETS = [
  { label: "ضيقة", mm: 12 },
  { label: "متوسطة", mm: 18 },
  { label: "واسعة", mm: 25 }
];

export type RibbonActions = {
  onNew: () => void;
  onNewBlank?: () => void;
  onLibrary: () => void;
  onExport: () => void;
  onSave: () => void;
  onSaveCopy?: () => void;
  onOpenFile: (file: File) => void;
  onOpenWord: (file: File) => void;
  onPrint: () => void;
  onNormalizeNumbers?: () => void;
  onPageSettings: (section?: PageDesignSection) => void;
  onQuickPage: (patch: { orientation?: "portrait" | "landscape"; marginMm?: number }) => void;
};

type Props = {
  editor: Editor;
  page: PageSettings;
  actions: RibbonActions;
  onOpenLatex: () => void;
  onSearch?: () => void;
  educationalTools?: ReactNode;
  onProperties?: () => void;
  propertiesOpen?: boolean;
  designToggle?: ReactNode;
  viewTools?: ReactNode;
  paragraphTools?: ReactNode;
  mathTools?: ReactNode;
  /** بلا وسيط: رسم جديد. مع موضع: تعديل الرسم الموجود. */
  onGraph: (pos?: number) => void;
  onError: (message: string) => void;
};

type TabId = "file" | "home" | "insert" | "layout" | "styles" | "view" | "math" | "ctx";
type CtxId = "graph" | "table" | "image" | "columns";
const CTX_LABEL: Record<CtxId, string> = { graph: "الرسم", table: "الجدول", image: "الصورة", columns: "الأعمدة" };

function Btn(props: {
  label: string; active?: boolean; disabled?: boolean; onClick: () => void;
  children: ReactNode; wide?: boolean; primary?: boolean;
}) {
  return (
    <button
      type="button"
      className={`tb-btn${props.active ? " on" : ""}${props.wide ? " wide" : ""}${props.primary ? " primary" : ""}`}
      title={props.label}
      aria-label={props.label}
      aria-pressed={props.active ?? undefined}
      disabled={props.disabled}
      onMouseDown={e => e.preventDefault()}
      onClick={props.onClick}
    >{props.children}</button>
  );
}

/** زر كبير (أيقونة فوق النص) لتبويب الإدراج. */
function Big(props: { label: string; text: string; onClick: () => void; children: ReactNode; active?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      className={`tb-big${props.active ? " on" : ""}`}
      title={props.label}
      aria-label={props.label}
      disabled={props.disabled}
      onMouseDown={e => e.preventDefault()}
      onClick={props.onClick}
    >{props.children}<span>{props.text}</span></button>
  );
}

function distributeTable(editor:Editor,axis:"columns"|"rows"){
  const {state,view}=editor;
  const $pos=state.selection.$from;
  let depth=$pos.depth;
  while(depth>0&&$pos.node(depth).type.name!=="table")depth--;
  if(!depth)return;
  const table=$pos.node(depth), start=$pos.start(depth);
  const element=view.nodeDOM(start-1);
  if(!(element instanceof HTMLElement))return;
  const dom=element.matches("table")?element:element.querySelector("table");
  if(!dom)return;
  const map=TableMap.get(table);
  const tr=state.tr;
  if(axis==="columns"){
    const parent=element.parentElement;
    const available=parent?parent.clientWidth:element.clientWidth;
    const width=Math.floor(Math.min(dom.offsetWidth,available)/map.width);
    if(!Number.isFinite(width)||width<24)return;
    for(const offset of new Set(map.map)){
      const cell=table.nodeAt(offset);
      if(cell)tr.setNodeMarkup(start+offset,undefined,{...cell.attrs,colwidth:Array(Number(cell.attrs.colspan)||1).fill(width)});
    }
  }else{
    const height=Math.min(100,Math.max(5,Math.ceil(dom.offsetHeight/map.height*25.4/96)));
    table.forEach((row,offset)=>tr.setNodeMarkup(start+offset,undefined,{...row.attrs,minHeightMm:height}));
  }
  if(tr.docChanged)view.dispatch(tr);
}

function Group(props: { title: string; children: ReactNode; rows?: boolean }) {
  return (
    <section className="rb-group" aria-label={props.title}>
      <div className={props.rows ? "rb-rows" : "rb-line"}>{props.children}</div>
      <div className="rb-title">{props.title}</div>
    </section>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="rb-line">{children}</div>;

export default function Toolbar({ editor, page, actions, onOpenLatex, onSearch, educationalTools, viewTools, paragraphTools, mathTools, onGraph, onError, onProperties, propertiesOpen, designToggle }: Props) {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [tab, setTab] = useState<TabId>("home");
  const [collapsed, setCollapsed] = useState(() => typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  const [commandsOpen, setCommandsOpen] = useState(false);
  useEffect(() => {
    const dom = editor.view.dom;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey &&
          event.code === "KeyK" && event.target === dom && !event.isComposing) {
        event.preventDefault();
        setCommandsOpen(true);
      }
    };
    dom.addEventListener("keydown", onKeyDown);
    return () => dom.removeEventListener("keydown", onKeyDown);
  }, [editor]);
  const fileRef = useRef<HTMLInputElement>(null);
  const openRef = useRef<HTMLInputElement>(null);
  const wordRef = useRef<HTMLInputElement>(null);
  const prevCtx = useRef<CtxId | null>(null);

  // الشريط يحدّث نفسه عند كل تغيير في المحرر، فلا يحتاج المحرر إلى إعادة رسم كاملة مع كل ضغطة مفتاح.
  useEffect(() => {
    const refresh = ({transaction}:{transaction:Transaction}) => {
      if (transaction.docChanged || transaction.selectionSet || transaction.storedMarksSet) rerender();
    };
    editor.on("transaction", refresh);
    return () => { editor.off("transaction", refresh); };
  }, [editor]);

  const chain = () => editor.chain().focus();
  const attrs = editor.getAttributes("textStyle") as { fontFamily?: string; fontSize?: string };

  const ctx: CtxId | null = editor.isActive("graph") ? "graph"
    : editor.isActive("table") ? "table"
    : editor.isActive("image") ? "image"
    : editor.isActive("columns") ? "columns" : null;

  // التبويب السياقي يظهر ويُختار عند دخول جدول أو صورة أو رسم أو أعمدة، ويختفي عند الخروج.
  useEffect(() => {
    if (ctx && ctx !== prevCtx.current) { setTab("ctx"); setCollapsed(false); }
    if (!ctx && tab === "ctx") setTab("home");
    prevCtx.current = ctx;
  }, [ctx, tab]);

  const headingValue = editor.isActive("heading", { level: 1 }) ? "1"
    : editor.isActive("heading", { level: 2 }) ? "2"
    : editor.isActive("heading", { level: 3 }) ? "3" : "p";

  const setBlock = (value: string) => {
    if (value === "p") chain().setParagraph().run();
    else chain().setHeading({ level: Number(value) as 1 | 2 | 3 }).run();
  };

  const pickImage = async (file?: File) => {
    if (!file) return;
    const { doc, selection } = editor.state;
    try {
      const src = await storeImage(file);
      if (editor.isDestroyed) return;
      if (editor.state.doc !== doc) {
        onError("تغيّر المستند أثناء قراءة الصورة. أعد الإدراج في الموضع المطلوب.");
        return;
      }
      const target = selection instanceof NodeSelection ? selection.to : { from: selection.from, to: selection.to };
      if (!chain().insertContentAt(target, { type: "image", attrs: { src, alt: file.name } }).run())
        onError("تعذر إدراج الصورة في الموضع المحدد.");
    } catch (e) {
      onError(e instanceof Error ? e.message : "تعذر إدراج الصورة");
    }
  };

  const m = page.marginsMm;
  const uniformMargin = m.top === m.bottom && m.top === m.left && m.left === m.right ? m.top : null;

  const tabs: { id: TabId; label: string; ctx?: boolean }[] = [
    { id: "file", label: "ملف" },
    { id: "home", label: "الرئيسية" },
    { id: "insert", label: "إدراج" },
    ...(mathTools ? [{ id: "math" as const, label: "رياضيات" }] : []),
    ...(educationalTools ? [{ id: "styles" as const, label: "تصميم" }] : []),
    { id: "layout", label: "الصفحة" },
    ...(viewTools ? [{ id: "view" as const, label: "عرض" }] : []),
    ...(ctx ? [{ id: "ctx" as TabId, label: CTX_LABEL[ctx], ctx: true }] : [])
  ];

  const selectTab = (id: TabId) => {
    if (id === tab) setCollapsed(c => !c);
    else { setTab(id); setCollapsed(false); }
  };

  const commands: QuickCommand[] = commandsOpen ? [
    { label: "معادلة سطرية", keywords: "equation inline math", run: () => { chain().insertMathInline().run(); } },
    { label: "معادلة مستقلة", keywords: "equation display math", run: () => { chain().insertMathBlock().run(); } },
    { label: "إدراج جدول", keywords: "table grid", run: () => { chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); } },
    { label: "إدراج صورة", keywords: "image photo", run: () => fileRef.current?.click() },
    { label: "إدراج مثلث هندسي", keywords: "shape geometry triangle شكل", run: () => { chain().insertContent({ type: "studioShape", attrs: { kind: "triangle", trianglePreset:"scalene" } }).run(); } },
    { label: "إدراج رسم بياني", keywords: "graph plot", run: () => onGraph() },
    { label: "إدراج مثال محلول", keywords: "worked solved example", run: () => { chain().insertContent(solvedExample()).run(); } },
    ...([["definition", "تعريف", "definition"], ["law", "قانون", "law formula"], ["exercise", "تمرين", "exercise practice"]] as const)
      .map(([kind, label, keywords]) => ({ label: "إدراج " + label, keywords, run: () => { chain().insertContent(educationBlock(kind)).run(); } })),
    { label: "إدراج فاصل صفحة", keywords: "page break", run: () => { chain().insertPageBreak().run(); } },
  ] : [];
  return (
    <div className="ribbon no-print">
      {commandsOpen && <QuickCommands commands={commands} close={command => {
        setCommandsOpen(false);
        if (command) command.run();
        else editor.commands.focus(undefined, { scrollIntoView: false });
      }} />}
      <input
        ref={fileRef} className="visually-hidden" type="file" accept="image/*"
        onChange={event => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          void pickImage(file).finally(() => {
            if (input.files?.[0] === file) input.value = "";
          });
        }}
      />
      <div className="rb-strip">
        <div className="rb-tabs" role="tablist" aria-label="الأقسام">
          {tabs.map(t => (
            <button
              key={t.id} type="button" role="tab" aria-selected={tab === t.id}
              className={`rb-tab${tab === t.id ? " on" : ""}${t.ctx ? " ctx" : ""}`}
              onMouseDown={e => e.preventDefault()}
              onClick={() => selectTab(t.id)}
              title={t.label}
            >{t.label}</button>
          ))}
        </div>
        <div className="rb-quick">
          {designToggle}
          {actions.onNewBlank && <Btn label="مستند فارغ" onClick={actions.onNewBlank}><FilePlus2 size={18} /></Btn>}
          {mathTools && <>
            <Btn label="معادلة سطرية" wide onClick={() => {
              const field = document.activeElement;
              if (field?.matches("math-field") && editor.view.dom.contains(field)) returnFromMath(field as MathfieldElement);
              chain().insertMathInline().run();
            }}><Sigma size={18} /><span>معادلة</span></Btn>
          </>}
          <Btn label="تراجع" disabled={!editor.can().undo()} onClick={() => chain().undo().run()}><Undo2 size={18} /></Btn>
          <Btn label="إعادة" disabled={!editor.can().redo()} onClick={() => chain().redo().run()}><Redo2 size={18} /></Btn>
          <Btn label="طباعة / PDF" wide primary onClick={actions.onPrint}><Printer size={17} /><span>طباعة / PDF</span></Btn>
          {onProperties && <Btn label="خصائص المستند" active={propertiesOpen} onClick={onProperties}>
            <span>خصائص</span>
          </Btn>}
          <Btn label={collapsed ? "إظهار الأدوات" : "إخفاء الأدوات"} onClick={() => setCollapsed(c => !c)}>
            {collapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </Btn>
        </div>
      </div>

      {!collapsed && (
        <div className="rb-panel" role="tabpanel">
          {tab === "file" && (<>
            <Group title="المستند">
              <Big label="حفظ المستند" text="حفظ" onClick={actions.onSave}><Save size={24} /></Big>
              {actions.onSaveCopy && <Big label="حفظ نسخة مستقلة" text="حفظ نسخة" onClick={actions.onSaveCopy}><FilePlus2 size={24} /></Big>}
              <Big label="مستند جديد" text="جديد" onClick={actions.onNew}><FilePlus2 size={24} /></Big>
              <Big label="المستندات المحفوظة على هذا الجهاز" text="مستنداتي" onClick={actions.onLibrary}><FolderOpen size={24} /></Big>
              <Big label="فتح ملف .mathdoc" text="فتح ملف" onClick={() => openRef.current?.click()}><FileUp size={24} /></Big>
              <Big label="استيراد ملف Word (.docx) بمعادلاته" text="استيراد Word" onClick={() => wordRef.current?.click()}><FileText size={24} /></Big>
              <input
                ref={wordRef} className="visually-hidden" type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={e => { const f = e.target.files?.[0]; if (f) actions.onOpenWord(f); e.target.value = ""; }}
              />
              <input
                ref={openRef} className="visually-hidden" type="file" accept=".mathdoc,.json,application/json"
                onChange={e => { const f = e.target.files?.[0]; if (f) actions.onOpenFile(f); e.target.value = ""; }}
              />
            </Group>
            <Group title="تصدير وطباعة">
              <Big label="تصدير المستند كملف قابل للتحرير" text="تصدير المستند" onClick={actions.onExport}><Download size={24} /></Big>
              {actions.onNormalizeNumbers && <Big label="تحويل جميع الأرقام إلى الإنجليزية" text="تحويل جميع الأرقام إلى الإنجليزية" onClick={actions.onNormalizeNumbers}><span aria-hidden="true">123</span></Big>}
              <Big label="طباعة أو حفظ PDF" text="طباعة / PDF" onClick={actions.onPrint}><Printer size={24} /></Big>
            </Group>
          </>)}

          {tab === "styles" && <>
            <Group title="تصميم الصفحة">
              <Big label="إدراج علامة مائية" text="علامة مائية" onClick={() => actions.onPageSettings("watermark")}><span aria-hidden="true" className="page-design-symbol">◈</span></Big>
              <Big label="إدراج إطار الصفحة" text="إطار الصفحة" onClick={() => actions.onPageSettings("background")}><RectangleVertical size={24} /></Big>
              <Big label="خلفية الصفحة" text="خلفية الصفحة" onClick={() => actions.onPageSettings("background")}><ImagePlus size={24} /></Big>
              <Big label="الرأس والتذييل والترقيم" text="الرأس والتذييل" onClick={() => actions.onPageSettings("furniture")}><SeparatorHorizontal size={24} /></Big>
              <Big label="الهوامش ومساحة الكتابة" text="الهوامش" onClick={() => actions.onPageSettings("layout")}><SlidersHorizontal size={24} /></Big>
            </Group>
            {educationalTools}
          </>}
          {tab === "view" && <>
            {viewTools}
            <Group title="الأوامر"><Btn label="الأوامر السريعة" wide onClick={() => setCommandsOpen(true)}>الأوامر السريعة</Btn></Group>
          </>}
          {tab === "math" && mathTools}
          {tab === "home" && (<>
            {paragraphTools}
            {onSearch && <Group title="تحرير">
              <Btn label="بحث واستبدال" wide onClick={onSearch}>بحث واستبدال</Btn>
            </Group>}
            <Group title="الخط" rows>
              <Row>
                <select
                  aria-label="الخط"
                  value={FONTS.some(f => f.value === attrs.fontFamily) ? attrs.fontFamily : ""}
                  onChange={e => (e.target.value ? chain().setFontFamily(e.target.value).run() : chain().unsetFontFamily().run())}
                >
                  <option value="">الخط الافتراضي</option>
                  {FONTS.map(f => <option key={f.label} value={f.value}>{f.label}</option>)}
                </select>
                <select
                  aria-label="حجم الخط" className="narrow"
                  value={SIZES.includes(attrs.fontSize ?? "") ? attrs.fontSize : ""}
                  onChange={e => (e.target.value ? chain().setFontSize(e.target.value).run() : chain().unsetFontSize().run())}
                >
                  <option value="">الحجم</option>
                  {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </Row>
              <Row>
                <Btn label="غامق" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}><Bold size={18} /></Btn>
                <Btn label="مائل" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}><Italic size={18} /></Btn>
                <Btn label="تسطير" active={editor.isActive("underline")} onClick={() => chain().toggleUnderline().run()}><Underline size={18} /></Btn>
                <Btn label="منخفض" active={editor.isActive("subscript")} onClick={() => chain().toggleSubscript().run()}><Subscript size={18} /></Btn>
                <Btn label="مرتفع" active={editor.isActive("superscript")} onClick={() => chain().toggleSuperscript().run()}><Superscript size={18} /></Btn>
              </Row>
            </Group>

            <Group title="الألوان" rows>
              <Row>
                <label className="tb-btn wide" title="لون الخط">
                  <Palette size={18} /><span>لون الخط</span>
                  <input className="visually-hidden" type="color" aria-label="لون الخط" onChange={e => chain().setColor(e.target.value).run()} />
                </label>
                <label className="tb-btn wide" title="تمييز بلون">
                  <Highlighter size={18} /><span>تمييز</span>
                  <input className="visually-hidden" type="color" defaultValue="#fff2a8" aria-label="لون التمييز" onChange={e => chain().setHighlight({ color: e.target.value }).run()} />
                </label>
              </Row>
              <Row>
                <Btn label="إلغاء التمييز عن النص المحدد" wide active={editor.isActive("highlight")} onClick={() => chain().unsetHighlight().run()}><Eraser size={17} /><span>بلا تمييز</span></Btn>
                <Btn label="إعادة لون الخط الافتراضي" wide onClick={() => chain().unsetColor().run()}><Palette size={17} /><span>بلا لون</span></Btn>
                <Btn label="مسح كل التنسيق عن النص المحدد" onClick={() => chain().unsetAllMarks().run()}><RemoveFormatting size={18} /></Btn>
              </Row>
            </Group>

            <Group title="الفقرة" rows>
              <Row>
                <select aria-label="نمط الفقرة" value={headingValue} onChange={e => setBlock(e.target.value)}>
                  <option value="p">فقرة</option>
                  <option value="1">عنوان 1</option>
                  <option value="2">عنوان 2</option>
                  <option value="3">عنوان 3</option>
                </select>
                <Btn label="اتجاه من اليمين إلى اليسار" wide onClick={() => chain().setDirection("rtl").run()}>RTL</Btn>
                <Btn label="اتجاه من اليسار إلى اليمين" wide onClick={() => chain().setDirection("ltr").run()}>LTR</Btn>
              </Row>
              <Row>
                <Btn label="محاذاة لليمين" active={editor.isActive({ textAlign: "right" })} onClick={() => chain().setTextAlign("right").run()}><AlignRight size={18} /></Btn>
                <Btn label="توسيط" active={editor.isActive({ textAlign: "center" })} onClick={() => chain().setTextAlign("center").run()}><AlignCenter size={18} /></Btn>
                <Btn label="محاذاة لليسار" active={editor.isActive({ textAlign: "left" })} onClick={() => chain().setTextAlign("left").run()}><AlignLeft size={18} /></Btn>
                <Btn label="ضبط" active={editor.isActive({ textAlign: "justify" })} onClick={() => chain().setTextAlign("justify").run()}><AlignJustify size={18} /></Btn>
              </Row>
            </Group>

            <Group title="القوائم">
              <Btn label="قائمة نقطية" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}><List size={20} /></Btn>
              <Btn label="قائمة مرقمة" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={20} /></Btn>
              <Btn label="اقتباس / مثال" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}><Quote size={20} /></Btn>
            </Group>
          </>)}

          {tab === "insert" && (<>
            {!mathTools && <Group title="معادلات">
              <Big label="معادلة داخل السطر" text="سطرية" onClick={() => chain().insertMathInline().run()}><Sigma size={24} /></Big>
              <Big label="معادلة في سطر مستقل" text="كتلة" onClick={() => chain().insertMathBlock().run()}><Sigma size={24} /></Big>
              <Big label="إدراج معادلة من مصدر LaTeX" text="من LaTeX" onClick={onOpenLatex}><Code2 size={24} /></Big>
            </Group>}
            <Group title="رسوم">
              <Big label="رسم بياني أو هندسي" text="رسم" onClick={() => onGraph()}><LineChart size={24} /></Big>
            </Group>
            <Group title="جداول وصور">
              <Big label="إدراج جدول 3×3" text="جدول" onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon size={24} /></Big>
              <select aria-label="قوالب Table Design Studio" value="" onChange={e=>{if(e.target.value&&!chain().insertContent(createStudioTable(e.target.value)).run())onError("تعذر إدراج الجدول في هذا الموضع.");}}><option value="">Table Design Studio · قوالب</option>{tableTemplates.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>
              <Big label="إدراج صورة" text="صورة" onClick={() => fileRef.current?.click()}><ImagePlus size={24} /></Big>

            </Group>
            <Group title="Chapter Design Studio"><select aria-label="قوالب تصميم الفصول" value="" onChange={e=>{if(e.target.value&&!chain().insertContent(createChapterDesign(e.target.value)).run())onError("تعذر إدراج تصميم الفصل في هذا الموضع.");}}><option value="">تصميم الفصول والدروس…</option>{chapterPresets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></Group>
            <Group title="Visual Composition Studio"><select aria-label="قوالب التركيب البصري" value="" onChange={e=>{if(e.target.value&&!chain().insertContent(createComposition(e.target.value)).run())onError("تعذر الإدراج في هذا الموضع.");}}><option value="">إدراج تركيب بصري…</option>{compositionPresets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></Group>
            <Group title="تخطيط">
              <Big label="كتلة بعمودين" text="عمودان" onClick={() => chain().insertColumns().run()}><Columns2 size={24} /></Big>
              <select aria-label="قوالب Layout Studio" value="" onChange={e=>{if(e.target.value)chain().insertColumns(e.target.value).run();}}><option value="">Layout Studio · توزيع المحتوى</option>{layoutPresets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select>
              {editor.isActive("columns")&&<button type="button" onClick={()=>chain().unwrapColumns().run()}>فك الأعمدة مع حفظ المحتوى</button>}
              <Big label="خط فاصل" text="خط فاصل" onClick={() => chain().setHorizontalRule().run()}><Minus size={24} /></Big>
              <Big label="فاصل صفحة" text="فاصل صفحة" onClick={() => chain().insertPageBreak().run()}><SeparatorHorizontal size={24} /></Big>
            </Group>
          </>)}

          {tab === "layout" && (<>
            <Group title="الاتجاه">
              <Big label="ورقة عمودية" text="عمودي" active={page.orientation === "portrait"} onClick={() => actions.onQuickPage({ orientation: "portrait" })}><RectangleVertical size={24} /></Big>
              <Big label="ورقة أفقية" text="أفقي" active={page.orientation === "landscape"} onClick={() => actions.onQuickPage({ orientation: "landscape" })}><RectangleHorizontal size={24} /></Big>
            </Group>
            <Group title="الهوامش">
              {MARGIN_PRESETS.map(p => (
                <Big key={p.mm} label={`هوامش ${p.label} (${p.mm} مم)`} text={`${p.label} ${p.mm}`} active={uniformMargin === p.mm} onClick={() => actions.onQuickPage({ marginMm: p.mm })}>
                  <SlidersHorizontal size={24} />
                </Big>
              ))}
            </Group>
            <Group title="خيارات متقدمة">
              <Big label="هوامش مخصصة، الرأس والتذييل، الترقيم" text="إعدادات الصفحة…" onClick={actions.onPageSettings}><SlidersHorizontal size={24} /></Big>
            </Group>
          </>)}

          {tab === "ctx" && ctx === "table" && (<>
            <Group title="تصميم الجدول">
              <label>هوية الجدول <select aria-label="هوية الجدول" value={editor.getAttributes("table").studioTheme??""} onChange={e=>chain().updateAttributes("table",{studioTheme:e.target.value||null}).run()}><option value="">التصميم السابق</option>{tableThemes.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
              <label><input type="checkbox" checked={editor.getAttributes("table").studioStripe!==false} onChange={e=>chain().updateAttributes("table",{studioStripe:e.target.checked}).run()}/> صفوف متناوبة</label>
              <label>كثافة الجدول <select value={editor.getAttributes("table").studioDensity??"compact"} onChange={e=>chain().updateAttributes("table",{studioDensity:e.target.value}).run()}><option value="compact">مدمج</option><option value="comfortable">مريح</option></select></label>
              <label>حدود الجدول <select value={editor.getAttributes("table").studioBorder??"grid"} onChange={e=>chain().updateAttributes("table",{studioBorder:e.target.value}).run()}><option value="grid">شبكة</option><option value="horizontal">أفقية</option><option value="outline">إطار خارجي</option><option value="none">بلا حدود</option></select></label>
            </Group>
            <Group title="تنسيق الخلايا">
              <label>لون النص <input type="color" aria-label="لون نص الخلايا" defaultValue="#172c43" onChange={e=>chain().setCellAttribute("ink",e.target.value).run()}/></label>
              <label>سماكة حدود الخلية <select value="" onChange={e=>{if(e.target.value)chain().setCellAttribute("borderWeight",Number(e.target.value)).run();}}><option value="">اختر السماكة</option>{[0,1,2,3].map(n=><option key={n} value={String(n)}>{n} px</option>)}</select></label>

            </Group>
            <Group title="الصفوف والأعمدة">
              <Btn wide label="إضافة صف قبل" disabled={!editor.can().addRowBefore()} onClick={()=>chain().addRowBefore().run()}>+ صف قبل</Btn>
              <Btn wide label="إضافة صف بعد" onClick={() => chain().addRowAfter().run()}>+ صف</Btn>
              <Btn wide label="إضافة عمود قبل" onClick={() => chain().addColumnBefore().run()}>+ عمود قبل</Btn>
              <Btn wide label="إضافة عمود بعد" onClick={() => chain().addColumnAfter().run()}>+ عمود بعد</Btn>
              <Btn wide label="حذف الصف" onClick={() => chain().deleteRow().run()}>حذف صف</Btn>
              <Btn wide label="حذف العمود" onClick={() => chain().deleteColumn().run()}>حذف عمود</Btn>
              <Btn wide label="صف العناوين" onClick={() => chain().toggleHeaderRow().run()}>صف العناوين</Btn>
              <Btn wide label="عمود العناوين" disabled={!editor.can().toggleHeaderColumn()} onClick={()=>chain().toggleHeaderColumn().run()}>عمود العناوين</Btn>
              <Btn wide label="تبديل نوع الخلية" disabled={!editor.can().toggleHeaderCell()} onClick={()=>chain().toggleHeaderCell().run()}>خلية عنوان</Btn>
            </Group>
            <Group title="أبعاد الجدول">
              <label>عرض الخلية (مم) <select aria-label="عرض الخلية" value="" onChange={e=>{if(e.target.value==="auto")chain().setCellAttribute("colwidth",null).run();else if(e.target.value){const attrs=editor.getAttributes(editor.isActive("tableHeader")?"tableHeader":"tableCell");if(Number(attrs.colspan??1)===1)chain().setCellAttribute("colwidth",[Math.round(Number(e.target.value)*96/25.4)]).run();}}}>
                <option value="">اختر العرض</option><option value="auto">تلقائي</option>{[10,15,20,25,30,40,50,60].map(v=><option key={v} value={v}>{v}</option>)}
              </select></label>
              <label>ارتفاع الصف الأدنى (مم) <select aria-label="ارتفاع الصف الأدنى" value={editor.getAttributes("tableRow").minHeightMm??""} onChange={e=>chain().updateAttributes("tableRow",{minHeightMm:e.target.value?Number(e.target.value):null}).run()}>
                <option value="">تلقائي</option>{[5,8,10,12,15,20,25,30,40,50].map(v=><option key={v} value={v}>{v}</option>)}
              </select></label>
            </Group>
            <Group title="توزيع الأبعاد">
              <Btn wide label="توزيع الأعمدة بالتساوي" onClick={()=>distributeTable(editor,"columns")}>توزيع الأعمدة</Btn>
              <Btn wide label="توزيع الصفوف بالتساوي" onClick={()=>distributeTable(editor,"rows")}>توزيع الصفوف</Btn>
            </Group>
            <Group title="بنية الخلايا">
              <Btn wide label="دمج الخلايا المحددة" disabled={!editor.can().mergeCells()} onClick={() => chain().mergeCells().run()}>دمج</Btn>
              <Btn wide label="تقسيم الخلية" disabled={!editor.can().splitCell()} onClick={() => chain().splitCell().run()}>تقسيم</Btn>
            </Group>
            <Group title="ألوان ومحاذاة">
              <label>خلفية الخلايا <input type="color" aria-label="خلفية الخلايا" defaultValue="#ffffff"
                onChange={event=>chain().setCellAttribute("fill",event.target.value).run()} /></label>
              <label>حدود الخلايا <input type="color" aria-label="حدود الخلايا" defaultValue="#94a3b8"
                onChange={event=>chain().setCellAttribute("borderInk",event.target.value).run()} /></label>
              <select aria-label="محاذاة الخلايا" value="" onChange={event=>chain().setCellAttribute("cellAlign",event.target.value || null).run()}>
                <option value="">محاذاة الخلايا</option><option value="start">البداية</option><option value="center">الوسط</option><option value="end">النهاية</option>
              </select>
            </Group>
            <Group title="حدود الخلية المستقلة" rows>
              {([["Top","أعلى"],["Right","يمين"],["Bottom","أسفل"],["Left","يسار"]] as const).map(([side,label])=><label key={side}>{label}
                <select aria-label={`نمط الحد ${label}`} value={editor.getAttributes(editor.isActive("tableHeader")?"tableHeader":"tableCell")[`border${side}Mode`]??""} onChange={e=>chain().setCellAttribute(`border${side}Mode`,e.target.value||null).run()}>
                  <option value="">حسب الهوية</option><option value="none">بلا حد</option><option value="solid">متصل</option><option value="dashed">متقطع</option><option value="dotted">منقط</option><option value="double">مزدوج</option>
                </select></label>)}
            </Group>
            <Group title="محاذاة محتوى الخلية" rows>
              {(["top","middle","bottom"] as const).map((vertical,i)=><div className="rb-line" key={vertical}>
                {(["start","center","end"] as const).map((horizontal,j)=><Btn key={horizontal} label={["أعلى","وسط","أسفل"][i]+" — "+["بداية","وسط","نهاية"][j]} onClick={()=>chain().setCellAttribute("cellAlign",horizontal).setCellAttribute("cellVerticalAlign",vertical).run()}>{["↗","↑","↖","→","•","←","↘","↓","↙"][i*3+j]}</Btn>)}
              </div>)}
            </Group>
            <Group title="استعادة التنسيق">
              <Btn wide label="إزالة تنسيق الخلايا المخصص" onClick={()=>chain().setCellAttribute("fill",null).setCellAttribute("ink",null).setCellAttribute("borderInk",null).setCellAttribute("borderWeight",null).setCellAttribute("cellAlign",null).setCellAttribute("cellVerticalAlign",null).setCellAttribute("borderTopMode",null).setCellAttribute("borderRightMode",null).setCellAttribute("borderBottomMode",null).setCellAttribute("borderLeftMode",null).run()}>تنسيق الهوية</Btn>
            </Group>
            <Group title="إدارة الجدول">
              <Btn wide label="حذف الجدول" onClick={() => chain().deleteTable().run()}>حذف الجدول</Btn>
            </Group>
          </>)}
          {tab === "ctx" && ctx === "image" && (<>
            <Group title="حجم الصورة">
              {["25%", "50%", "75%", "100%"].map(w => (
                <Btn key={w} wide label={`عرض ${w}`} onClick={() => chain().updateAttributes("image", { width: w, widthMm: null, heightMm: null }).run()}>{w}</Btn>
              ))}
            </Group>
            <Group title="الأبعاد الدقيقة">
              {(["widthMm","heightMm"] as const).map(key=>
                <label key={key}>{key==="widthMm"?"العرض":"الارتفاع"} (مم)
                  <input key={String(editor.getAttributes("image")[key])} type="number" min={5} max={400} step={0.5}
                    aria-label={key==="widthMm"?"عرض الصورة بالملليمتر":"ارتفاع الصورة بالملليمتر"}
                    defaultValue={editor.getAttributes("image")[key]??""}
                    placeholder="تلقائي"
                    onBlur={e=>{
                      const raw=e.currentTarget.value;
                      const value=Number(raw);
                      if(raw!==""&&(!Number.isFinite(value)||value<5||value>400))return;
                      chain().updateAttributes("image",{[key]:raw===""?null:value,...(key==="widthMm"?{width:null}:{})}).run();
                    }}
                    onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}/>
                </label>)}
              <label><input type="checkbox" checked={editor.getAttributes("image").lockAspect!==false}
                onChange={e=>chain().updateAttributes("image",{lockAspect:e.target.checked}).run()}/> تثبيت النسبة عند سحب الزوايا</label>
              <Btn wide label="استعادة الأبعاد التلقائية" onClick={()=>chain().updateAttributes("image",{width:null,widthMm:null,heightMm:null}).run()}>تلقائي</Btn>
            </Group>
            <Group title="محاذاة الصورة">
              {(["start","center","end"] as const).map((align,i)=><Btn key={align} wide label={["بداية","وسط","نهاية"][i]} active={editor.getAttributes("image").align===align} onClick={()=>chain().updateAttributes("image",{align,mediaPlacement:align}).run()}>{["بداية","وسط","نهاية"][i]}</Btn>)}
            </Group>
            <Group title="إزاحة الصورة عن موضعها">
              {(["offsetXmm","offsetYmm"] as const).map(key=><label key={key}>{key==="offsetXmm"?"أفقي":"عمودي"} (مم)
                <select aria-label={key==="offsetXmm"?"الإزاحة الأفقية":"الإزاحة العمودية"} value={editor.getAttributes("image")[key]??0}
                  onChange={e=>chain().updateAttributes("image",{[key]:Number(e.target.value)}).run()}>
                  {Array.from({length:21},(_,i)=>i*5-50).map(v=><option key={v} value={v}>{v}</option>)}
                </select></label>)}
              <Btn wide label="إلغاء إزاحة الصورة" onClick={()=>chain().updateAttributes("image",{offsetXmm:0,offsetYmm:0}).run()}>إعادة الموضع</Btn>
            </Group>
            <Group title="طبقات الصورة">
              {([["normal","عادي"],["front","أمام النص"],["behind","خلف النص"]] as const).map(([mode,label])=>
                <Btn key={mode} wide label={label} active={(editor.getAttributes("image").layerMode??"normal")===mode}
                  onClick={()=>chain().updateAttributes("image",{layerMode:mode}).run()}>{label}</Btn>)}
              {([-1,1] as const).map(delta=><Btn key={delta} wide label={delta>0?"تقديم طبقة":"تأخير طبقة"} onClick={()=>chain().updateAttributes("image",{layerOrder:Math.max(0,Math.min(20,(Number(editor.getAttributes("image").layerOrder)||0)+delta))}).run()}>{delta>0?"تقديم":"تأخير"}</Btn>)}
            </Group>
            <Group title="التفاف النص">
              {([["none","فوق وأسفل"],["start","الصورة في البداية"],["end","الصورة في النهاية"]] as const).map(([mode,label])=>
                <Btn key={mode} wide label={label} active={(editor.getAttributes("image").wrapMode??"none")===mode}
                  onClick={()=>chain().updateAttributes("image",{wrapMode:mode}).run()}>{label}</Btn>)}
            </Group>
            <Group title="الدوران">
              {([-90,90] as const).map(delta=><Btn key={delta} wide label={delta<0?"دوران عكس الساعة":"دوران مع الساعة"} onClick={()=>chain().updateAttributes("image",{rotation:((Number(editor.getAttributes("image").rotation)||0)+delta+360)%360}).run()}>{delta<0?"↶ 90°":"↷ 90°"}</Btn>)}
              <Btn wide label="إعادة ضبط الدوران" onClick={()=>chain().updateAttributes("image",{rotation:0}).run()}>0°</Btn>
            </Group>
            <Group title="القص غير المتلف">
              {([["cropTop","أعلى"],["cropRight","يمين"],["cropBottom","أسفل"],["cropLeft","يسار"]] as const).map(([key,label])=>
                <label key={key}>{label} <select aria-label={`قص ${label}`} value={editor.getAttributes("image")[key]??editor.getAttributes("image").crop??0} onChange={e=>chain().updateAttributes("image",{[key]:Number(e.target.value)}).run()}>
                  {[...new Set([0,5,10,15,20,25,30,35,40,45,Number(editor.getAttributes("image")[key]??editor.getAttributes("image").crop??0)])].sort((a,b)=>a-b).map(v=><option key={v} value={v}>{v}%</option>)}
                </select></label>)}
              <Btn wide label="استعادة كامل الصورة" onClick={()=>chain().updateAttributes("image",{crop:0,cropTop:0,cropRight:0,cropBottom:0,cropLeft:0}).run()}>إلغاء القص</Btn>
            </Group>
            <Group title="المظهر">
              <label>الشفافية <select aria-label="شفافية الصورة" value={editor.getAttributes("image").opacity??1} onChange={e=>chain().updateAttributes("image",{opacity:Number(e.target.value)}).run()}>
                {[...new Set([1,.75,.5,.25,Number(editor.getAttributes("image").opacity??1)])].map(v=><option key={v} value={v}>{Math.round(v*100)}%</option>)}
              </select></label>
              <label>الإطار <select aria-label="سماكة إطار الصورة" value={editor.getAttributes("image").border??0} onChange={e=>chain().updateAttributes("image",{border:Number(e.target.value)}).run()}>
                {[...new Set([0,1,2,3,4,Number(editor.getAttributes("image").border??0)])].map(v=><option key={v} value={v}>{v} px</option>)}
              </select></label>
            </Group>
            <Group title="إدارة الصورة">
              <Btn wide label="حذف الصورة" onClick={() => chain().deleteSelection().run()}>حذف</Btn>
            </Group>
          </>)}
          {tab === "ctx" && ctx === "graph" && (
            <Group title="الرسم">
              <Btn wide primary label="تعديل الرسم" onClick={() => onGraph(editor.state.selection.from)}>تعديل الرسم</Btn>
              <Btn wide label="حذف الرسم" onClick={() => chain().deleteSelection().run()}>حذف</Btn>
            </Group>
          )}
          {tab === "ctx" && ctx === "columns" && (
            <Group title="الأعمدة">
              <Btn wide label="حذف كتلة العمودين مع محتواها" onClick={() => chain().deleteColumns().run()}>حذف الكتلة</Btn>
            </Group>
          )}
        </div>
      )}
    </div>
  );
}
