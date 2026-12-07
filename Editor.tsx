import WritingGuides from "./WritingGuides";
import { readChapterPublishing, type ChapterPublishing } from "./chapterPublishing";
import { boxPaginationModes, continuationModes } from "./boxPagination";
import { fixedPageRoles, isFixedPageRole, type FixedPageRole } from "./fixedPageRoles";
import DesignStudio from "./DesignStudio";
import { chapterRanges, swapAdjacentChapters } from "./chapterRanges";
import { readFreeLayout, type FreeLayout } from "./freeLayout";
import BoxDragControls from "./BoxDragControls";
import ColumnDivider from "./ColumnDivider";
import AcademicBandView from "./AcademicBandView";
import { furnitureTextStyle } from "./pageFurnitureTypography";
import { studioFurnitureTemplates } from "./pageFurnitureTemplates";
import { readIllustrationStyle, type IllustrationStyle } from "./illustrationStyle";
import InkEditor, { type InkValue } from "./InkEditor";
import { validInk } from "./InkDrawing";
import { createLayout } from "./layoutStudio";
import { insertIllustration, moveIllustrationToColumn, moveIllustrationToSection } from "./illustratedPlacement";
import { illustratedColumns, illustratedLayouts } from "./illustratedExamples";
import type { Node as DocumentNode } from "@tiptap/pm/model";
import {layoutPresets} from "./layoutStudio";
import {premiumBox,boxPalettes,boxGeometry,boxGeometryFields,readBoxGeometry} from "./boxStudio";
import { pageFrameUrl } from "./pageFrame";
import { Palette } from "lucide-react";
import {createWatermarkLayer,watermarkOnPage} from "./watermark";
import DocumentIdentity from "./DocumentIdentity";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment } from "@tiptap/pm/model";
import { NodeSelection, Selection, TextSelection, type Transaction } from "@tiptap/pm/state";
import BlockStyleLibrary from "./BlockStyleLibrary";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import type { MathfieldElement } from "mathlive";
import { paperDimensions, type MathPressDocument } from "./types";
import StudioMediaControls from "./StudioMediaControls";
import { blockLabel, blockTypes, blockFonts, blockFrames, designVariables, designs, educationBlock, solvedExample, premiumSolvedExample, premiumExampleSection, type PublishingIdentity } from "./creativeDesign";
import { createEditorSnapshot } from "./editorSnapshot";
import { normalizeDocumentNumbers, WesternNumerals, westernDigits } from "./numerals";
import { SmartMathInput } from "./SmartMathInput";
import { buildExtensions } from "./extensions";
import { EDIT_GRAPH_EVENT, type EditGraphDetail } from "./GraphNode";
import { sanitizeSpec, type GraphSpec } from "./graphSpec";
import Toolbar, { type RibbonActions } from "./Toolbar";
import GraphDialog from "./GraphDialog";
import SearchPanel from "./SearchPanel";
import ParagraphFormatDialog, { selectedParagraphFormat } from "./ParagraphFormat";
import EducationalInsert from "./EducationalInsert";
import MathTools from "./MathTools";
import { EDIT_MATH_EVENT, MATH_DRAFT_EVENT, mathFormat, returnFromMath, type MathDraftReader } from "./MathNodes";
import PrintPreview, { type PrintOptions } from "./PrintPreview";
import StyleManager from "./StyleManager";
import {
  applyEducationalStyle, educationalStyleDeclarations, resolveEducationalStyles, updateParagraphAttributes, type EducationalStyle
} from "./educationalStyles";

type Props = {
  doc: MathPressDocument;
  onChange: (content: JSONContent) => void;
  onDraft: (snapshot: (() => JSONContent | null) | null) => void;
  onDesign: (design?: string) => void;
  onIdentity: (identity?: PublishingIdentity) => void;
  onStyles: (styles: EducationalStyle[]) => void;
  onNumberStart: (numberingStart: number) => void;
  onNotice: (message: string) => void;
  actions: RibbonActions;
};

type ZoomMode = number | "width" | "page";
const zoomLevels = [.5, .75, 1, 1.25, 1.5, 2];
const zoomPreferenceKey = "mathpress-view-zoom";
function readZoomPreference(): ZoomMode {
  try {
    const value = localStorage.getItem(zoomPreferenceKey);
    if (value === "width" || value === "page") return value;
    const level = Number(value);
    if (zoomLevels.includes(level)) return level;
  } catch { /* The view still works with storage disabled. */ }
  return 1;
}

function educationalBlock(selection: Selection, outermost = false) {
  const selected = selection instanceof NodeSelection && selection.node.type.name === "educationBlock"
    ? { node: selection.node, pos: selection.from } : null;
  if (selected && !outermost) return selected;
  const head = selection.$from;
  for (let index = 1; index <= head.depth; index++) {
    const depth = outermost ? index : head.depth - index + 1;
    const node = head.node(depth);
    if (node.type.name === "educationBlock") return { node, pos: head.before(depth) };
  }
  return selected;
}

function isMediaSelection(selection: Selection) {
  return selection instanceof NodeSelection && ["image", "studioShape", "graph", "inkDrawing"].includes(selection.node.type.name);
}

export default function DocumentEditor({ doc, onChange, onDraft, onDesign, onIdentity, onStyles, onNumberStart, onNotice, actions }: Props) {
  const m = doc.page.marginsMm;
  const landscape = doc.page.orientation === "landscape";
  const [paperWidth,paperHeight] = paperDimensions(doc.page.size,landscape);
  const [smartMath, setSmartMath] = useState(() => {
    try { return localStorage.getItem("mathpress-smart-math") !== "off"; }
    catch { return true; }
  });
  const smartMathRef = useRef(smartMath);
  const activeDraftField = useRef<MathfieldElement | null>(null);
  const imagePicker = useRef<HTMLInputElement>(null);
  const extensions = useMemo(() => [...buildExtensions(), SmartMathInput.configure({ enabled: () => smartMathRef.current }), WesternNumerals], []);
  const toggleSmartMath = (enabled: boolean) => {
    smartMathRef.current = enabled;
    setSmartMath(enabled);
    try { localStorage.setItem("mathpress-smart-math", enabled ? "on" : "off"); }
    catch { /* This session keeps the selected setting. */ }
  };
  const [pageCount, setPageCount] = useState(1);
  const [printOptions, setPrintOptions] = useState<PrintOptions | null>(null);
  const [zoomMode, setZoomMode] = useState<ZoomMode>(readZoomPreference);
  const [fitZoom, setFitZoom] = useState(1);
  const [focusMode, setFocusMode] = useState(false);
  const [showPages, setShowPages] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [wordCount, setWordCount] = useState(0);
  const snapshotOf = useMemo(createEditorSnapshot, []);
  const stageRef = useRef<HTMLDivElement>(null);
  const watermarkRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const zoom = printOptions ? 1 : typeof zoomMode === "number" ? zoomMode : fitZoom;
  useEffect(() => {
    const host=watermarkRef.current;
    if (!host || !doc.watermark || printOptions) return;
    const watermark=doc.watermark;
    host.replaceChildren(...Array.from({length:pageCount},(_,index)=>{
      const page=document.createElement("div");
      page.className="watermark-editor-sheet";
      page.style.insetBlockStart=`calc(${index} * (var(--ph) + var(--gap)))`;
      if(watermarkOnPage(watermark,index+1)) page.append(createWatermarkLayer(watermark));
      return page;
    }));
    return ()=>host.replaceChildren();
  },[doc.watermark,pageCount,printOptions]);
  const [showSearch, setShowSearch] = useState(false);
  const [showParagraphFormat, setShowParagraphFormat] = useState(false);
  const [copiedParagraph, setCopiedParagraph] = useState<ReturnType<typeof selectedParagraphFormat> | undefined>(undefined);
  const [showStyles, setShowStyles] = useState(false);
  const styles = useMemo(() => resolveEducationalStyles(doc.educationalStyles), [doc.educationalStyles]);
  const styleSheet = useMemo(() => styles.map(style =>
    `.mp-editor [data-educational-style="${style.id}"] { ${educationalStyleDeclarations(style)} }`
  ).join("\n"), [styles]);
  const [latexOpen, setLatexOpen] = useState(false);
  const [latexDraft, setLatexDraft] = useState("");
  const [latexTarget, setLatexTarget] = useState<{ pos: number; inline: boolean } | null>(null);
  const [latexFormat, setLatexFormat] = useState<ReturnType<typeof mathFormat>>(() => mathFormat({}));
  const [latexWarning, setLatexWarning] = useState(false);
  const [ink, setInk] = useState<{ pos: number | null; value: InkValue; source: DocumentNode; anchor: Selection } | null>(null);
  const [graph, setGraph] = useState<{ pos: number | null; spec: GraphSpec | null; source: DocumentNode; anchor: Selection } | null>(null);
  const previewRef = useRef<MathfieldElement | null>(null);

  const [pageLabels, setPageLabels] = useState<string[]>([]);
  const [showCreative, setShowCreative] = useState(false);
  const [creativeCollapsed, setCreativeCollapsed] = useState(false);
  const [showBoxGallery, setShowBoxGallery] = useState(false);
  const [galleryDock, setGalleryDock] = useState<HTMLDivElement | null>(null);
  const [, refreshCreativeSelection] = useState(0);
  const [properties, setProperties] = useState(false);
  const [showMargins, setShowMargins] = useState(false);
  const [fixedPage, setFixedPage] = useState<{ design?: FreeLayout; source: DocumentNode; position: number; id?: string; role?: FixedPageRole; title?: string; publishing?: ChapterPublishing }>();
  const printOrigin = useRef<{ block: Element | null; offset: number; x: number; y: number; stageX: number; stageY: number } | null>(null);

  const editor = useEditor({
    extensions,
    shouldRerenderOnTransaction: false,
    content: doc.content,
    editorProps: {
      handleClick: (view,_pos,event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target || !view.dom.contains(target)) return false;
        const fixed = target.closest("[data-fixed-page]");
        if (fixed instanceof HTMLElement) {
          const position = view.posAtDOM(fixed, 0);
          const node = view.state.doc.nodeAt(position);
          if (node?.type.name === "fixedPage") {
            const design = readFreeLayout(node.attrs.design);
            if (design) setFixedPage({ design, position, id: node.attrs.id, role: node.attrs.role, title: node.attrs.title, publishing: readChapterPublishing(node.attrs.chapterPublishing) ?? undefined, source: view.state.doc });
            return true;
          }
        }
        const label = target.closest(".creative-block-label");
        const box = label?.parentElement;
        if (box?.matches("section[data-education-block]")) {
          const pos = view.posAtDOM(box,0)-1;
          if (view.state.doc.nodeAt(pos)?.type.name !== "educationBlock") return false;
          view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc,pos)));
          setShowCreative(true);
          return true;
        }
        if (target.closest("button,input,select,.no-print")) return false;
        const paragraph = target.closest(".creative-block-content p, .creative-block-content h1, .creative-block-content h2, .creative-block-content h3");
        if (paragraph && !target.closest("math-field,.math-node") && event.detail <= 1 && !event.shiftKey && !event.metaKey && !event.ctrlKey && !view.composing) {
          const start = view.posAtDOM(paragraph,0);
          const block = view.state.doc.resolve(start);
          if (block.parent.isTextblock && (view.state.selection instanceof NodeSelection || view.state.selection.$from.start() !== block.start())) {
            const click = view.posAtCoords({left:event.clientX,top:event.clientY})?.pos ?? start;
            const pos = Math.max(block.start(),Math.min(block.end(),click));
            view.focus();
            view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc,pos)));
            return true;
          }
        }
        const graphic = target.closest(".studio-shape,.graph-node,.studio-image,.ink-drawing");
        const parent = graphic?.parentNode;
        if (!graphic || !parent) return false;
        const pos = view.posAtDOM(parent,[...parent.childNodes].indexOf(graphic));
        const node = view.state.doc.nodeAt(pos);
        if (!node || !["studioShape","graph","image","inkDrawing"].includes(node.type.name)) return false;
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc,pos)));
        return true;
      },
      handleKeyDown: (_view, event) => {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "f") {
          event.preventDefault();
          setShowSearch(true);
          return true;
        }
        return false;
      },
      attributes: { dir: "rtl", lang: "ar", spellcheck: "true", class: "mp-editor", "aria-label": "محتوى المستند" }
    },
    onUpdate: ({ editor: ed }) => {
      const snapshot = snapshotOf(ed.state.doc);
      setWordCount(snapshot.words);
      onChange(snapshot.content);
    }
  });

  useEffect(() => {
    if (!editor) return;
    const root = editor.view.dom;
    const inspectDraft = (event: Event) => {
      const reader = (event as CustomEvent<MathDraftReader | null>).detail;
      activeDraftField.current = reader && event.target instanceof Element
        ? event.target.querySelector<MathfieldElement>("math-field")
        : null;
      onDraft(reader ? () => {
        if (editor.isDestroyed) return null;
        const draft = reader();
        const node = draft && editor.state.doc.nodeAt(draft.pos);
        if (!node || !draft || !["mathInline", "mathBlock"].includes(node.type.name)) return null;
        return editor.state.tr.setNodeMarkup(draft.pos, undefined, { ...node.attrs, latex: draft.latex }).doc.toJSON();
      } : null);
    };
    root.addEventListener(MATH_DRAFT_EVENT, inspectDraft);
    return () => root.removeEventListener(MATH_DRAFT_EVENT, inspectDraft);
  }, [editor, onDraft]);

  useEffect(() => {
    if (!editor) return;
    editor.storage.pagination.onPages = setPageCount;
    setPageCount(editor.storage.pagination.pages);
    return () => { editor.storage.pagination.onPages = null; };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const readContext = () => {
      const { selection } = editor.state;
      if (selection instanceof NodeSelection && isMediaSelection(selection))
        return { kind: "media", pos: selection.from, attrs: selection.node.attrs };
      const block = educationalBlock(selection);
      if (!block) return null;
      const parent = selection.$from.doc.resolve(block.pos).parent;
      return { kind: "block", pos: block.pos, attrs: block.node.attrs,
        example: parent.type.name === "educationBlock" && parent.attrs.kind === "example" ? parent : undefined };
    };
    let previous = readContext();
    const refresh = ({ transaction }: { transaction: Transaction }) => {
      if (!transaction.docChanged && !transaction.selectionSet) return;
      const current = readContext();
      if (previous?.kind === current?.kind && previous?.pos === current?.pos &&
          previous?.attrs === current?.attrs && previous?.example === current?.example) return;
      previous = current;
      refreshCreativeSelection(value => value + 1);
    };
    editor.on("transaction", refresh);
    return () => { editor.off("transaction", refresh); };
  }, [editor]);

  const furnitureTitle = doc.pageFurniture?.academic ? doc.title : undefined;

  // إعدادات الصفحة تصل إلى مقسّم الصفحات عبر تخزين الإضافة ثم يُعاد القياس.
  useEffect(() => {
    if (!editor) return;
    const st = editor.storage.pagination;
    st.footerText = doc.footerText;
    st.layout = {
      pageHeightMm: paperHeight,
      marginTopMm: m.top,
      marginBottomMm: m.bottom,
      headerText: doc.headerText,
      documentTitle:furnitureTitle,
      showPageNumbers: doc.showPageNumbers,
      furniture:doc.pageFurniture
    };
    editor.commands.repaginate();
  }, [editor, paperHeight, paperWidth, m.top, m.bottom, m.left, m.right, doc.headerText, doc.footerText, doc.showPageNumbers, doc.pageFurniture, furnitureTitle]);

  // اتجاه الصفحة عند الطباعة (@page لا يقبل متغيرات CSS فنكتبه ديناميكيًا).
  useEffect(() => {
    let style = document.getElementById("mp-page-style") as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = "mp-page-style";
      document.head.appendChild(style);
    }
    style.textContent = `@page{size:${paperWidth}mm ${paperHeight}mm;margin:0}`;
  }, [paperWidth, paperHeight]);

  const openInk = useCallback((pos: number | null = null) => {
    if (!editor) return;
    const {doc,selection} = editor.state;
    const attrs = pos === null ? null : doc.nodeAt(pos)?.attrs;
    setInk({pos,source:doc,anchor:selection,value:{
      strokes:validInk(attrs?.strokes) ? attrs.strokes : [],
      caption:typeof attrs?.caption === "string" ? attrs.caption : "",
      widthMm:Number(attrs?.widthMm) || 100
    }});
  }, [editor]);
  useEffect(() => {
    if (!editor) return;
    const root = editor.view.dom;
    const request = (event: Event) => openInk((event as CustomEvent<number>).detail);
    root.addEventListener("mathpress:edit-ink", request);
    return () => root.removeEventListener("mathpress:edit-ink",request);
  }, [editor,openInk]);

  const openGraph = useCallback((pos?: number) => {
    if (!editor) return;
    if (typeof pos === "number") {
      const node = editor.state.doc.nodeAt(pos);
      if (node?.type.name === "graph") {
        setGraph({ pos, spec: sanitizeSpec(node.attrs.spec), source: editor.state.doc, anchor: editor.state.selection });
        return;
      }
    }
    setGraph({ pos: null, spec: null, source: editor.state.doc, anchor: editor.state.selection });
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const handler = (e: Event) => openGraph((e as CustomEvent<EditGraphDetail>).detail.pos);
    const mathHandler = (e: Event) => {
      const { pos } = (e as CustomEvent<{ pos: number }>).detail;
      const node = editor.state.doc.nodeAt(pos);
      if (!node || !["mathInline", "mathBlock"].includes(node.type.name)) return;
      setLatexTarget({ pos, inline: node.type.name === "mathInline" });
      setLatexDraft(String(node.attrs.latex ?? ""));
      setLatexFormat(mathFormat(node.attrs));
      setLatexOpen(true);
    };
    dom.addEventListener(EDIT_GRAPH_EVENT, handler);
    const imageHandler = (event: Event) => onNotice((event as CustomEvent<string>).detail);
    dom.addEventListener("studio-image-error",imageHandler);
    dom.addEventListener(EDIT_MATH_EVENT, mathHandler);
    return () => {
      dom.removeEventListener(EDIT_GRAPH_EVENT, handler);
      dom.removeEventListener(EDIT_MATH_EVENT, mathHandler);
      dom.removeEventListener("studio-image-error",imageHandler);
    };
  }, [editor, openGraph, onNotice]);

  useEffect(() => {
    if (!latexOpen || !previewRef.current) return;
    previewRef.current.value = latexDraft;
    setLatexWarning(previewRef.current.errors.length > 0);
  }, [latexOpen, latexDraft]);

  useEffect(() => {
    editor?.commands.repaginate();
  }, [editor, styleSheet, zoom]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof zoomMode === "number" || printOptions) return;
    const width = (paperWidth) * 96 / 25.4;
    const height = (paperHeight) * 96 / 25.4;
    const fit = () => {
      const css = getComputedStyle(stage);
      const availableWidth = stage.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const visibleHeight = Math.min(stage.clientHeight, viewportHeight - Math.max(0, stage.getBoundingClientRect().top));
      const navigation = stage.querySelector(".page-navigation");
      const navigationHeight = navigation ? navigation.getBoundingClientRect().height +
        parseFloat(getComputedStyle(navigation).marginBlockEnd) : 0;
      const availableHeight = visibleHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) - navigationHeight;
      setFitZoom(Math.max(.2, Math.min(2, availableWidth / width, zoomMode === "page" ? availableHeight / height : 2)));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, [zoomMode, landscape, paperWidth, paperHeight, printOptions, showPages, focusMode]);

  useEffect(() => {
    if (!editor) return;
    const refreshPage = () => {
      const { from } = editor.state.selection;
      const starts = editor.storage.pagination.pageStarts as number[];
      setCurrentPage(1 + starts.filter(pos => pos <= from).length);
    };
    editor.on("transaction", refreshPage);
    setWordCount(snapshotOf(editor.state.doc).words);
    refreshPage();
    return () => { editor.off("transaction", refreshPage); };
  }, [editor, snapshotOf]);

  useEffect(() => {
    const source = paperRef.current?.querySelector<HTMLElement>(".editor-source");
    if (source) source.inert = !!printOptions;
  }, [printOptions]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!editor || !viewport) return;
    const keepActiveVisible = () => {
      const field = document.activeElement;
      if (!(field instanceof HTMLElement) || !editor.view.dom.contains(field)) return;
      const rect = field.getBoundingClientRect();
      if (field.matches("math-field") && rect.bottom > viewport.offsetTop + viewport.height)
        field.scrollIntoView({ block: "center", inline: "nearest" });
    };
    viewport.addEventListener("resize", keepActiveVisible);
    return () => viewport.removeEventListener("resize", keepActiveVisible);
  }, [editor]);

  useEffect(() => {
    if (!showPages || !editor || printOptions) return;
    let timer: number;
    const refresh = () => {
      const labels: string[] = [];
      const source = editor.view.dom;
      const breaks = [...source.querySelectorAll(".pg-header")].map(marker => marker.getBoundingClientRect().top);
      let page = 0;
      for (const block of source.children) {
        if (block.matches(".pg-break, .ProseMirror-gapcursor") || !block.textContent?.trim()) continue;
        const top = block.getBoundingClientRect().top;
        while (page < breaks.length && top >= breaks[page]) page++;
        if (!labels[page]) labels[page] = block.textContent.trim().slice(0, 54);
      }
      setPageLabels(labels);
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 200);
    };
    schedule();
    editor.on("update", schedule);
    return () => {
      editor.off("update", schedule);
      window.clearTimeout(timer);
    };
  }, [editor, showPages, pageCount, printOptions, zoom]);

  const finishActiveEquation = () => {
    if (!editor) return;
    const field = editor.view.dom.ownerDocument.activeElement;
    const target = field?.matches("math-field") && editor.view.dom.contains(field)
      ? field as MathfieldElement : activeDraftField.current;
    if (target && editor.view.dom.contains(target)) returnFromMath(target);
  };
  useEffect(() => {
    if (!editor) return;
    const saveShortcut = (event: KeyboardEvent) => {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey || event.isComposing) return;
      const key=event.key.toLowerCase();if(key!=="s"&&key!=="p")return;
      event.preventDefault();
      finishActiveEquation();
      if(key==="s")actions.onSave();else actions.onPrint();
    };
    window.addEventListener("keydown", saveShortcut, true);
    return () => window.removeEventListener("keydown", saveShortcut, true);
  });
  if (!editor) return null;

  const openNewLatex = (latex = "") => {
    setLatexTarget(null);
    setLatexFormat(mathFormat({}));
    setLatexDraft(latex);
    setLatexOpen(true);
  };
  const closeLatex = () => {
    setLatexOpen(false);
    editor.commands.focus();
  };
  const insertLatex = (kind: "inline" | "block", duplicate = false) => {
    const latex = westernDigits(latexDraft.trim());
    if (!latex) return;
    if (!latexTarget) {
      if (kind === "inline") editor.chain().focus().insertMathInline(latex, false).run();
      else editor.chain().focus().insertMathBlock(latex, false).run();
    } else {
      const { pos, inline } = latexTarget;
      const node = editor.state.doc.nodeAt(pos);
      if (!node || node.type.name !== (inline ? "mathInline" : "mathBlock")) return;
      const type = kind === "inline" ? "mathInline" : "mathBlock";
      const attrs = { ...node.attrs, ...mathFormat(latexFormat), latex };
      if (type === node.type.name && !duplicate) {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, attrs));
      } else {
        const equation = { type, attrs };
        const content = kind === "inline" && !inline ? { type: "paragraph", content: [equation] } : equation;
        const range = duplicate ? pos + node.nodeSize : { from: pos, to: pos + node.nodeSize };
        if (!editor.commands.insertContentAt(range, content)) {
          onNotice("تعذر تغيير موضع المعادلة في الكتلة الحالية.");
          return;
        }
      }
    }
    closeLatex();
  };
  const deleteLatex = () => {
    if (!latexTarget) return;
    const node = editor.state.doc.nodeAt(latexTarget.pos);
    if (node?.type.name === (latexTarget.inline ? "mathInline" : "mathBlock"))
      editor.commands.deleteRange({ from: latexTarget.pos, to: latexTarget.pos + node.nodeSize });
    closeLatex();
  };

  const saveGraph = (spec: GraphSpec) => {
    if (!graph) return;
    if (!editor.state.doc.eq(graph.source)) {
      onNotice("تغيّر المستند أثناء تحرير الرسم. أعد فتح محرر الرسم من الموضع المطلوب.");
      return;
    }
    const tr = graph.pos === null
      ? insertIllustration(editor.state, graph.anchor, editor.schema.nodes.graph.create({ spec }))
      : editor.state.tr.setNodeMarkup(graph.pos, undefined, { ...editor.state.doc.nodeAt(graph.pos)?.attrs, spec });
    if (!tr) {
      onNotice("ضع المؤشر داخل قسم واحد لإدراج الرسم.");
      return;
    }
    editor.view.dispatch(tr);
    setGraph(null);
  };

  const findBlock = (outermost = false) => educationalBlock(editor.state.selection, outermost);
  const selected = findBlock();
  const currentLayout=(()=>{const {selection}=editor.state;if(selection instanceof NodeSelection && selection.node.type.name==="columns")return {node:selection.node,pos:selection.from};const {$from}=selection;for(let d=$from.depth;d>0;d--)if($from.node(d).type.name==="columns")return {node:$from.node(d),pos:$from.before(d)};return null;})();
  const updateLayout=(attrs:Record<string,unknown>)=>{if(!currentLayout)return;editor.view.dispatch(editor.state.tr.setNodeMarkup(currentLayout.pos,undefined,{...currentLayout.node.attrs,...attrs}));};

  const applyIllustratedLayout = (preset: string, count: number) => {
    if (preset === "step-figure") {
      const { selection } = editor.state;
      const { $from } = selection;
      const selectedNode = selection instanceof NodeSelection ? selection.node : null;
      const depth = Array.from({length:$from.depth},(_,index)=>$from.depth-index)
        .find(level=>$from.node(level).attrs.exampleRole === "solution");
      const solution = selectedNode?.attrs.exampleRole === "solution"
        ? {node:selectedNode,pos:selection.from} : depth ? {node:$from.node(depth),pos:$from.before(depth)} : null;
      if (solution) {
        const tr = editor.state.tr;
        solution.node.forEach((step,offset)=>{
          if (step.attrs.exampleRole !== "step" || step.content.content.some(child=>child.type.name==="columns")) return;
          const start = tr.mapping.map(solution.pos + offset + 2);
          const end = start + step.content.size;
          const row = illustratedColumns(preset,step.content.content.map(child=>child.toJSON()));
          tr.replaceWith(start,end,editor.schema.nodeFromJSON(row));
        });
        if (tr.docChanged) editor.view.dispatch(tr);
        return;
      }
    }
    if (currentLayout) {
      if (currentLayout.node.childCount === count) { updateLayout({layout:preset,widths:null}); return; }
      const columns: JSONContent[][] = Array.from({length: count},()=>[]);
      currentLayout.node.forEach((column,_offset,index)=>{
        column.forEach(block=>columns[Math.min(index,count-1)].push(block.toJSON()));
      });
      const replacement = editor.schema.nodeFromJSON(illustratedColumns(preset,...columns));
      const pos = currentLayout.pos;
      const tr = editor.state.tr.replaceWith(pos,pos+currentLayout.node.nodeSize,replacement);
      editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)));
      return;
    }
    const { selection } = editor.state;
    const { $from } = selection;
    if (selection.empty && $from.parent.isTextblock && $from.depth > 1 &&
        $from.node($from.depth-1).type.name === "educationBlock") {
      const content = [$from.parent.toJSON()];
      const layout = preset === "stack-before-after" || preset === "stack-graphic-first" ||
        preset === "wide-left" || preset === "two-thirds-left"
        ? illustratedColumns(preset,[],content) : illustratedColumns(preset,content);
      const pos = $from.before();
      const tr = editor.state.tr.replaceWith(pos,$from.after(),editor.schema.nodeFromJSON(layout));
      editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)));
      return;
    }
    const tr = insertIllustration(editor.state,selection,editor.schema.nodeFromJSON(createLayout(preset)));
    if (tr) editor.view.dispatch(tr);
  };

  const mediaSelected = isMediaSelection(editor.state.selection);
  const illustration = editor.state.selection instanceof NodeSelection && mediaSelected &&
    editor.state.selection.node.type.name !== "image" ? editor.state.selection.node : null;
  const illustrationStyle = readIllustrationStyle(illustration?.attrs.illustrationStyle) ?? {};
  const setIllustrationStyle = (patch: Partial<IllustrationStyle>) => {
    const {selection,tr} = editor.state;
    if (!(selection instanceof NodeSelection) || selection.node !== illustration) return;
    const next = {...illustrationStyle,...patch};
    for (const key of Object.keys(next) as (keyof IllustrationStyle)[]) if (next[key] === undefined) delete next[key];
    tr.setNodeMarkup(selection.from,undefined,{...selection.node.attrs,illustrationStyle:Object.keys(next).length ? next : null});
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,selection.from)));
  };
  const editBlock = (attrs: Record<string, unknown>) => {
    const block = findBlock();
    if (block) editor.view.dispatch(editor.state.tr.setNodeMarkup(block.pos, undefined, {...block.node.attrs,...attrs}));
  };
  const exampleSection = (() => {
    if (!selected) return null;
    const at = editor.state.doc.resolve(selected.pos);
    return at.parent.type.name === "educationBlock" && (at.parent.attrs.kind === "example" || at.parent.attrs.exampleRole === "solution")
      ? { parent:at.parent, pos:at.start(), index:at.index() } : null;
  })();
  const moveExampleSection = (direction: -1 | 1) => {
    if (!exampleSection) return;
    const { parent, pos, index } = exampleSection;
    const destination = index + direction;
    if (destination < 0 || destination >= parent.childCount) return;
    const children = Array.from({length:parent.childCount},(_,i)=>parent.child(i));
    const [section] = children.splice(index,1);
    children.splice(destination,0,section);
    const target = pos + children.slice(0,destination).reduce((offset,node)=>offset+node.nodeSize,0);
    const tr = editor.state.tr.replaceWith(pos,pos+parent.content.size,Fragment.from(children));
    editor.view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(target+1))));
    editor.view.focus();
  };
  const paperStyle = {
    ...designVariables(doc.creativeDesign ?? (doc.publishingIdentity ? "academic" : undefined)),
    ...(doc.publishingIdentity ? {"--creative-accent":doc.publishingIdentity.accent,
      "--creative-tint":doc.publishingIdentity.tint,"--creative-font":doc.publishingIdentity.font} : {}),
    "--editor-zoom": zoom,
    "--numbering-start": (doc.numberingStart ?? 1) - 1,
    "--pt": `${m.top}mm`,
    "--pb": `${m.bottom}mm`,
    "--px": `${m.left}mm`,
    "--pl": `${m.left}mm`,
    "--pr": `${m.right}mm`,
    "--pw": paperWidth+"mm",
    "--ph": paperHeight+"mm"
  } as CSSProperties;
  const paperImages = [
    doc.pageFrame && pageFrameUrl(doc.pageFrame, paperWidth, paperHeight),
    doc.background && `url("${doc.background}")`
  ].filter(Boolean);
  if (paperImages.length && printOptions?.backgrounds && !printOptions.economical) {
    Object.assign(paperStyle, { "--print-background-image": paperImages.join(", ") });
  } else if (paperImages.length && !printOptions) {
    const count = Math.min(Math.max(pageCount, 1), 60);
    Object.assign(paperStyle, {
      backgroundImage: Array.from({ length: count }, () => paperImages.join(", ")).join(", "),
      backgroundSize: "var(--pw) var(--ph)",
      backgroundRepeat: "no-repeat",
      backgroundPosition: Array.from({ length: count }, (_, page) =>
        paperImages.map(() => `0 calc(${page} * (var(--ph) + var(--gap)))`).join(", ")).join(", ")
    });
  }

  const openPrint = () => {
    finishActiveEquation();
    const { $from } = editor.state.selection;
    const block = $from.depth > 0 ? editor.view.nodeDOM($from.before($from.depth)) : null;
    printOrigin.current = {
      block: block instanceof Element ? block : null, offset: $from.parentOffset,
      x: window.scrollX, y: window.scrollY,
      stageX: stageRef.current?.scrollLeft ?? 0, stageY: stageRef.current?.scrollTop ?? 0
    };
    setShowSearch(false);
    setPrintOptions({ backgrounds: true, numbers: doc.showPageNumbers, economical: false });
  };

  const goToPage = (page: number) => {
    const target = page === 1 ? paperRef.current : paperRef.current?.querySelectorAll(".pg-header")[page - 2];
    target?.scrollIntoView({ block: "start", inline: "nearest" });
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else onNotice("وضع ملء الشاشة غير متاح في هذا المتصفح.");
    } catch { onNotice("تعذر تفعيل وضع ملء الشاشة."); }
  };

  const chapters = showPages ? chapterRanges(editor.state.doc) : [];
  const explicitPages: { node: DocumentNode; position: number }[] = [];
  if (showPages) editor.state.doc.forEach((node, position) => {
    if (node.type.name === "fixedPage") explicitPages.push({ node, position });
  });
  const editExplicitPage = (node: DocumentNode, position: number) => {
    const design = readFreeLayout(node.attrs.design);
    if (design) setFixedPage({ design, position, id: node.attrs.id, role: node.attrs.role, title: node.attrs.title, publishing: readChapterPublishing(node.attrs.chapterPublishing) ?? undefined, source: editor.state.doc });
  };
  const moveExplicitPage = (index: number, target: number) => {
    const left = explicitPages[index];
    const right = explicitPages[target];
    const { state, view } = editor;
    if (!left || !right || index === target || state.doc.nodeAt(left.position) !== left.node || state.doc.nodeAt(right.position) !== right.node) return;
    const tr = state.tr.replaceWith(left.position, left.position + 1, right.node)
      .replaceWith(right.position, right.position + 1, left.node);
    tr.setSelection(NodeSelection.create(tr.doc, right.position));
    view.dispatch(closeHistory(tr));
  };

  return (
    <>
      <style>{styleSheet}</style>
      {fixedPage && <DesignStudio mode="page" metadata={<div className="fixed-page-metadata">
            <label>نوع الصفحة <select value={fixedPage.role ?? ""} onChange={event => {
              const role = event.target.value;
              setFixedPage({ ...fixedPage, role: isFixedPageRole(role) ? role : undefined });
            }}>
              <option value="">صفحة تصميم ثابتة</option>
              {Object.entries(fixedPageRoles).filter(([key]) => key !== "design").map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select></label>
            <label>اسم الصفحة <input maxLength={120} value={fixedPage.title ?? ""} onChange={event => setFixedPage({ ...fixedPage, title: event.target.value })}/></label>
            {fixedPage.role === "chapter" && <details>
              <summary>نشر الفصل</summary>
              <label><input type="checkbox" checked={!!fixedPage.publishing?.linked} onChange={event =>
                setFixedPage({ ...fixedPage, publishing: { ...fixedPage.publishing, linked: event.target.checked } })}/> الارتباط بالفصل السابق</label>
              <fieldset disabled={fixedPage.publishing?.linked}>
                {(["header", "footer"] as const).map(key => <label key={key}>{key === "header" ? "رأس الفصل" : "تذييل الفصل"}
                  <input maxLength={240} value={fixedPage.publishing?.[key] ?? ""} onChange={event =>
                    setFixedPage({ ...fixedPage, publishing: { ...fixedPage.publishing, [key]: event.target.value || undefined } })}/>
                </label>)}
                <label>هوية الفصل <select value={fixedPage.publishing?.identity ?? ""} onChange={event =>
                  setFixedPage({ ...fixedPage, publishing: { ...fixedPage.publishing, identity: event.target.value || undefined } })}>
                  <option value="">هوية المستند</option>{designs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                </select></label>
                <label>بداية ترقيم الفصل <input type="number" min={1} max={9999} step={1}
                  value={fixedPage.publishing?.start ?? ""} onChange={event => {
                    const start = event.target.valueAsNumber;
                    if (event.target.value === "" || Number.isInteger(start) && start >= 1 && start <= 9999)
                      setFixedPage({ ...fixedPage, publishing: { ...fixedPage.publishing, start: Number.isNaN(start) ? undefined : start } });
                  }}/></label>
              </fieldset>
            </details>}
          </div>} studio={{
        initial: fixedPage.design,
        onClose: () => setFixedPage(undefined),
        onApply: design => {
              const state = editor.state;
              if (state.doc !== fixedPage.source) {
                onNotice("تغيّر المستند أثناء التصميم. احفظ الصفحة كملف MathPage قبل إعادة المحاولة.");
                return;
              }
              const { position, id } = fixedPage;
              const settings = fixedPage.role === "chapter" && fixedPage.publishing;
              const chapterPublishing = settings && Object.values(settings).some(Boolean) ? settings : null;
              const attrs = { id: id ?? crypto.randomUUID(), design, role: fixedPage.role || null,
                title: fixedPage.title?.trim() || null, chapterPublishing };
              const tr = id ? state.tr.setNodeMarkup(position, undefined, attrs)
                : state.tr.insert(position, state.schema.nodes.fixedPage.create(attrs));
              editor.view.dispatch(closeHistory(tr));
              setFixedPage(undefined);
        }
      }}/>}
      {printOptions && <PrintPreview paper={paperRef} editor={editor} options={printOptions}
        onChange={setPrintOptions} documentName={doc.title} paperSize={doc.page.size} paperGeometry={{ width: paperWidth, height: paperHeight, ...m }}
        watermark={doc.watermark} coverImage={doc.coverImage}
        selectedBlock={printOrigin.current?.block} selectedOffset={printOrigin.current?.offset}
        onClose={() => {
          const origin = printOrigin.current;
          setPrintOptions(null);
          requestAnimationFrame(() => {
            if (editor.isDestroyed) return;
            editor.commands.focus(undefined, { scrollIntoView: false });
            if (origin) {
              stageRef.current?.scrollTo(origin.stageX, origin.stageY);
              window.scrollTo(origin.x, origin.y);
            }
          });
        }} onPrint={actions.onPrint} />}
      {!printOptions && focusMode && <div className="focus-controls no-print">
        <button type="button" onClick={() => { setFocusMode(false); editor.commands.focus(); }}>إنهاء وضع التركيز</button>
      </div>}
      {!printOptions && !focusMode && <Toolbar
        imagePicker={imagePicker}
        editor={editor}
        onProperties={() => setProperties(value => !value)}
        propertiesOpen={properties}
        designToggle={<button type="button" className="tb-btn compact-design-toggle" aria-label="التصميم والصناديق"
          aria-expanded={showCreative && !creativeCollapsed} title="التصميم والصناديق" onClick={() => {
            if (properties || creativeCollapsed) { setProperties(false); setCreativeCollapsed(false); setShowCreative(true); }
            else setShowCreative(value => !value);
          }}>
          <Palette size={18} aria-hidden="true" />
        </button>}
        page={doc.page}
        actions={{
          ...actions,
          onNew: () => { finishActiveEquation(); actions.onNew(); },
          onNewBlank: actions.onNewBlank && (() => { finishActiveEquation(); actions.onNewBlank?.(); }),
          onSave: () => { finishActiveEquation(); actions.onSave(); },
          onSaveCopy: () => { finishActiveEquation(); actions.onSaveCopy?.(); },
          onExport: () => { finishActiveEquation(); actions.onExport(); },
          onNormalizeNumbers: () => {
            finishActiveEquation();
            const tr = normalizeDocumentNumbers(editor.state.tr);
            if (tr.docChanged) {
              editor.view.dispatch(tr);
              editor.view.dispatch(closeHistory(editor.state.tr).setMeta("addToHistory", false));
              onNotice("حُوّلت أرقام المحتوى إلى الإنجليزية.");
            } else onNotice("أرقام المحتوى إنجليزية بالفعل.");
          },
          onPrint: openPrint
        }}
        onSearch={() => setShowSearch(v => !v)}
        paragraphTools={<section className="rb-group" aria-label="تنسيق متقدم للفقرة">
          <div className="rb-line">
            <button type="button" onClick={() => setShowParagraphFormat(true)}>تنسيق الفقرة</button>
            <button type="button" onClick={() => setCopiedParagraph(selectedParagraphFormat(editor))}>نسخ تنسيق الفقرة</button>
            <button type="button" disabled={copiedParagraph === undefined}
              onClick={() => updateParagraphAttributes(editor, { paragraphFormat: copiedParagraph })}>لصق تنسيق الفقرة</button>
          </div>
        </section>}
        viewTools={<section className="rb-group" aria-label="عرض المستند">
          <div className="rb-line">
            <label>التكبير <select aria-label="تكبير العرض" value={zoomMode}
              onChange={e => {
                const value = e.target.value;
                setZoomMode(value === "width" || value === "page" ? value : Number(value));
                try { localStorage.setItem(zoomPreferenceKey, value); }
                catch { /* Preference persistence is optional. */ }
              }}>
              <option value="width">ملاءمة العرض</option><option value="page">صفحة كاملة</option>
              {zoomLevels.map(value => <option key={value} value={value}>{value * 100}%</option>)}
            </select></label>
            <button type="button" onClick={() => {
              if (doc.page.size !== "A4" || doc.page.orientation !== "portrait") {
                onNotice("يتطلب إدراج صفحة التصميم مستند A4 عمودياً.");
                return;
              }
              const { doc: source, selection: { $from } } = editor.state;
              setFixedPage({ source, position: $from.depth ? $from.after(1) : $from.pos });
            }}>إدراج صفحة تصميم ثابتة</button>
            <button type="button" onClick={() => setShowPages(v => !v)} aria-pressed={showPages}>لوحة الصفحات</button>
            <button type="button" onClick={() => setFocusMode(true)}>وضع التركيز</button>
            <button type="button" onClick={() => { void toggleFullscreen(); }}>ملء الشاشة</button>
          </div>
        </section>}
        mathTools={<MathTools editor={editor} onSource={openNewLatex} />}
        educationalTools={<>
          <button type="button" className="primary-action ribbon-box-gallery" onClick={()=>{
            setProperties(false);
            setCreativeCollapsed(false);
            setShowCreative(true);
            setShowBoxGallery(true);
          }}>معرض الصناديق التعليمية</button>
          <details className="rb-group">
            <summary>أنماط الفقرات البسيطة</summary>
            <section aria-label="الأنماط التعليمية">
            <div className="rb-line">
              <select aria-label="تطبيق نمط تعليمي" value="" onChange={e => applyEducationalStyle(editor, e.target.value || null)}>
                <option value="" disabled>تطبيق نمط…</option>
                {styles.map(style => <option key={style.id} value={style.id}>{style.name}</option>)}
              </select>
              <button type="button" onClick={() => applyEducationalStyle(editor, null)}>إزالة النمط</button>
              <button type="button" onClick={() => setShowStyles(true)}>إدارة الأنماط</button>
            </div>
            </section>
          </details>
          <EducationalInsert editor={editor} styles={styles} numberStart={doc.numberingStart ?? 1} onNumberStart={onNumberStart} />
        </>}
        onOpenLatex={() => openNewLatex()}
        onGraph={openGraph}
        onError={onNotice}
      />}
      {!printOptions && !focusMode && showSearch && <SearchPanel editor={editor} close={() => { setShowSearch(false); editor.commands.focus(); }} />}
      {showParagraphFormat && <ParagraphFormatDialog editor={editor} close={() => setShowParagraphFormat(false)} />}
      {showStyles && <StyleManager key={doc.id} overrides={doc.educationalStyles ?? []}
        onChange={onStyles} onApply={id => applyEducationalStyle(editor, id)} onClose={() => setShowStyles(false)} />}
      <div className="publishing-workspace">
        <div className="gallery-dock no-print" ref={setGalleryDock} />
        {!properties && !focusMode && !printOptions && (showCreative || selected || mediaSelected || currentLayout || showBoxGallery) &&
          <aside className="contextual-design-panel no-print" data-collapsed={creativeCollapsed} aria-label="خصائص التصميم" onKeyDown={event => {
            if (event.key === "Escape" && !creativeCollapsed && !event.defaultPrevented) {
              setCreativeCollapsed(true);
              editor.commands.focus();
            }
          }}>
            <div className="contextual-design-heading">
              <button type="button" aria-expanded={!creativeCollapsed} aria-controls="contextual-design-content"
                onClick={() => setCreativeCollapsed(value => !value)}>
                {creativeCollapsed ? "إظهار خصائص التصميم" : "طي خصائص التصميم"}
              </button>
            </div>
            <div id="contextual-design-content" hidden={creativeCollapsed}>
      {!focusMode&&!printOptions&&currentLayout&&<section className="layout-studio-controls no-print" aria-label="خصائص توزيع المحتوى">
        <strong>Layout Studio</strong><label>نسبة الأعمدة <select value={currentLayout.node.attrs.layout} onChange={e=>updateLayout({layout:e.target.value,widths:null})}>{layoutPresets.filter(p=>p.weights.length===currentLayout.node.childCount).map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label>الفاصل (px) <input type="number" min={0} max={24} value={currentLayout.node.attrs.gap} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isFinite(n))updateLayout({gap:Math.min(24,Math.max(0,n))});}}/></label>
        <label><input type="checkbox" checked={currentLayout.node.attrs.separator} onChange={e=>updateLayout({separator:e.target.checked})}/> خط بين الأعمدة</label>
        <label>المحاذاة <select value={currentLayout.node.attrs.align} onChange={e=>updateLayout({align:e.target.value})}><option value="start">أعلى</option><option value="center">وسط</option></select></label>
        {mediaSelected && ([-1, 1] as const).map(direction => <button type="button" key={direction}
          onClick={() => {
            const tr = moveIllustrationToColumn(editor.state, direction);
            if (tr) editor.view.dispatch(tr);
            else onNotice("لا يوجد عمود مجاور في هذا الاتجاه.");
          }}>{direction < 0 ? "نقل الرسم إلى العمود الأيمن" : "نقل الرسم إلى العمود الأيسر"}</button>)}
        <button type="button" onClick={()=>editor.chain().focus().unwrapColumns().run()}>فك التخطيط دون حذف المحتوى</button>
      </section>}
      {!focusMode && !printOptions && (showCreative || selected || mediaSelected || showBoxGallery) && <section className="creative-tools no-print" aria-label="أدوات Creative Studio">
        {(mediaSelected || selected || showCreative) && <StudioMediaControls editor={editor} onNotice={onNotice}
          showShapePicker={showCreative || !!selected} />}
        {(showCreative || selected || showBoxGallery) && <>
          <label>هوية المستند <select value={doc.creativeDesign ?? ""} onChange={event =>
            onDesign(event.target.value || undefined)}>
            <option value="">الافتراضية</option>
            {designs.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <DocumentIdentity current={doc.publishingIdentity} apply={onIdentity} notice={onNotice} />
          <BlockStyleLibrary dock={galleryDock} open={showBoxGallery} setOpen={setShowBoxGallery} selected={selected?.node.attrs}
            apply={editBlock} notice={onNotice}
            wrap={(kind,attrs) => {
              if (editor.state.selection.empty) return onNotice("حدد فقرة أو أكثر أولًا.");
              if (!editor.chain().focus().wrapIn("educationBlock",{kind,...attrs}).run())
                onNotice("تعذر إحاطة هذا التحديد. اختر فقرات من المستوى نفسه.");
            }}
            insertSolvedExample={(palette,detailed) => {
              let number=0;
              editor.state.doc.descendants(node=>{
                if (node.type.name==="educationBlock" && node.attrs.kind==="example" && /^[0-9]+$/.test(node.attrs.exampleNumber ?? ""))
                  number=Math.max(number,Number(node.attrs.exampleNumber));
              });
              const target=findBlock(true);
              const edit=editor.chain().focus();
              if(target) edit.insertContentAt(target.pos+target.node.nodeSize,(palette?premiumSolvedExample(number+1,palette,detailed):solvedExample(number+1))).run();
              else edit.insertContent((palette?premiumSolvedExample(number+1,palette,detailed):solvedExample(number+1))).run();
            }}
            insert={(kind, attrs) => {
              const block = educationBlock(kind);
              const next={...block,attrs:{...block.attrs,...attrs}};
              const target=findBlock(true);
              const edit=editor.chain().focus();
              if(target) edit.insertContentAt(target.pos+target.node.nodeSize,next).run();
              else edit.insertContent(next).run();
            }} />
          {selected && illustration && <div className="illustrated-actions" role="group" aria-label="موضع الرسم داخل الصندوق">
            <label>محاذاة الرسم <select aria-label="محاذاة الرسم" value={illustrationStyle.align ?? ""} onChange={e=>setIllustrationStyle({align:(e.target.value || undefined) as IllustrationStyle["align"]})}>
              <option value="">الافتراضية</option><option value="right">يمين</option><option value="center">وسط</option><option value="left">يسار</option><option value="full">عرض كامل</option>
            </select></label>
            <label>عرض الرسم (%) <input type="number" min={10} max={100} value={illustrationStyle.percent ?? ""} onChange={e=>{
              const value = e.target.valueAsNumber;
              if (value >= 10 && value <= 100) setIllustrationStyle({percent:value});
              else if (e.target.value === "") setIllustrationStyle({percent:undefined});
            }}/></label>
            <label>المسافة حول الرسم (px) <input type="number" min={0} max={32} value={illustrationStyle.gap ?? ""} onChange={e=>{
              const value = e.target.valueAsNumber;
              if (value >= 0 && value <= 32) setIllustrationStyle({gap:value});
              else if (e.target.value === "") setIllustrationStyle({gap:undefined});
            }}/></label>
          </div>}
          {selected && <details className="illustrated-box-tools">
            <summary onMouseDown={event=>event.preventDefault()}>أدوات الصندوق المصوّر</summary>
            <div className="illustrated-actions" role="group" aria-label="إدراج داخل الصندوق">
              <button type="button" onClick={() => openNewLatex()}>معادلة</button>
              <button type="button" onMouseDown={event=>event.preventDefault()} onClick={() => { finishActiveEquation(); openGraph(); }}>رسم بياني داخل الصندوق</button>
              <button type="button" onMouseDown={event=>event.preventDefault()} onClick={() => imagePicker.current?.click()}>صورة داخل الصندوق</button>
              <button type="button" onMouseDown={event=>event.preventDefault()} onClick={() => { finishActiveEquation(); openInk(); }}>رسم حر داخل الصندوق</button>
              <button type="button" onClick={() => {
                const tr = insertIllustration(editor.state, editor.state.selection,
                  editor.schema.nodes.studioShape.create({kind:"triangle", trianglePreset:"right"}));
                if (tr) editor.view.dispatch(tr);
              }}>مثلث قائم داخل الصندوق</button>
              <button type="button" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>جدول</button>
              {mediaSelected && ([-1,1] as const).map(direction => <button type="button" key={direction}
                onClick={()=>{
                  const tr = moveIllustrationToSection(editor.state,direction);
                  if (tr) editor.view.dispatch(tr);
                  else onNotice("لا يوجد قسم تعليمي مجاور في هذا الاتجاه.");
                }}>{direction===-1 ? "نقل الرسم إلى القسم السابق" : "نقل الرسم إلى القسم التالي"}</button>)}
            </div>
            <div className="illustrated-layouts" role="group" aria-label="قوالب توزيع الرسوم">
              {illustratedLayouts.map(([id, label, sizes]) => <button type="button" key={id}
                onClick={() => applyIllustratedLayout(id,sizes.length)}>
                <span className="illustrated-layout-preview" data-layout={id} aria-hidden="true">
                  {sizes.map((size, index) => <i key={index} style={{flex: size}}>{id==="figure-comparison" || id==="three" ||
                    (id==="stack-before-after" ? index!==1 : index!==0) ? "△" : "≡"}</i>)}
                </span>{label}
              </button>)}
            </div>
          </details>}
          {selected && <fieldset className="selected-box-properties">
            <legend>خصائص الصندوق</legend>
            <details><summary>الطباعة</summary>
            <label>تقسيم الصندوق في الطباعة <select value={selected.node.attrs.boxPagination ?? ""}
              onChange={event => editBlock({ boxPagination: event.target.value || null })}>
              <option value="">تقسيم تلقائي</option>
              {Object.entries(boxPaginationModes).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select></label>
            <label>عنوان المتابعة <select value={selected.node.attrs.boxContinuation ?? ""}
              onChange={event => editBlock({ boxContinuation: event.target.value || null })}>
              <option value="">تابع + عنوان الصندوق</option>
              {Object.entries(continuationModes).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select></label>
            </details>
            <details><summary>النمط والهوية</summary>
            <label>التصميم <select value={selected.node.attrs.appearance==="premium"?"premium":"legacy"} onChange={e=>editBlock(e.target.value==="premium"?premiumBox(selected.node.attrs.kind,"royal",selected.node.attrs.frame):{appearance:null})}><option value="legacy">التصميم السابق</option><option value="premium">Box Studio 2.1</option></select></label>
            <label>تطبيق هوية <select aria-label="تطبيق هوية الصندوق" value="" onChange={e=>{if(e.target.value)editBlock(premiumBox(selected.node.attrs.kind,e.target.value,selected.node.attrs.frame));}}><option value="">اختر هوية</option>{boxPalettes.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
            <label>النوع <select value={selected.node.attrs.kind} onChange={event=>editBlock({kind:event.target.value})}>
              {blockTypes.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </select></label>
            <label>بنية الصندوق <select value={selected.node.attrs.frame ?? ""} onChange={event=>editBlock({frame:event.target.value || null})}>
              <option value="">حسب النوع</option>
              {blockFrames.map((frame,index)=><option key={frame} value={frame}>{["رأس ملوّن","شريط جانبي","عنوان عائم","إطار مزدوج","خطوات","مقارنة","نتيجة","تنبيه"][index]}</option>)}
            </select></label>
            </details>
            <details><summary>الخط</summary>
            <label>خط الصندوق <select value={selected.node.attrs.font ?? ""} onChange={event=>editBlock({font:event.target.value || null})}>
              <option value="">خط المستند</option>
              {blockFonts.map(font=><option key={font}>{font}</option>)}
            </select></label>
            <label>حجم خط الصندوق <input type="number" min={10} max={30} value={selected.node.attrs.size ?? ""}
              onChange={event=>{const size=event.target.valueAsNumber;editBlock({size:Number.isInteger(size)?Math.max(10,Math.min(30,size)):null});}} /></label>
            </details>
            <details open><summary>العنوان والترقيم</summary>
            <label>العنوان <input maxLength={160} placeholder={blockLabel(selected.node.attrs.kind)} value={selected.node.attrs.title} onChange={event=>editBlock({title:event.target.value})}/></label>
            <button type="button" onClick={()=>editBlock({title:""})}>استعادة العنوان الافتراضي</button>
            <label>ترقيم الصندوق <select value={selected.node.attrs.numberingMode??(selected.node.attrs.exampleNumber?"manual":"none")} onChange={e=>editBlock({numberingMode:e.target.value,exampleNumber:e.target.value==="none"?null:selected.node.attrs.exampleNumber})}><option value="none">بدون رقم</option><option value="auto">تلقائي حسب النوع</option><option value="manual">يدوي</option></select></label>
            {(selected.node.attrs.numberingMode==="manual"||(!selected.node.attrs.numberingMode&&selected.node.attrs.exampleNumber))&&<label>رقم الصندوق <input inputMode="numeric" maxLength={8} value={selected.node.attrs.exampleNumber??""} onChange={e=>editBlock({numberingMode:"manual",exampleNumber:westernDigits(e.target.value).replace(/[^0-9]/g,"")||null})}/></label>}
            <button type="button" onClick={()=>{const tr=editor.state.tr;const kind=selected.node.attrs.kind;editor.state.doc.descendants((n,pos)=>{if(n.type.name==="educationBlock"&&n.attrs.kind===kind&&!["step","solution","question","given","required","result","note"].includes(n.attrs.exampleRole))tr.setNodeMarkup(pos,undefined,{...n.attrs,numberingMode:"auto"});});if(tr.docChanged)editor.view.dispatch(tr);}}>ترقيم جميع الصناديق من هذا النوع</button>
            {selected.node.attrs.appearance==="premium"&&<><label>لون العنوان <input type="color" value={selected.node.attrs.headingColor??selected.node.attrs.accent??"#17477d"} onChange={e=>editBlock({headingColor:e.target.value})}/></label><label>تعبئة العنوان <select value={selected.node.attrs.headingFinish??""} onChange={e=>editBlock({headingFinish:e.target.value||null})}><option value="">لون ثابت</option><option value="gradient">تدرج لوني</option></select></label><label>السنة والدور / الشارة <input maxLength={80} value={selected.node.attrs.sourceTag??""} onChange={e=>editBlock({sourceTag:e.target.value||null})} placeholder="2023 · التمهيدي"/></label></>}
            </details>
            <details><summary>المظهر</summary>
            <label>اللون <input type="color" value={selected.node.attrs.accent ?? "#193c6b"} onChange={event=>editBlock({accent:event.target.value})}/></label>
            <label>الخلفية <input type="color" value={selected.node.attrs.background ?? "#eef4fa"} onChange={event=>editBlock({background:event.target.value})}/></label>
            <label>كثافة الخلفية <input type="number" min={20} max={100} value={selected.node.attrs.surface ?? ""}
              onChange={event=>{const n=event.target.valueAsNumber;editBlock({surface:Number.isInteger(n)?Math.max(20,Math.min(100,n)):null});}} /></label>
            <label>ظل الصندوق <select value={selected.node.attrs.shadow ?? ""} onChange={event=>editBlock({shadow:event.target.value || null})}>
              <option value="">الافتراضي</option><option value="none">بلا ظل</option><option value="soft">ظل خفيف</option>
            </select></label>
            <label>استدارة الحواف <input type="number" min={0} max={30} value={selected.node.attrs.radius ?? ""} onChange={event=> {
              const value = event.target.valueAsNumber;
              editBlock({radius:Number.isInteger(value) ? Math.max(0,Math.min(30,value)) : null});
            }}/></label>
            </details>
            <details><summary>التخطيط</summary>
            <details>
              <summary>إعدادات دقيقة للصندوق</summary>
              {boxGeometryFields.map(field => <label key={field}>{boxGeometry[field].label}
                <input type="number" min={boxGeometry[field].min} max={boxGeometry[field].max}
                  value={selected.node.attrs[field] ?? ""}
                  onChange={event => editBlock({ [field]: readBoxGeometry(field, event.target.valueAsNumber) })}/>
              </label>)}
            </details>
            <label>الحشوة <input type="number" min={0} max={48} value={selected.node.attrs.padding ?? ""} onChange={event=> {
              const value = event.target.valueAsNumber;
              editBlock({padding:Number.isInteger(value) ? Math.max(0,Math.min(48,value)) : null});
            }}/></label>
            </details>
            <details><summary>إدارة الصندوق</summary>
            <label><input type="checkbox" checked={selected.node.attrs.hideTitle} onChange={event=>editBlock({hideTitle:event.target.checked})}/> إخفاء العنوان</label>
            {selected.node.attrs.exampleRole==="solution"&&<button type="button" onClick={()=>{const b=findBlock();if(b)editor.chain().focus().insertContentAt(b.pos+b.node.nodeSize-1,premiumExampleSection("step",b.node.attrs.examplePalette??"royal")).run();}}>إضافة خطوة حل</button>}
            {selected.node.attrs.exampleRole==="step"&&<button type="button" onClick={()=>{const b=findBlock();if(b)editor.chain().focus().insertContentAt(b.pos+b.node.nodeSize,premiumExampleSection("step",b.node.attrs.examplePalette??"royal")).run();}}>إضافة خطوة تالية</button>}
            {selected.node.attrs.exampleRole==="root"&&<button type="button" onClick={()=>{const b=findBlock();if(b)editor.chain().focus().insertContentAt(b.pos+b.node.nodeSize-1,premiumExampleSection("note",b.node.attrs.examplePalette??"royal")).run();}}>إضافة ملاحظة للمثال</button>}
            {exampleSection && <>
              <button type="button" disabled={exampleSection.index===0} onClick={()=>moveExampleSection(-1)}>تقديم القسم</button>
              <button type="button" disabled={exampleSection.index===exampleSection.parent.childCount-1} onClick={()=>moveExampleSection(1)}>تأخير القسم</button>
              {exampleSection.parent.attrs.exampleRole!=="solution"&&<button type="button" onClick={()=>{
                const note=exampleSection.parent.attrs.exampleRole==="root"?premiumExampleSection("note",exampleSection.parent.attrs.examplePalette??"royal"):educationBlock("note");
                editor.chain().focus().insertContentAt(exampleSection.pos+exampleSection.parent.content.size,note).run();
              }}>إضافة ملاحظة للمثال</button>}
            </>}
            <button type="button" onClick={() => editBlock({appearance:null,headingColor:null,headingFinish:null,sourceTag:null,title:"",accent:null,background:null,padding:null,radius:null,hideTitle:false,frame:null,font:null,size:null,surface:null,shadow:null})}>استعادة التنسيق</button>
            <button type="button" onClick={() => {
              const block = findBlock();
              if (block) editor.chain().focus().insertContentAt(block.pos + block.node.nodeSize,block.node.toJSON()).run();
            }}>تكرار الصندوق</button>
            <button type="button" onClick={() => {
              const block = findBlock();
              if (block) editor.chain().focus().deleteRange({from:block.pos,to:block.pos+block.node.nodeSize}).run();
            }}>حذف الصندوق</button>
            </details>
          </fieldset>}
        </>}
      </section>}
            </div>
          </aside>}
        {properties && !focusMode && !printOptions && <aside className="studio-properties no-print" aria-label="خصائص المستند" onKeyDown={event => {
          if (event.key === "Escape") { setProperties(false); editor.commands.focus(); }
        }}>
          <div className="panel-heading"><strong>خصائص المستند</strong><button type="button" onClick={() => setProperties(false)}>إغلاق</button></div>
          <label><input type="checkbox" checked={smartMath} onChange={e => toggleSmartMath(e.target.checked)} /> التحويل التلقائي للمعادلات</label>
          <p>اكتب <bdi>$…$</bdi> لمعادلة سطرية أو <bdi>$$…$$</bdi> لمعادلة مستقلة.</p>
          <p>{doc.page.size} · {landscape ? "أفقي" : "عمودي"}</p>
          <label><input type="checkbox" checked={showMargins} onChange={e => setShowMargins(e.target.checked)} /> حدود مساحة الكتابة</label>
          <button type="button" onClick={() => actions.onPageSettings("layout")}>إعدادات الهوامش والصفحة</button>
          <button type="button" onClick={() => setShowParagraphFormat(true)}>خصائص الفقرة</button>
        </aside>}
      <div className={`page-stage${focusMode ? " document-focus" : ""}`} ref={stageRef}>
        {showPages && !focusMode && !printOptions && <nav className="page-navigation no-print" aria-label="التنقل بين الصفحات">
          {chapters.length > 0 && <details className="explicit-page-list chapter-list">
            <summary>الفصول ومحتواها</summary>
            {chapters.map((chapter, index) => <div key={chapter.id}>
              <button type="button" onClick={() => (editor.view.nodeDOM(chapter.from) as HTMLElement | null)?.scrollIntoView({ block: "center" })}>{chapter.title}</button>
              {([-1, 1] as const).map(direction => <button type="button" key={direction}
                aria-label={`${direction < 0 ? "تقديم" : "تأخير"} الفصل الكامل ${index + 1}`}
                disabled={!chapters[index + direction]}
                onClick={() => {
                  const state = editor.state;
                  const other = chapters[index + direction];
                  const move = other && swapAdjacentChapters(state.doc, chapter.id, other.id);
                  if (move) {
                    const tr = state.tr.replaceWith(move.from, move.to, move.content);
                    editor.view.dispatch(closeHistory(tr.setSelection(NodeSelection.create(tr.doc, move.from))));
                  }
                }}>{direction < 0 ? "↑" : "↓"}</button>)}
            </div>)}
          </details>}
          {explicitPages.length > 0 && <section aria-label="الصفحات الصريحة" className="explicit-page-list">
            {explicitPages.map(({ node, position }, index) => <div key={node.attrs.id} data-explicit-page-index={index}>
              <button type="button" className="explicit-page-grip" aria-label={`سحب صفحة التصميم ${index + 1}`}
                onPointerDown={event => {
                  if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={event => {
                  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                  const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-explicit-page-index]");
                  if (row) moveExplicitPage(index, Number(row.dataset.explicitPageIndex));
                }}>⠿</button>
              <button type="button" onClick={() => editExplicitPage(node, position)}>
                {node.attrs.title || (isFixedPageRole(node.attrs.role) ? fixedPageRoles[node.attrs.role] : "صفحة تصميم")}
              </button>
              <button type="button" aria-label={`الانتقال إلى صفحة التصميم ${index + 1}`}
                onClick={() => (editor.view.nodeDOM(position) as HTMLElement | null)?.scrollIntoView({ block: "center" })}>↪</button>
              <button type="button" aria-label={`تقديم صفحة التصميم ${index + 1}`} disabled={index === 0} onClick={() => moveExplicitPage(index, index - 1)}>↑</button>
              <button type="button" aria-label={`تأخير صفحة التصميم ${index + 1}`} disabled={index === explicitPages.length - 1} onClick={() => moveExplicitPage(index, index + 1)}>↓</button>
              <button type="button" aria-label={`تكرار صفحة التصميم ${index + 1}`} onClick={() => {
                if (editor.state.doc.nodeAt(position) !== node) return;
                editor.view.dispatch(closeHistory(editor.state.tr.insert(position + 1, node.type.create({ ...node.attrs, id: crypto.randomUUID() }))));
              }}>＋</button>
              <button type="button" aria-label={`حذف صفحة التصميم ${index + 1}`} onClick={() => {
                if (editor.state.doc.nodeAt(position) !== node) return;
                editor.view.dispatch(closeHistory(editor.state.tr.delete(position, position + 1)));
              }}>×</button>
            </div>)}
          </section>}
          {Array.from({ length: pageCount }, (_, index) => <button type="button" key={index}
            aria-label={`صفحة ${index + 1}`} aria-current={currentPage === index + 1 ? "page" : undefined}
            onClick={() => goToPage(index + 1)}>
            <span className="studio-page-number">{index + 1}</span>
            <span className="studio-page-caption" aria-hidden="true">{pageLabels[index]}</span>
          </button>)}
        </nav>}
        <article ref={paperRef} className={`paper${printOptions ? " preview-paper" : ""}${printOptions?.economical ? " economical-paper" : ""}${printOptions?.grayscale ? " grayscale-paper" : ""}`}
          id="print-document" data-creative-design={doc.publishingIdentity ? "custom" : doc.creativeDesign} style={paperStyle}>
          <div className="editor-source">
            {doc.pageFurniture?.academic ? <AcademicBandView group="header" furniture={doc.pageFurniture} text={doc.headerText} title={doc.title} total={pageCount}/> :
            <div className="paper-header" aria-hidden="true" data-furniture-rule={doc.pageFurniture?.rule || undefined} data-furniture-preset={doc.pageFurniture?.preset?.startsWith("studio:") ? undefined : doc.pageFurniture?.preset} data-furniture-template={studioFurnitureTemplates(doc.pageFurniture?.preset)?.header}>
              <span className="furniture-lead" style={furnitureTextStyle(doc.pageFurniture?.typography?.headerLead)}>{doc.headerText}</span>
              {doc.pageFurniture?.headerCenter && <span className="furniture-center" style={furnitureTextStyle(doc.pageFurniture.typography?.headerCenter)}>{doc.pageFurniture.headerCenter}</span>}
              {doc.pageFurniture?.headerEnd && <span className="furniture-trail" style={furnitureTextStyle(doc.pageFurniture.typography?.headerEnd)}>{doc.pageFurniture.headerEnd}</span>}
            </div>}
            <EditorContent editor={editor} />
            {!focusMode && !printOptions && selected && editor.state.selection instanceof NodeSelection &&
              editor.state.selection.node.type.name === "educationBlock" &&
              <BoxDragControls key={selected.pos} editor={editor} position={selected.pos} node={selected.node} zoom={zoom}/>}
            {!focusMode && !printOptions && currentLayout && Array.from({length:currentLayout.node.childCount-1},(_,index)=>
              <ColumnDivider key={index} index={index} editor={editor} node={currentLayout.node} position={currentLayout.pos} zoom={zoom}/>)}
          </div>
          {showMargins && !focusMode && !printOptions && <WritingGuides editor={editor} paper={paperRef} zoom={zoom}/>}
          {!printOptions && doc.watermark && <div className="watermark-editor" aria-hidden="true" ref={watermarkRef}/>}
          {printOptions && <div className="mp-editor print-pages" />}
        </article>
      </div>

      </div>
      {!focusMode && !printOptions && <div className="document-view-status no-print">
        <span title="الصفحات النهائية في معاينة الطباعة">صفحة {currentPage} من {pageCount} · تقديري</span><span>{wordCount} كلمة</span><span dir="ltr">{Math.round(zoom * 100)}%</span>
      </div>}
      {ink && <InkEditor value={ink.value} close={()=>setInk(null)} save={value=>{
        if (!editor.state.doc.eq(ink.source)) {
          onNotice("تغيّر المستند أثناء الرسم. احفظ التعديل في الموضع الصحيح بعد إعادة فتحه.");
          return;
        }
        const tr = ink.pos === null
          ? insertIllustration(editor.state,ink.anchor,editor.schema.nodes.inkDrawing.create(value))
          : editor.state.tr.setNodeMarkup(ink.pos,undefined,{...editor.state.doc.nodeAt(ink.pos)?.attrs,...value});
        if (!tr) { onNotice("ضع المؤشر داخل قسم واحد قبل الرسم."); return; }
        editor.view.dispatch(tr);
        setInk(null);
      }} />}
      {graph && <GraphDialog initial={graph.spec} onSave={saveGraph} onClose={() => setGraph(null)} />}

      {latexOpen && (
        <div className="modal-backdrop no-print" onClick={closeLatex}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={latexTarget ? "تحرير معادلة LaTeX" : "إدراج معادلة من LaTeX"}
            onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === "Escape") closeLatex(); }}>
            <strong>{latexTarget ? "تحرير معادلة LaTeX" : "إدراج معادلة من LaTeX"}</strong>
            <p className="muted">الصق أو اكتب مصدر LaTeX، مثل <code dir="ltr">\int_0^1 x^2\,dx</code></p>
            <textarea
              className="latex-input"
              dir="ltr"
              autoFocus
              value={latexDraft}
              onChange={e => setLatexDraft(westernDigits(e.target.value))}
              spellCheck={false}
              aria-label="مصدر LaTeX"
            />
            <div className="latex-preview">
              <math-field ref={el => { previewRef.current = el as unknown as MathfieldElement | null; }} read-only />
            </div>
            {latexWarning && <p className="gerror" role="status">راجع صياغة LaTeX قبل الحفظ.</p>}
            {latexTarget && <div className="grow-row">
              <label className="gfield">لون المعادلة<input type="color" value={latexFormat.color ?? "#161616"}
                onChange={e => setLatexFormat({ ...latexFormat, color: e.target.value })} /></label>
              <label className="gfield">الحجم (نقطة)<input type="number" min="8" max="72" value={latexFormat.size ?? ""}
                onChange={e => setLatexFormat({ ...latexFormat, size: e.target.valueAsNumber || null })} /></label>
              <label className="gfield">محاذاة الكتلة<select value={latexFormat.align ?? ""}
                onChange={e => setLatexFormat(mathFormat({ ...latexFormat, align: e.target.value }))}>
                <option value="">افتراضية</option><option value="right">يمين</option><option value="center">وسط</option><option value="left">يسار</option>
              </select></label>
            </div>}
            <div className="modal-actions">
              <button type="button" className="primary-action" disabled={!latexDraft.trim()} onClick={() => insertLatex("block")}>
                {latexTarget ? "حفظ ككتلة" : "إدراج كتلة"}
              </button>
              <button type="button" disabled={!latexDraft.trim()} onClick={() => insertLatex("inline")}>
                {latexTarget ? "حفظ داخل السطر" : "إدراج داخل السطر"}
              </button>
              {latexTarget && <>
                <button type="button" disabled={!latexDraft.trim()} onClick={() => insertLatex(latexTarget.inline ? "inline" : "block", true)}>تكرار</button>
                <button type="button" onClick={() => {
                  void navigator.clipboard.writeText(latexDraft).then(() => onNotice("تم نسخ LaTeX."))
                    .catch(() => onNotice("تعذر النسخ تلقائيًا."));
                }}>نسخ LaTeX</button>
                <button type="button" className="danger" onClick={deleteLatex}>حذف المعادلة</button>
              </>}
              <button type="button" onClick={closeLatex}>إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
