import { isBoxPaginationMode, isContinuationMode } from "./boxPagination";
import { boxGeometry, boxGeometryFields, readBoxGeometry, readBoxWidth } from "./boxStudio";
import { Node, mergeAttributes } from "@tiptap/core";
import { blockMark, blockLabel, blockFonts, blockFrames } from "./creativeDesign";

export const CreativeBlock = Node.create({
  name: "educationBlock",
  group: "block",
  content: "(block|columns)+",
  defining: true,
  isolating: true,
  addAttributes() {
    return {
      exampleRole:{default:null,parseHTML:el=>el.dataset.exampleRole??null,renderHTML:attrs=>["root","question","given","required","solution","step","result","note"].includes(attrs.exampleRole)?{"data-example-role":attrs.exampleRole}:{}},
      examplePalette:{default:null,parseHTML:el=>el.dataset.examplePalette??null,renderHTML:attrs=>["royal","emerald","burgundy","ivory","math","economy"].includes(attrs.examplePalette)?{"data-example-palette":attrs.examplePalette}:{}},
      headingColor: {default:null,parseHTML:el=>el.dataset.boxHeadingColor??null,renderHTML:attrs=>typeof attrs.headingColor==="string"&&/^#[0-9a-f]{6}$/i.test(attrs.headingColor)?{"data-box-heading-color":attrs.headingColor,style:`--box-heading:${attrs.headingColor}`}:{ }},
      headingFinish: {default:null,parseHTML:el=>el.dataset.boxHeadingFinish==="gradient"?"gradient":null,renderHTML:attrs=>attrs.headingFinish==="gradient"?{"data-box-heading-finish":"gradient"}:{}},
      sourceTag: {default:null,parseHTML:el=>el.dataset.boxSourceTag??null,renderHTML:attrs=>typeof attrs.sourceTag==="string"&&attrs.sourceTag.trim()?{"data-box-source-tag":attrs.sourceTag.trim().slice(0,80)}:{}},
      appearance: {default:null,parseHTML:el=>el.dataset.boxAppearance==="premium"?"premium":null,renderHTML:attrs=>attrs.appearance==="premium"?{"data-box-appearance":"premium"}:{}},
      kind: {default:"definition",parseHTML:el=>el.dataset.educationBlock,renderHTML:attrs=>({"data-education-block":attrs.kind})},
      title: {default:"",parseHTML:el=>el.dataset.blockTitle ?? "",renderHTML:attrs=>({"data-block-title":attrs.title})},
      hideTitle: {default:false,parseHTML:el=>el.dataset.hideTitle==="true",renderHTML:attrs=>({"data-hide-title":attrs.hideTitle ? "true" : null})},
      background: {default:null,parseHTML:el=>el.dataset.blockBackground ?? null,renderHTML:attrs=>
        typeof attrs.background==="string" && /^#[\da-f]{6}$/i.test(attrs.background)
          ? {"data-block-background":attrs.background,style:`--block-background:${attrs.background}`} : {}},
      ...Object.fromEntries(boxGeometryFields.map(field => {
        const { property, unit } = boxGeometry[field];
        return [field, {
          default: null,
          parseHTML: (element: HTMLElement) => {
            const raw = element.getAttribute(`data-box-${field.toLowerCase()}`);
            return raw === null ? null : readBoxGeometry(field, Number(raw));
          },
          renderHTML: (attrs: Record<string, unknown>) => {
            const value = readBoxGeometry(field, attrs[field]);
            return value === null ? {} : { [`data-box-${field.toLowerCase()}`]: value, style: `${property}:${value}${unit}` };
          }
        }];
      })),
      boxPagination: { default: null, parseHTML: el => isBoxPaginationMode(el.dataset.boxPagination) ? el.dataset.boxPagination : null,
        renderHTML: attrs => isBoxPaginationMode(attrs.boxPagination) ? { "data-box-pagination": attrs.boxPagination } : {} },
      boxContinuation: { default: null, parseHTML: el => isContinuationMode(el.dataset.boxContinuation) ? el.dataset.boxContinuation : null,
        renderHTML: attrs => isContinuationMode(attrs.boxContinuation) ? { "data-box-continuation": attrs.boxContinuation } : {} },
      widthPct: {default:null,parseHTML:el=>readBoxWidth(Number(el.dataset.boxWidth)),renderHTML:attrs=>
        readBoxWidth(attrs.widthPct) === null ? {} : {"data-box-width":attrs.widthPct,style:`--box-width:${attrs.widthPct}%`}},
      padding: {default:null,parseHTML:el=>el.dataset.blockPadding ? Number(el.dataset.blockPadding) : null,renderHTML:attrs=>
        Number.isInteger(attrs.padding) && attrs.padding >= 0 && attrs.padding <= 48
          ? {"data-block-padding":attrs.padding,style:`--block-padding:${attrs.padding}px`} : {}},
      radius: {default:null,parseHTML:el=>el.dataset.blockRadius ? Number(el.dataset.blockRadius) : null,renderHTML:attrs=>
        Number.isInteger(attrs.radius) && attrs.radius >= 0 && attrs.radius <= 30
          ? {"data-block-radius":attrs.radius,style:`--block-radius:${attrs.radius}px`} : {}},
      frame: {default:null,parseHTML:el=>el.dataset.blockFrame ?? null,renderHTML:attrs=>
        blockFrames.some(frame=>frame===attrs.frame) ? {"data-block-frame":attrs.frame} : {}},
      font: {default:null,parseHTML:el=>el.dataset.blockFont ?? null,renderHTML:attrs=>
        blockFonts.some(font=>font===attrs.font) ? {"data-block-font":attrs.font,style:`--block-font:"${attrs.font}"`} : {}},
      size: {default:null,parseHTML:el=>el.dataset.blockSize ? Number(el.dataset.blockSize) : null,renderHTML:attrs=>
        Number.isInteger(attrs.size) && attrs.size>=10 && attrs.size<=30
          ? {"data-block-size":attrs.size,style:`--block-size:${attrs.size}px`} : {}},
      numberingMode:{default:null,parseHTML:el=>["auto","manual","none"].includes(el.dataset.boxNumbering??"")?el.dataset.boxNumbering:null,renderHTML:attrs=>["auto","manual","none"].includes(attrs.numberingMode)?{"data-box-numbering":attrs.numberingMode}:{}},
      exampleNumber: {default:null,parseHTML:el=>el.dataset.exampleNumber ?? null,renderHTML:attrs=>
        typeof attrs.exampleNumber==="string" && /^[0-9٠-٩]{1,8}$/.test(attrs.exampleNumber)
          ? {"data-example-number":attrs.exampleNumber} : {}},
      surface: {default:null,parseHTML:el=>el.dataset.blockSurface ? Number(el.dataset.blockSurface) : null,renderHTML:attrs=>
        Number.isInteger(attrs.surface) && attrs.surface>=20 && attrs.surface<=100
          ? {"data-block-surface":attrs.surface,style:`--block-surface:${attrs.surface}%`} : {}},
      shadow: {default:null,parseHTML:el=>el.dataset.blockShadow ?? null,renderHTML:attrs=>
        attrs.shadow==="none" || attrs.shadow==="soft" ? {"data-block-shadow":attrs.shadow} : {}},
      accent: {default:null,parseHTML:el=>el.dataset.blockAccent ?? null,renderHTML:attrs=>
        typeof attrs.accent==="string" && /^#[\da-f]{6}$/i.test(attrs.accent)
          ? {"data-block-accent":attrs.accent,style:`--block-accent:${attrs.accent}`} : {}}
    };
  },
  parseHTML() { return [{tag:"section[data-education-block]",contentElement:".creative-block-content"}]; },
  renderHTML({node,HTMLAttributes}) {
    const number=node.attrs.numberingMode==="none"?null:HTMLAttributes["data-example-number"];
    const title=node.attrs.title || blockLabel(node.attrs.kind);
    return ["section",mergeAttributes(HTMLAttributes,{class:"creative-block"}),[
      "div",{class:"creative-block-label",contenteditable:"false"},
      ["span", {class:"academic-block-mark", "aria-hidden":"true"}, blockMark(node.attrs.kind)],
      ["span", {class:"box-title-text"}, node.attrs.appearance==="premium"?title:number ? `${title} ${number}` : title],
      ...(node.attrs.appearance==="premium"&&number?[["span",{class:"box-number-tag"},String(number)]]:[]),
      ...(node.attrs.appearance==="premium"&&HTMLAttributes["data-box-source-tag"]?[["span",{class:"box-source-tag"},String(HTMLAttributes["data-box-source-tag"])]]:[])
    ],["div",{class:"creative-block-content"},0]];
  }
});
