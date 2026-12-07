import { positionFrameElements } from "./frameGeometry";
import { resolveFurnitureFields, type FurnitureFieldContext } from "./furnitureFields";
import { academicFrameOnPage, decorateAcademicBand, readAcademicFrame, type AcademicFrame } from "./academicFrame";
import { pageNumberLabel, readPageNumbering, type PageNumbering } from "./pageFurnitureNumbering";
import { furnitureTextStyle, readFurnitureTypography, type FurnitureTypography } from "./pageFurnitureTypography";
import { studioFurnitureTemplates, type StudioFurniturePreset } from "./pageFurnitureTemplates";

export const furniturePresets = [
  ["academic","أكاديمي أزرق",true],
  ["minimal","عصري بسيط",false],
  ["gold","عاجي وذهبي",true],
  ["mathematical","رياضي كلاسيكي",true],
  ["exam","امتحاني",true],
  ["school","مدرسي رسمي",true],
  ["book","كتاب تعليمي",true],
  ["ink","أبيض وأسود",false]
] as const;
type FurniturePreset = typeof furniturePresets[number][0] | StudioFurniturePreset | "academic-frame" | "academic-frame-visual";

export type PageFurniture = {
  headerEnd:string;
  preset?: FurniturePreset;
  headerCenter?:string;
  footerCenter?:string;
  footerEnd:string;
  numberStart:number;
  arabicDigits:boolean;
  rule:boolean;
  typography?: FurnitureTypography;
  numbering?: PageNumbering;
  academic?: AcademicFrame;
};

export const defaultFurniture:PageFurniture = {headerEnd:"",footerEnd:"",numberStart:1,arabicDigits:false,rule:false};

export function readPageFurniture(input:unknown):PageFurniture | undefined {
  if (!input || typeof input!=="object") return;
  const data=input as Record<string,unknown>;
  const {headerEnd,footerEnd,numberStart,arabicDigits,rule}=data;
  if(typeof headerEnd!=="string" || headerEnd.length>140 || typeof footerEnd!=="string" || footerEnd.length>140 ||
    typeof numberStart!=="number" || !Number.isInteger(numberStart) || numberStart<1 || numberStart>9999 ||
    typeof arabicDigits!=="boolean" || typeof rule!=="boolean") return;
  const {headerCenter,footerCenter,preset}=data;
  const theme=furniturePresets.find(item=>item[0]===preset);
  const studio = studioFurnitureTemplates(preset);
  const academic = readAcademicFrame(data.academic);
  const academicPreset = academic && (academic.header.placement || academic.footer.placement ? "academic-frame-visual" : "academic-frame");
  if ((data.academic !== undefined && !academic) || (academic ? preset !== academicPreset
    : preset === "academic-frame" || preset === "academic-frame-visual")) return;
  if(preset!==undefined && !theme && !studio && !academic) return;
  const typography = readFurnitureTypography(data.typography);
  if (data.typography !== undefined && (!typography || (!studio && !academic))) return;
  const numbering = readPageNumbering(data.numbering);
  if (data.numbering !== undefined && (!numbering || (!studio && !academic))) return;
  if ((headerCenter!==undefined && (typeof headerCenter!=="string" || headerCenter.length>140)) ||
      (footerCenter!==undefined && (typeof footerCenter!=="string" || footerCenter.length>140))) return;
  return {headerEnd,footerEnd,numberStart,arabicDigits,rule,
    ...(academic && academicPreset && { academic, preset: academicPreset }),
    ...(typography && { typography }),
    ...(numbering && { numbering }),
    ...(theme ? {preset:theme[0]} : studio ? {preset:preset as StudioFurniturePreset} : {}),
    ...(typeof headerCenter==="string" ? {headerCenter} : {}),
    ...(typeof footerCenter==="string" ? {footerCenter} : {})};
}

export function pageNumber(page:number,total:number,furniture?:PageFurniture) {
  if (page === 1 && furniture?.numbering?.hideFirst) return "";
  const offset = (furniture?.numberStart ?? 1) - 1;
  const template = studioFurnitureTemplates(furniture?.preset)?.footer;
  const compact = template && ["circle-number", "square-number", "capsule-number", "gold-number", "band-number"].includes(template);
  const settings = furniture?.numbering;
  if (settings?.format) return pageNumberLabel(page + offset, total + offset, settings);
  const label = pageNumberLabel(page + offset, total + offset, { format: compact || furniture?.academic ? "decimal" : "page-total" });
  return furniture?.arabicDigits ? label.replace(/[0-9]/g,value=>"٠١٢٣٤٥٦٧٨٩"[Number(value)]) : label;
}

export function applyFurniture(container: HTMLElement, text:string, end?:string, rule=false, center?:string, preset?:FurniturePreset, typography?: FurnitureTypography, academic?: AcademicFrame, page = 1, context?: FurnitureFieldContext) {
  const group = container.matches("footer, .pg-footer") ? "footer" : "header";
  const document = container.ownerDocument;
  const write = (span: HTMLSpanElement, value: string) => {
    if ((academic || context) && /\{\{(?:title|chapter|lesson|chapterNumber|page|total)\}\}/.test(value)) {
      span.dataset.furnitureField = value;
      span.textContent = resolveFurnitureFields(value, context ?? { page });
    } else span.textContent = value;
  };
  const lead=document.createElement("span");
  lead.className = "furniture-lead";
  write(lead,text);
  Object.assign(lead.style, furnitureTextStyle(typography?.[`${group}Lead`]));
  container.append(lead);
  if(center) {
    const middle=document.createElement("span");
    middle.className="furniture-center";
    write(middle,center);
    Object.assign(middle.style, furnitureTextStyle(typography?.[`${group}Center`]));
    container.append(middle);
  }
  if(end){
    const trail=document.createElement("span");
    trail.className = "furniture-trail";
    write(trail,end);
    Object.assign(trail.style, furnitureTextStyle(typography?.[`${group}End`]));
    container.append(trail);
  }
  if (academic && academicFrameOnPage(academic, page)) {
    const band = academic[group];
    decorateAcademicBand(container, band, group);
    const artwork = [[band.logo, "شعار المؤسسة", "academic-band-logo"], [band.qr?.image, "رمز QR", "academic-band-qr"]];
    for (const [src, alt, className] of artwork) {
      if (!src) continue;
      const image = document.createElement("img");
      image.src = src;
      image.alt = alt!;
      image.className = className!;
      container.append(image);
    }
    positionFrameElements(container, band.placement);
  }
  else if(rule && !academic) container.dataset.furnitureRule="true";
  const studio = studioFurnitureTemplates(preset);
  if (studio) {
    const template = studio[group];
    if (template) container.dataset.furnitureTemplate = template;
  } else if(preset && !academic) container.dataset.furniturePreset=preset;
}
