import { forwardRef, type HTMLAttributes } from "react";

export const DesignWorkspace = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function DesignWorkspace({ className = "", ...props }, ref) {
    return <div {...props} ref={ref} className={`design-workspace ${className}`} data-design-workspace="shared"/>;
  }
);
