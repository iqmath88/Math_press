import { forwardRef, type HTMLAttributes } from "react";

export const DesignCanvas = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function DesignCanvas({ className = "", ...props }, ref) {
    return <div {...props} ref={ref} className={`design-canvas ${className}`} data-design-surface="shared"/>;
  }
);
