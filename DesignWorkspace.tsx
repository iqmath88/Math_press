import { forwardRef, type HTMLAttributes } from "react";

export const DesignWorkspace = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function DesignWorkspace({ className = "", ...props }, ref) {
    return <div {...props} ref={ref} className={`design-workspace ${className}`} data-design-workspace="shared"/>;
  }
);

export function DesignViewTools({ undo, redo, zoom, onZoom, focused, onFocus }: {
  undo?: () => void;
  redo?: () => void;
  zoom: number | null;
  onZoom: (zoom: number | null) => void;
  focused: boolean;
  onFocus: () => void;
}) {
  return <div className="design-view-tools no-print" role="group" aria-label="عرض التصميم">
    <button type="button" disabled={!undo} onClick={undo}>تراجع</button>
    <button type="button" disabled={!redo} onClick={redo}>إعادة</button>
    <label>التكبير <input type="range" min={30} max={100} value={zoom ?? 100}
      onChange={event => onZoom(event.target.valueAsNumber)}/></label>
    <button type="button" aria-pressed={zoom === null} onClick={() => onZoom(null)}>ملاءمة الصفحة</button>
    <button type="button" aria-pressed={focused} onClick={onFocus}>{focused ? "إظهار اللوحات" : "تركيز التصميم"}</button>
  </div>;
}
