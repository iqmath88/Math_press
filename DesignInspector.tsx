import type { ReactNode } from "react";

export type DesignGeometryField = {
  id: string; label: string; value: number; min: number; max: number;
  onChange: (value: number) => void;
};

export default function DesignInspector({ children, fields, trailing, layerTools, label = "تحرير العناصر والطبقات" }: {
  children?: ReactNode; layerTools?: ReactNode; fields: DesignGeometryField[]; trailing?: ReactNode; label?: string;
}) {
  return <fieldset className="cover-layer-controls design-inspector" data-design-inspector="shared">
    <legend>{label}</legend>
    {layerTools}
    {children}
    {fields.length > 0 && <details>
      <summary>القياسات الدقيقة</summary>
      {fields.map(field => <label key={field.id}>{field.label} · {Math.round(field.value)}
        <input type="range" aria-label={field.label} min={field.min} max={field.max} value={field.value}
          onChange={event => field.onChange(event.target.valueAsNumber)}/>
      </label>)}
    </details>}
    {trailing}
  </fieldset>;
}

export function DesignTextField({ label, value, onChange, multiline = false, maxLength }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; maxLength?: number;
}) {
  return <label>{label}
    {multiline
      ? <textarea maxLength={maxLength} value={value} onChange={event => onChange(event.target.value)}/>
      : <input maxLength={maxLength} value={value} onChange={event => onChange(event.target.value)}/>}
  </label>;
}

export function DesignLayerSection({ children, onReorder, canReorder }: {
  children: ReactNode;
  onReorder: (direction: -1 | 1) => void;
  canReorder: (direction: -1 | 1) => boolean;
}) {
  return <details open className="design-layer-section">
    <summary>الطبقات</summary>
    {children}
    <div className="cover-layer-actions">
      <button type="button" disabled={!canReorder(1)} onClick={() => onReorder(1)}>تقديم الطبقة</button>
      <button type="button" disabled={!canReorder(-1)} onClick={() => onReorder(-1)}>تأخير الطبقة</button>
    </div>
  </details>;
}
