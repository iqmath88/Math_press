import { useState } from "react";
import { furnitureFonts, furnitureZones, type FurnitureTextFormat, type FurnitureTypography, type FurnitureZone } from "./pageFurnitureTypography";

type Props = { value?: FurnitureTypography; onChange: (value: FurnitureTypography | undefined) => void };

export default function PageFurnitureTypographyControls({ value, onChange }: Props) {
  const [zone, setZone] = useState<FurnitureZone>("headerCenter");
  const current = value?.[zone];
  const change = (patch: FurnitureTextFormat) => onChange({ ...value, [zone]: { ...current, ...patch } });
  const clear = () => {
    const remaining = { ...value };
    delete remaining[zone];
    onChange(Object.keys(remaining).length ? remaining : undefined);
  };

  return <details className="furniture-typography">
    <summary>خطوط الرأس والتذييل والترقيم</summary>
    <label>العنصر الطباعي
      <select aria-label="العنصر الطباعي" value={zone} onChange={event => setZone(event.target.value as FurnitureZone)}>
        {furnitureZones.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <label>خط العنصر الطباعي
      <select value={current?.font ?? ""} onChange={event => change({ font: (event.target.value || undefined) as FurnitureTextFormat["font"] })}>
        <option value="">خط القالب</option>
        {furnitureFonts.map(font => <option key={font}>{font}</option>)}
      </select>
    </label>
    <label>حجم العنصر الطباعي (pt)
      <input key={`${zone}:${current?.size ?? ""}`} type="number" min="6" max="96" step=".1" defaultValue={current?.size ?? ""}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}
        onBlur={event => {
          const field = event.currentTarget;
          const size = field.valueAsNumber;
          if (!field.value) change({ size: undefined });
          else if (size >= 6 && size <= 96) change({ size });
          else field.value = String(current?.size ?? "");
        }}/>
    </label>
    <label>لون العنصر الطباعي
      <input type="color" value={current?.color ?? "#243d60"} onChange={event => change({ color: event.target.value })}/>
    </label>
    <label><input type="checkbox" checked={current?.bold ?? false} onChange={event => change({ bold: event.target.checked })}/> وزن عريض</label>
    <button type="button" onClick={clear} disabled={!current}>استعادة خط القالب</button>
  </details>;
}
