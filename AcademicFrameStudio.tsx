import { useState } from "react";
import AcademicBandView from "./AcademicBandView";
import { academicColors, academicFrameTemplates, academicMeasures, academicPalettes, defaultAcademicFrame, paletteColors, type AcademicBand, type AcademicFrame } from "./academicFrame";
import type { PageFurniture } from "./pageFurniture";

type Props = { furniture: PageFurniture; teacher: string; setTeacher: (value: string) => void; footer: string; update: (frame: AcademicFrame) => void };

function colorValue(input: string) {
  const value = input.trim();
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const rgb = /^(?:rgb\()?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)?$/i.exec(value);
  const bytes = rgb?.slice(1).map(Number);
  if (bytes?.every(byte => byte <= 255)) return "#" + bytes.map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export default function AcademicFrameStudio({ furniture, teacher, setTeacher, footer, update }: Props) {
  const frame = furniture.academic ?? defaultAcademicFrame();
  const [group, setGroup] = useState<"header" | "footer">("header");
  const [mode, setMode] = useState("color");
  const [view, setView] = useState("full");
  const band = frame[group];
  const name = group === "header" ? "الرأس" : "التذييل";
  const change = (patch: Partial<AcademicBand>) => update({ ...frame, [group]: { ...band, ...patch } });
  const chooseColors = (colors: AcademicBand["colors"]) => {
    if (frame.linked) update({ ...frame, header: { ...frame.header, colors }, footer: { ...frame.footer, colors } });
    else change({ colors });
  };
  const previewFurniture = { ...furniture, academic: { ...frame, scope: "all" as const } };
  return <section className="setting-block academic-studio" aria-label="إطارات الصفحات">
    <strong>إطارات الصفحات الأكاديمية</strong>
    <label>اسم الأستاذ<input maxLength={140} value={teacher} onChange={event => setTeacher(event.target.value)}/></label>
    <div className="grow-row">
      <button type="button" aria-pressed={group === "header"} onClick={() => setGroup("header")}>إعدادات الرأس</button>
      <button type="button" aria-pressed={group === "footer"} onClick={() => setGroup("footer")}>إعدادات التذييل</button>
      <button type="button" onClick={() => update(defaultAcademicFrame())}>استعادة الإطار الافتراضي</button>
    </div>
    <div className="academic-studio-grid">
      <div className="academic-studio-preview">
        <div className="grow-row">
          <label>نطاق المعاينة<select value={view} onChange={event => setView(event.target.value)}><option value="full">صفحة كاملة</option><option value="header">الرأس فقط</option><option value="footer">التذييل فقط</option></select></label>
          <label>مظهر المعاينة<select value={mode} onChange={event => setMode(event.target.value)}><option value="color">ملون</option><option value="gray">رمادي</option><option value="economy">اقتصادي</option></select></label>
        </div>
        <article className={`academic-preview-sheet ${mode === "economy" ? "economical-paper" : ""}`} data-gray={mode === "gray" || undefined} dir="rtl">
          {view !== "footer" && <AcademicBandView group="header" text={teacher || "اسم الأستاذ"} furniture={previewFurniture}/>}
          {view === "full" && <div className="academic-preview-body"><h3>الفصل الثالث · تطبيقات التفاضل</h3>
            <h4>المعدلات المرتبطة بالزمن</h4><p>نشتق العلاقة بين المسافة والارتفاع بالنسبة إلى الزمن.</p>
            <aside><strong>قاعدة الحل</strong><p dir="ltr">x² + y² = 100</p>
              <svg viewBox="0 0 120 60" role="img" aria-label="مثلث قائم" width="120" height="60">
                <path d="M100 6 V53 H14 Z M91 53 V44 H100" fill="none" stroke="currentColor" strokeWidth="2"/>
              </svg></aside></div>}
          {view !== "header" && <AcademicBandView group="footer" text={footer || "السادس العلمي"} furniture={previewFurniture} number page={1} total={4}/>}
        </article>
      </div>
      <div>
        <details open><summary>قالب {name}</summary>
          <div className="academic-template-grid">
            {academicFrameTemplates.map(([id, label]) => <button type="button" key={id} aria-pressed={band.template === id} onClick={() => change({ template: id, showBadge: true })}>
              <AcademicBandView group={group} text={group === "header" ? "الأستاذ" : ""} number furniture={{ ...previewFurniture, academic: { ...previewFurniture.academic, [group]: { ...band, template: id } } }}/>
              {label}
            </button>)}
          </div>
        </details>
        <details><summary>ألوان {name}</summary>
          <div className="grow-row">{academicPalettes.map((palette, index) => <button type="button" key={palette[0]} onClick={() => chooseColors(paletteColors(academicPalettes[index]))}>{palette[0]}</button>)}</div>
          <label><input type="checkbox" checked={frame.linked} onChange={event => {
            const linked = event.target.checked;
            update(linked ? { ...frame, linked, header: { ...frame.header, colors: band.colors }, footer: { ...frame.footer, colors: band.colors } } : { ...frame, linked });
          }}/> ربط ألوان الرأس والتذييل</label>
          {academicColors.map(([key, label]) => <div className="grow-row" key={`${group}:${key}`}>
            <label>لون {label}<input type="color" value={band.colors[key]} onChange={event => chooseColors({ ...band.colors, [key]: event.target.value })}/></label>
            <input aria-label={`HEX أو RGB · ${label}`} dir="ltr" key={band.colors[key]} defaultValue={band.colors[key]} onBlur={event => {
              const value = colorValue(event.target.value);
              if (value) chooseColors({ ...band.colors, [key]: value });
              else event.target.value = band.colors[key];
            }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}/>
            <button type="button" onClick={() => chooseColors({ ...band.colors, [key]: defaultAcademicFrame()[group].colors[key] })}>استعادة لون {label}</button>
          </div>)}
          <label>شفافية الخلفية <input type="range" min="0" max="1" step=".05" value={band.opacity} onChange={event => change({ opacity: event.target.valueAsNumber })}/></label>
        </details>
        <details><summary>أبعاد {name} وشكل الخط</summary>
          {academicMeasures.map(([key, label, min, max, step]) => <label key={key}>{label} (مم)
            <input type="range" min={min} max={max} step={step} value={band[key]} onChange={event => change({ [key]: event.target.valueAsNumber })}/><output>{band[key]}</output>
          </label>)}
          <label>طول الخط (%) <input type="range" min="10" max="100" value={band.lineLength} onChange={event => change({ lineLength: event.target.valueAsNumber })}/></label>
          <label>نمط الخط<select value={band.lineStyle} onChange={event => change({ lineStyle: event.target.value as AcademicBand["lineStyle"] })}>
            <option value="solid">متصل</option><option value="dashed">متقطع</option><option value="dotted">منقّط</option>
          </select></label>
          {([["mirrored","عكس المواضع"],["showLine","إظهار الخط"],["showDot","إظهار النقطة"],["showBadge","إظهار خلفية الشارة"]] as const)
            .map(([key, label]) => <label key={key}><input type="checkbox" checked={band[key]} onChange={event => change({ [key]: event.target.checked })}/>{label}</label>)}
        </details>
        <label>الصفحات المشمولة <select value={frame.scope} onChange={event => update({ ...frame, scope: event.target.value as AcademicFrame["scope"] })}>
          <option value="all">جميع صفحات المتن</option><option value="first">الأولى</option><option value="odd">الفردية</option><option value="even">الزوجية</option><option value="range">نطاق صفحات</option></select></label>
        {frame.scope === "range" && <div className="grow-row">
          {(["from","to"] as const).map(key => <label key={key}>{key === "from" ? "من صفحة" : "إلى صفحة"}<input type="number" min="1" max="9999" value={frame[key]} onChange={event => {
            const value = event.target.valueAsNumber;
            if (!Number.isInteger(value) || value < 1 || value > 9999) return;
            update(key === "from" ? { ...frame, from: value, to: Math.max(value, frame.to) } : { ...frame, to: value, from: Math.min(value, frame.from) });
          }}/></label>)}
        </div>}
      </div>
    </div>
  </section>;
}
