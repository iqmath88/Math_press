import { positionFrameElements } from "./frameGeometry";
import { useLayoutEffect, useRef } from "react";
import { applyFurniture, pageNumber, type PageFurniture } from "./pageFurniture";
import { furnitureTextStyle } from "./pageFurnitureTypography";

type Props = { group: "header" | "footer"; furniture: PageFurniture; text: string; number?: boolean; title?: string; page?: number; total?: number };

export default function AcademicBandView({ group, furniture, text, number, title, page = 1, total = 1 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const { typography, preset, academic, rule } = furniture;
  const end = furniture[`${group}End`], center = furniture[`${group}Center`];
  const labelText = group === "footer" && number ? pageNumber(page, total, furniture) : "";
  useLayoutEffect(() => {
    const container = ref.current;
    if (!container) return;
    container.replaceChildren();
    for (const key of Object.keys(container.dataset)) delete container.dataset[key];
    container.removeAttribute("style");
    applyFurniture(container, text, end, rule, center, preset, typography, academic, page, { title, page, total });
    if (group === "footer" && number) {
      const label = container.ownerDocument.createElement("span");
      label.className = "pg-footer-num";
      label.textContent = labelText;
      Object.assign(label.style, furnitureTextStyle(typography?.pageNumber));
      container.append(label);
    positionFrameElements(container, academic?.footer?.placement);
    }
  }, [group, text, number, title, page, total, typography, preset, academic, rule, end, center, labelText]);
  return <div ref={ref} className={group === "header" ? "paper-header" : "pg-footer"} aria-hidden="true"/>;
}
