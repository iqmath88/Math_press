import {tableThemeVariables,tableThemes} from "./tableStudio";
import {BoxNumbering} from "./boxNumbering";
import {WordShortcuts} from "./wordShortcuts";
import {createLayout,layoutPresets,layoutGap,normalizeLayoutWidths} from "./layoutStudio";
import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Document from "@tiptap/extension-document";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import FontFamily from "@tiptap/extension-font-family";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Placeholder from "@tiptap/extension-placeholder";
import { StudioShape } from "./StudioShape";
import { StudioImage } from "./StudioImage";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import { CreativeBlock } from "./CreativeBlock";
import { MathBlock, MathInline } from "./MathNodes";
import { Pagination } from "./Pagination";
import { DocumentSearch } from "./DocumentSearch";
import { ParagraphFormatAttributes } from "./ParagraphFormat";
import { EducationalStyleAttributes } from "./educationalStyles";
import { EducationalLists } from "./educationalLists";
import { GraphNode } from "./GraphNode";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    direction: { setDirection: (dir: "rtl" | "ltr") => ReturnType };
    fontSize: { setFontSize: (size: string) => ReturnType; unsetFontSize: () => ReturnType };
    pageBreak: { insertPageBreak: () => ReturnType };
    columns: { insertColumns: (preset?:string) => ReturnType; deleteColumns: () => ReturnType; unwrapColumns: () => ReturnType };
  }
}

/** اتجاه الكتلة (RTL/LTR) لكل فقرة أو عنوان أو قائمة. */
const Direction = Extension.create({
  name: "direction",
  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading", "bulletList", "orderedList", "blockquote"],
      attributes: {
        dir: {
          default: null,
          parseHTML: el => el.getAttribute("dir"),
          renderHTML: attrs => (attrs.dir ? { dir: attrs.dir as string } : {})
        }
      }
    }];
  },
  addCommands() {
    return {
      setDirection: dir => ({ chain }) =>
        chain()
          .updateAttributes("paragraph", { dir })
          .updateAttributes("heading", { dir })
          .updateAttributes("bulletList", { dir })
          .updateAttributes("orderedList", { dir })
          .updateAttributes("blockquote", { dir })
          .run()
    };
  }
});

/** حجم الخط بوحدة النقطة (pt). */
const FontSize = Extension.create({
  name: "fontSize",
  addGlobalAttributes() {
    return [{
      types: ["textStyle"],
      attributes: {
        fontSize: {
          default: null,
          parseHTML: el => (el as HTMLElement).style.fontSize?.replace("pt", "") || null,
          renderHTML: attrs => (attrs.fontSize ? { style: `font-size:${attrs.fontSize}pt` } : {})
        }
      }
    }];
  },
  addCommands() {
    return {
      setFontSize: size => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
      unsetFontSize: () => ({ chain }) => chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run()
    };
  }
});

/** فاصل صفحة يدوي. */
const PageBreak = Node.create({
  name: "pageBreak",
  group: "layoutBlock",
  atom: true,
  selectable: true,
  draggable: true,
  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-page-break": "", class: "page-break-marker" }), ["span", "فاصل صفحة"]];
  },
  addCommands() {
    return {
      insertPageBreak: () => ({ chain, tr }) => {
        const insertion = chain().insertContent({ type: "pageBreak" });
        if (tr.doc.lastChild?.type.name === "pageBreak") {
          const end = tr.doc.content.size;
          insertion.insertContentAt(end, { type: "paragraph" }).setTextSelection(end + 1);
        }
        return insertion.run();
      }
    };
  }
});

/** المستند يقبل كتل المحتوى وكتل التخطيط (عمودان، فاصل صفحة) في المستوى الأعلى فقط. */
const LayoutDocument = Document.extend({ content: "(block|layoutBlock)+" });

/** عمود واحد داخل كتلة الأعمدة. */
const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  defining: true,
  parseHTML() {
    return [{ tag: "div[data-column]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-column": "", class: "col" }), 0];
  }
});

/** كتلة بعمودين متجاورين (مناسبة لأوراق العمل: مسائل قصيرة متشابهة). لا تُقسَّم بين صفحتين. */
const Columns = Node.create({
  name: "columns",
  group: "layoutBlock compositionBlock",
  content: "column{2,3}",
  addAttributes(){return {
    layout:{default:"equal",parseHTML:el=>layoutPresets.some(p=>p.id===el.dataset.layoutPreset)?el.dataset.layoutPreset:"equal",renderHTML:attrs=>({"data-layout-preset":layoutPresets.some(p=>p.id===attrs.layout)?attrs.layout:"equal"})},
    widths:{default:null,parseHTML:el=>{try{const v=JSON.parse(el.dataset.layoutWidths??"null");return normalizeLayoutWidths(v,el.children.length);}catch{return null;}},renderHTML:()=>({})},
    equalHeight:{default:false,parseHTML:el=>el.dataset.layoutEqualHeight==="true",renderHTML:attrs=>({"data-layout-equal-height":attrs.equalHeight===true?"true":"false"})},
    connectorColor:{default:null,parseHTML:el=>el.dataset.connectorColor??null,renderHTML:attrs=>typeof attrs.connectorColor==="string"&&/^#[0-9a-f]{6}$/i.test(attrs.connectorColor)?{"data-connector-color":attrs.connectorColor,style:`--connector-color:${attrs.connectorColor}`}:{}},
    connectorWidth:{default:1,parseHTML:el=>Number(el.dataset.connectorWidth??1),renderHTML:attrs=>{const n=[1,2,3].includes(attrs.connectorWidth)?attrs.connectorWidth:1;return {"data-connector-width":n,style:`--connector-width:${n}px`};}},
    connectorStyle:{default:"solid",parseHTML:el=>el.dataset.connectorStyle==="dashed"?"dashed":el.dataset.connectorStyle==="none"?"none":"solid",renderHTML:attrs=>({"data-connector-style":["solid","dashed","none"].includes(attrs.connectorStyle)?attrs.connectorStyle:"solid"})},
    gap:{default:12,parseHTML:el=>layoutGap(Number(el.dataset.layoutGap??12)),renderHTML:attrs=>({"data-layout-gap":layoutGap(attrs.gap),style:`--layout-gap:${layoutGap(attrs.gap)}px`})},
    separator:{default:false,parseHTML:el=>el.dataset.layoutSeparator==="true",renderHTML:attrs=>({"data-layout-separator":attrs.separator===true?"true":"false"})},
    align:{default:"start",parseHTML:el=>["center","end","stretch"].includes(el.dataset.layoutAlign??"")?el.dataset.layoutAlign:"start",renderHTML:attrs=>({"data-layout-align":["center","end","stretch"].includes(attrs.align)?attrs.align:"start"})}
  };},
  isolating: true,
  defining: true,
  parseHTML() {
    return [{ tag: "div[data-columns]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const widths=normalizeLayoutWidths(node.attrs.widths,node.childCount);
    const custom=widths?{"data-layout-widths":JSON.stringify(widths),style:`--layout-tracks:${widths.map(w=>`minmax(0,${w}fr)`).join(" ")}`} : {};
    return ["div", mergeAttributes(HTMLAttributes, { "data-columns": "", class: "columns-block" },custom), 0];
  },
  addCommands() {
    return {
      insertColumns: (preset="equal") => ({ commands }) => commands.insertContent(createLayout(preset)),
      unwrapColumns: () => ({state,tr,dispatch}) => {
        const {$from}=state.selection;
        for(let d=$from.depth;d>0;d--){const node=$from.node(d);if(node.type.name!=="columns")continue;
          const children: import("@tiptap/pm/model").Node[]=[];node.forEach(col=>col.forEach(child=>children.push(child)));
          if(dispatch)dispatch(tr.replaceWith($from.before(d),$from.after(d),children));return true;
        }return false;
      },
      deleteColumns: () => ({ state, tr, dispatch }) => {
        const { $from } = state.selection;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "columns") {
            if (dispatch) dispatch(tr.delete($from.before(d), $from.after(d)));
            return true;
          }
        }
        return false;
      }
    };
  }
});

/** يضمن وجود فقرة بعد آخر كتلة غير نصية (معادلة، صورة، جدول...) ليتمكن المستخدم من متابعة الكتابة. */
const TRAP_TYPES = ["mathBlock", "image", "pageBreak", "horizontalRule", "table", "graph", "columns"];
const TrailingParagraph = Extension.create({
  name: "trailingParagraph",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey("mathpress-trailing-paragraph"),
      appendTransaction: (_trs, _old, state) => {
        const last = state.doc.lastChild;
        if (!last || !TRAP_TYPES.includes(last.type.name)) return null;
        return state.tr.insert(state.doc.content.size, state.schema.nodes.paragraph.create());
      }
    })];
  }
});

const StudioTable=Table.extend({addAttributes(){return {...this.parent?.(),
 studioTheme:{default:null,parseHTML:el=>tableThemes.some(t=>t.id===el.dataset.studioTable)?el.dataset.studioTable:null,renderHTML:attrs=>tableThemeVariables(attrs.studioTheme)},
 studioStripe:{default:true,parseHTML:el=>el.dataset.tableStripe!=="false",renderHTML:attrs=>({"data-table-stripe":attrs.studioStripe===false?"false":"true"})},
 studioDensity:{default:"compact",parseHTML:el=>el.dataset.tableDensity==="comfortable"?"comfortable":"compact",renderHTML:attrs=>({"data-table-density":attrs.studioDensity==="comfortable"?"comfortable":"compact"})},
 studioBorder:{default:"grid",parseHTML:el=>["horizontal","outline","none"].includes(el.dataset.tableBorder??"")?el.dataset.tableBorder:"grid",renderHTML:attrs=>({"data-table-border":["horizontal","outline","none"].includes(attrs.studioBorder)?attrs.studioBorder:"grid"})}
};}});
const tableCellDesign = {
  ink:{default:null,parseHTML:(el:HTMLElement)=>el.dataset.cellInk??null,renderHTML:(attrs:Record<string,unknown>)=>typeof attrs.ink==="string"&&/^#[0-9a-f]{6}$/i.test(attrs.ink)?{"data-cell-ink":attrs.ink,style:`color:${attrs.ink}`}:{}},
  borderWeight:{default:null,parseHTML:(el:HTMLElement)=>el.dataset.cellBorderWeight?Number(el.dataset.cellBorderWeight):null,renderHTML:(attrs:Record<string,unknown>)=>[0,1,2,3].includes(Number(attrs.borderWeight))&&attrs.borderWeight!==null?{"data-cell-border-weight":attrs.borderWeight,style:`border-width:${Number(attrs.borderWeight)}px`}:{}},
  fill: {
    default:null, parseHTML:(el:HTMLElement)=>el.dataset.cellFill ?? null,
    renderHTML:(attrs:Record<string,unknown>)=>typeof attrs.fill==="string" && /^#[0-9a-f]{6}$/i.test(attrs.fill)
      ? {"data-cell-fill":attrs.fill,style:`background-color:${attrs.fill}`} : {}
  },
  borderInk: {
    default:null, parseHTML:(el:HTMLElement)=>el.dataset.cellBorder ?? null,
    renderHTML:(attrs:Record<string,unknown>)=>typeof attrs.borderInk==="string" && /^#[0-9a-f]{6}$/i.test(attrs.borderInk)
      ? {"data-cell-border":attrs.borderInk,style:`border-color:${attrs.borderInk}`} : {}
  },
  ...Object.fromEntries(["Top","Right","Bottom","Left"].map(side=>[`border${side}Mode`,{
    default:null,
    parseHTML:(el:HTMLElement)=>{const v=el.getAttribute(`data-border-${side.toLowerCase()}-mode`);return v&&["none","solid","dashed","dotted","double"].includes(v)?v:null;},
    renderHTML:(attrs:Record<string,unknown>)=>{const v=String(attrs[`border${side}Mode`]);return ["none","solid","dashed","dotted","double"].includes(v)?{[`data-border-${side.toLowerCase()}-mode`]:v,style:`border-${side.toLowerCase()}-style:${v}`}:{};}
  }])),
  cellVerticalAlign: {
    default:null,
    parseHTML:(el:HTMLElement)=>["top","middle","bottom"].includes(el.dataset.cellVerticalAlign??"")?el.dataset.cellVerticalAlign:null,
    renderHTML:(attrs:Record<string,unknown>)=>["top","middle","bottom"].includes(String(attrs.cellVerticalAlign))
      ? {"data-cell-vertical-align":attrs.cellVerticalAlign,style:`vertical-align:${attrs.cellVerticalAlign}`} : {}
  },
  cellAlign: {
    default:null, parseHTML:(el:HTMLElement)=>el.dataset.cellAlign ?? null,
    renderHTML:(attrs:Record<string,unknown>)=>["start","center","end"].includes(String(attrs.cellAlign))
      ? {"data-cell-align":attrs.cellAlign,style:`text-align:${attrs.cellAlign}`} : {}
  }
};

export function buildExtensions() {
  return [
    StarterKit.configure({ document: false, heading: { levels: [1, 2, 3] }, codeBlock: false }),
    LayoutDocument,
    Underline,
    Subscript,
    Superscript,
    TextStyle,
    Color,
    FontFamily,
    FontSize,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Direction,
    StudioShape,
    StudioImage.configure({ inline: false, allowBase64: true }),
    StudioTable.configure({ resizable: false }),
    TableRow.extend({addAttributes(){return {...this.parent?.(),minHeightMm:{default:null,parseHTML:(el:HTMLElement)=>{const v=Number(el.dataset.rowHeight);return v>=5&&v<=100?v:null;},renderHTML:(attrs:Record<string,unknown>)=>typeof attrs.minHeightMm==="number"&&attrs.minHeightMm>=5&&attrs.minHeightMm<=100?{"data-row-height":attrs.minHeightMm,style:`height:${attrs.minHeightMm}mm`}:{}}};}}),
    TableHeader.extend({addAttributes(){return {...this.parent?.(),...tableCellDesign};}}),
    TableCell.extend({addAttributes(){return {...this.parent?.(),...tableCellDesign};}}),
    Placeholder.configure({ placeholder: "ابدأ الكتابة هنا…" }),
    MathInline,
    MathBlock,
    CreativeBlock,
    BoxNumbering,
    GraphNode,
    Columns,
    Column,
    PageBreak,
    TrailingParagraph,
    DocumentSearch,
    EducationalStyleAttributes,
    EducationalLists,
    WordShortcuts,
    ParagraphFormatAttributes,
    // extend() ينشئ نسخة جديدة؛ فيملك كل محرر تخزينه الخاص (إعدادات الصفحة وعدد الصفحات) ولا تتسرب بين المستندات.
    Pagination.extend({})
  ];
}
