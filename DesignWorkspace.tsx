import { forwardRef, type HTMLAttributes, type ReactNode } from "react";

type WorkspaceProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  canvas: ReactNode;
  library?: ReactNode;
  inspector?: ReactNode;
};

export const DesignWorkspace = forwardRef<HTMLDivElement, WorkspaceProps>(
  function DesignWorkspace({ className = "", canvas, library, inspector, ...props }, ref) {
    return <div {...props} ref={ref} className={`design-workspace ${className}`} data-design-workspace="shared">
      {library && <aside className="design-rail design-library" aria-label="موارد التصميم">{library}</aside>}
      {canvas}
      {inspector && <aside className="design-rail design-properties" aria-label="خصائص التصميم">{inspector}</aside>}
    </div>;
  }
);

export function DesignStudioToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <header className={["design-studio-toolbar", className].filter(Boolean).join(" ")}>{children}</header>;
}

export function DesignWorkspaceSection({ title, children, initiallyOpen }: {
  title: string; children: ReactNode; initiallyOpen?: boolean;
}) {
  return <details className="design-workspace-section" open={initiallyOpen}>
    <summary>{title}</summary>
    <div>{children}</div>
  </details>;
}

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
