import VisualPageMargins, { type PageMargins } from "./VisualPageMargins";
import VisualFrameCanvas, { type FrameSelection } from "./VisualFrameCanvas";
import { furnitureFonts, type FurnitureTextFormat, type FurnitureZone } from "./pageFurnitureTypography";
import { fileToDataUrl } from "./imageUtil";
import { readAcademicColors, storeAcademicColor } from "./academicColorsHistory";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import AcademicBandView from "./AcademicBandView";
import { academicColors, academicFrameTemplates, academicMeasures, academicPalettes, defaultAcademicFrame, paletteColors, type AcademicBand, type AcademicFrame } from "./academicFrame";
import type { PageFurniture } from "./pageFurniture";

type Props = { dimensions: [number, number]; margins: PageMargins; applyMargins:(value:PageMargins)=>void; editText: (zone: Exclude<FurnitureZone,"pageNumber">, value: string) => void; textFormat: (zone: FurnitureZone, change: FurnitureTextFormat) => void; title: string; furniture: PageFurniture; teacher: string; setTeacher: (value: string) => void; footer: string; update: (frame: AcademicFrame) => void };

function colorValue(input: string) {
  const value = input.trim();
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const rgb = /^(?:rgb\()?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)?$/i.exec(value);
  const bytes = rgb?.slice(1).map(Number);
  if (bytes?.every(byte => byte <= 255)) return "#" + bytes.map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export default function AcademicFrameStudio({ furniture, title, teacher, setTeacher, footer, update: applyFrame, dimensions, margins, textFormat, editText, applyMargins }: Props) {
  const frame = furniture.academic ?? defaultAcademicFrame();
  const latestFrame = useRef(frame);
  useLayoutEffect(() => { latestFrame.current = frame; }, [frame]);
  const [group, setGroup] = useState<"header" | "footer">("header");
  const [logoError, setLogoError] = useState("");
  const [mode, setMode] = useState("color");
  const [selection, setSelection] = useState<FrameSelection>();
  const [zoom, setZoom] = useState<number>();
  const [snap, setSnap] = useState(true);
  const [lock, setLock] = useState(false);
  const [connect, setConnect] = useState(false);
  const [past, setPast] = useState<AcademicFrame[]>([]);
  const [future, setFuture] = useState<AcademicFrame[]>([]);
  const update = (next: AcademicFrame) => {
    const original = latestFrame.current;
    setPast(previous => [...previous.slice(-39), original]);
    setFuture([]);
    applyFrame(next);
  };
  const undo = () => {
    const previous = past.at(-1);
    if (!previous) return;
    setFuture(items => [frame,...items]);
    setPast(items => items.slice(0,-1));
    applyFrame(previous);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setPast(items => [...items.slice(-39),frame]);
    setFuture(items => items.slice(1));
    applyFrame(next);
  };
  const [editMargins, setEditMargins] = useState(false);
  const [view, setView] = useState("full");
  const [history, setHistory] = useState(readAcademicColors);
  const [colorSlot, setColorSlot] = useState<keyof AcademicBand["colors"]>("line");
  const band = frame[group];
  const name = group === "header" ? "الرأس" : "التذييل";
  const change = (patch: Partial<AcademicBand>) => update({ ...frame, [group]: { ...band, ...patch } });
  const chooseColors = (colors: AcademicBand["colors"]) => {
    if (frame.linked) update({ ...frame, header: { ...frame.header, colors }, footer: { ...frame.footer, colors } });
    else change({ colors });
  };
  const setColor = (key: keyof AcademicBand["colors"], value: string) => {
    chooseColors({ ...band.colors, [key]: value });
    setHistory(storeAcademicColor(value));
  };
  const previewFrame = useMemo(() => ({...frame, scope:"all" as const}), [frame]);
  const previewFurniture = { ...furniture, academic: previewFrame };
  const zone: FurnitureZone | undefined = selection?.key === "number" ? "pageNumber" :
    selection?.key === "lead" ? `${group}Lead` :
    selection?.key === "center" ? `${group}Center` : selection?.key === "end" ? `${group}End` : undefined;
  const format = zone ? furniture.typography?.[zone] : undefined;
  const patchFormat = (patch: FurnitureTextFormat) => { if (zone) textFormat(zone, {...format,...patch}); };
  const [pageWidth,pageHeight] = dimensions;
  const [top,right,bottom,left] = margins;
  return <section className="setting-block academic-studio" aria-label="إطارات الصفحات">
    <strong>المصمم البصري لإطارات الصفحات</strong>
    <div className="grow-row visual-frame-toolbar">
      <button type="button" disabled={!past.length} onClick={undo}>تراجع عن التصميم</button>
      <button type="button" disabled={!future.length} onClick={redo}>إعادة التصميم</button>
      <button type="button" aria-pressed={zoom === undefined && view === "full"} onClick={() => { setView("full"); setZoom(undefined); }}>ملاءمة الصفحة</button>
      <button type="button" aria-pressed={editMargins} onClick={() => {setView("full"); setEditMargins(value=>!value);}}>تحريك الهوامش</button>
      <label>تكبير المعاينة <input type="range" min=".35" max="1" step=".01" value={zoom ?? .52} onChange={event => setZoom(event.target.valueAsNumber)}/></label>
      <label><input type="checkbox" checked={snap} onChange={event => setSnap(event.target.checked)}/> محاذاة تلقائية</label>
      <label><input type="checkbox" checked={connect} onChange={event => setConnect(event.target.checked)}/> وصل الخط بالشارة</label>
      <label><input type="checkbox" checked={lock} onChange={event => setLock(event.target.checked)}/> قفل النسبة</label>
    </div>
    <label>اسم الأستاذ<input maxLength={140} value={teacher} onChange={event => setTeacher(event.target.value)}/></label>
    <div className="grow-row">
      <button type="button" aria-pressed={group === "header"} onClick={() => { setGroup("header"); setSelection(undefined); }}>إعدادات الرأس</button>
      <button type="button" aria-pressed={group === "footer"} onClick={() => { setGroup("footer"); setSelection(undefined); }}>إعدادات التذييل</button>
      <button type="button" onClick={() => update(defaultAcademicFrame())}>استعادة الإطار الافتراضي</button>
    </div>
    <div className="academic-studio-grid">
      <div className="academic-studio-preview">
        <div className="grow-row">
          <label>نطاق المعاينة<select value={view} onChange={event => setView(event.target.value)}><option value="full">صفحة كاملة</option><option value="header">الرأس فقط</option><option value="footer">التذييل فقط</option></select></label>
          <label>مظهر المعاينة<select value={mode} onChange={event => setMode(event.target.value)}><option value="color">ملون</option><option value="gray">رمادي</option><option value="economy">اقتصادي</option></select></label>
        </div>
        <VisualFrameCanvas frame={frame} commit={update} selection={selection} zoom={zoom} dimensions={[pageWidth, view === "full" ? pageHeight : view === "header" ? top : bottom]} snap={snap} lock={lock} connect={connect}
          select={value => { setGroup(value.group); setSelection(value); }} render={displayed => {
            const live = { ...furniture, academic: displayed === frame ? previewFrame : {...displayed,scope:"all" as const} };
            return <article style={{width:`${pageWidth}mm`,minHeight:view === "full" ? `${pageHeight}mm` : undefined,
              "--pt":`${top}mm`, "--pb":`${bottom}mm`,"--pl":`${left}mm`,"--pr":`${right}mm`} as React.CSSProperties} className={`academic-preview-sheet ${mode === "economy" ? "economical-paper" : ""}`} data-gray={mode === "gray" || undefined} dir="rtl">
          {view !== "footer" && <AcademicBandView group="header" text={teacher || "اسم الأستاذ"} furniture={live} title={title} total={4}/>}
          {view === "full" && <div className="academic-preview-body"><h3>الفصل الثالث · تطبيقات التفاضل</h3>
            <h4>المعدلات المرتبطة بالزمن</h4><p>نشتق العلاقة بين المسافة والارتفاع بالنسبة إلى الزمن.</p>
            <aside><strong>قاعدة الحل</strong><p dir="ltr">x² + y² = 100</p>
              <svg viewBox="0 0 120 60" role="img" aria-label="مثلث قائم" width="120" height="60">
                <path d="M100 6 V53 H14 Z M91 53 V44 H100" fill="none" stroke="currentColor" strokeWidth="2"/>
              </svg></aside></div>}
          {view !== "header" && <AcademicBandView group="footer" text={footer || "السادس العلمي"} furniture={live} title={title} number page={1} total={4}/>}
            {view === "full" && editMargins && <VisualPageMargins margins={margins} dimensions={dimensions} apply={applyMargins}/> }
            </article>;
          }}/>
      </div>
      <div>
        {selection && <div className="grow-row visual-frame-context" aria-label="خصائص العنصر المحدد">
          {zone && zone !== "pageNumber" && <label>نص العنصر المحدد<input maxLength={140}
            value={zone === "headerLead" ? teacher : zone === "footerLead" ? footer : furniture[zone] ?? ""}
            onChange={event => editText(zone,event.target.value)}/></label>}
          {zone && <>
            <label>خط التحديد<select value={format?.font ?? ""} onChange={event => patchFormat({font:(event.target.value || undefined) as FurnitureTextFormat["font"]})}>
              <option value="">خط القالب</option>{furnitureFonts.map(font => <option key={font} style={{fontFamily:font}}>{font}</option>)}
            </select></label>
            <button type="button" aria-label="تصغير خط التحديد" onClick={() => patchFormat({size:Math.max(6,(format?.size ?? 10)-1)})}>−</button>
            <label>حجم خط التحديد<input type="range" min="6" max="48" value={format?.size ?? 10} onChange={event => patchFormat({size:event.target.valueAsNumber})}/></label>
            <button type="button" aria-label="تكبير خط التحديد" onClick={() => patchFormat({size:Math.min(96,(format?.size ?? 10)+1)})}>+</button>
            <label><input type="checkbox" checked={format?.bold ?? false} onChange={event => patchFormat({bold:event.target.checked})}/>عريض</label>
            <label>لون النص<input type="color" value={format?.color ?? band.colors.ink} onChange={event => patchFormat({color:event.target.value})}/></label>
          </>}
          {selection.key === "dot" && <label>لون النقطة المحددة<input type="color" value={band.colors.dot} onChange={event => setColor("dot",event.target.value)}/></label>}
          {selection.key === "line" ? <>
            <label>لون الخط المحدد<input type="color" value={band.colors.line} onChange={event => setColor("line", event.target.value)}/></label>
            <label>سماكة الخط المحدد<input type="range" min=".15" max="1.5" step=".05" value={band.lineWidth}
              onChange={event => change({lineWidth:event.target.valueAsNumber})}/></label>
            <label><input type="checkbox" checked={band.showDot} onChange={event => change({showDot:event.target.checked})}/>إظهار النقطة</label>
          </> : (selection.key === "lead" && group === "header" || selection.key === "number") && <>
            <label>خلفية الشارة المحددة<input type="color" value={band.colors.surface} onChange={event => setColor("surface",event.target.value)}/></label>
            <label>عرض النهاية<input type="range" min="0" max="12" step=".5" value={band.capWidth} onChange={event => change({capWidth:event.target.valueAsNumber})}/></label>
            <label>استدارة الشارة المحددة<input type="range" min="0" max="10" step=".5" value={band.radius} onChange={event => change({radius:event.target.valueAsNumber})}/></label>
          </>}
          {band.placement && <button type="button" onClick={() => change({placement:undefined})}>استعادة مواضع القالب</button>}
        </div>}
        <details><summary>قالب {name}</summary>
          <div className="academic-template-grid">
            {academicFrameTemplates.map(([id, label]) => <button type="button" key={id} aria-pressed={band.template === id} onClick={() => change({ template: id, showBadge: true, placement: undefined })}>
              <AcademicBandView group={group} text={group === "header" ? "الأستاذ" : ""} number furniture={{ ...previewFurniture, academic: { ...previewFurniture.academic, [group]: { ...band, logo: undefined, qr: undefined, placement: undefined, template: id } } }}/>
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
            <label>لون {label}<input type="color" value={band.colors[key]} onChange={event => setColor(key, event.target.value)}/></label>
            <input aria-label={`HEX أو RGB · ${label}`} dir="ltr" key={band.colors[key]} defaultValue={band.colors[key]} onBlur={event => {
              const value = colorValue(event.target.value);
              if (value) setColor(key, value);
              else event.target.value = band.colors[key];
            }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}/>
            <button type="button" onClick={() => chooseColors({ ...band.colors, [key]: defaultAcademicFrame()[group].colors[key] })}>استعادة لون {label}</button>
          </div>)}
          <label>عنصر تطبيق اللون المحفوظ<select value={colorSlot} onChange={event => setColorSlot(event.target.value as typeof colorSlot)}>
            {academicColors.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <button type="button" onClick={() => setHistory(storeAcademicColor(band.colors[colorSlot], true))}>
            {history.favorites.includes(band.colors[colorSlot]) ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
          </button>
          {([["favorites","الألوان المفضلة"],["recent","الألوان الأخيرة"]] as const).map(([key,label]) =>
            <div className="grow-row" key={key} aria-label={label}>{label}
              {history[key].map(color => <button type="button" key={color} onClick={() => setColor(colorSlot, color)}>
                <span aria-hidden="true" style={{backgroundColor:color,display:"inline-block",width:"1em",height:"1em"}}/> {color}
              </button>)}
            </div>)}
          <label>شفافية الخلفية <input type="range" min="0" max="1" step=".05" value={band.opacity} onChange={event => change({ opacity: event.target.valueAsNumber })}/></label>
        </details>
        <details><summary>إعدادات دقيقة · أبعاد {name} وشكل الخط</summary>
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
        <div className="grow-row">
          <label>شعار {name}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              setLogoError("");
              if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error();
              const logo = await fileToDataUrl(file, 320);
              if (logo.length > 500_000) throw new Error();
              update({ ...latestFrame.current, [group]: { ...latestFrame.current[group], logo } });
            } catch { setLogoError("تعذرت قراءة الشعار. اختر صورة PNG أو JPEG أو WebP."); }
          }}/></label>
          {band.logo && <button type="button" onClick={() => change({ logo: undefined })}>إزالة الشعار</button>}
          {logoError && <p role="alert">{logoError}</p>}
        </div>
        <form key={group} className="grow-row" onSubmit={async event => {
          event.preventDefault();
          const text = String(new FormData(event.currentTarget).get("qr") ?? "").trim();
          if (!text || text.length > 240) return;
          try {
            setLogoError("");
            const { toDataURL } = await import("qrcode");
            const image = await toDataURL(text, { width: 320, margin: 4, errorCorrectionLevel: "M" });
            update({ ...latestFrame.current, [group]: { ...latestFrame.current[group], qr: { text, image } } });
          } catch { setLogoError("تعذر إنشاء رمز QR. جرّب نصاً أقصر."); }
        }}>
          <label>نص أو رابط رمز QR<input name="qr" maxLength={240} defaultValue={band.qr?.text ?? ""}/></label>
          <button type="submit">إنشاء رمز QR</button>
          {band.qr && <button type="button" onClick={() => change({ qr: undefined })}>إزالة رمز QR</button>}
        </form>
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
