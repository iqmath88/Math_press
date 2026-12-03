import { furnitureTextStyle, type FurnitureTypography } from "./pageFurnitureTypography";
import { useState } from "react";
import { applyFurniture } from "./pageFurniture";
import { footerTemplates, headerTemplates, studioFurniturePreset, studioFurnitureTemplates, type FooterTemplate, type HeaderTemplate } from "./pageFurnitureTemplates";

type Props = {
  preset: string | undefined;
  header: [string, string | undefined, string | undefined];
  footer: [string, string | undefined, string | undefined];
  rule: boolean;
  typography?: FurnitureTypography;
  select: (value: ReturnType<typeof studioFurniturePreset>) => void;
};

export default function PageFurnitureGallery({ preset, header, footer, rule, typography, select }: Props) {
  const current = studioFurnitureTemplates(preset);
  const [open, setOpen] = useState({ header: false, footer: false });
  const renderGroup = (type: "header" | "footer") => {
    const options = type === "header" ? headerTemplates : footerTemplates;
    const selected = current?.[type];
    return <details onToggle={event => {
      const expanded = event.currentTarget.open;
      setOpen(previous => previous[type] === expanded ? previous : { ...previous, [type]: expanded });
    }}>
      <summary>{type === "header" ? "معرض تصاميم الرأس" : "معرض تصاميم التذييل"}</summary>
      <button type="button" onClick={() => select(type === "header"
        ? studioFurniturePreset(undefined, current?.footer)
        : studioFurniturePreset(current?.header))}>بلا قالب</button>
      {open[type] && <div className="furniture-gallery">
        {options.map(([id, label]) => {
          const value = type === "header" ? studioFurniturePreset(id as HeaderTemplate, current?.footer)
            : studioFurniturePreset(current?.header, id as FooterTemplate);
          const [lead, center, end] = type === "header" ? header : footer;
          return <button key={id} type="button" aria-pressed={id === selected} onClick={() => select(value)}>
            <span aria-hidden="true" className={`furniture-gallery-sample ${type === "header" ? "paper-header" : "pg-footer"}`}
              ref={sample => {
                if (!sample) return;
                sample.replaceChildren();
                applyFurniture(sample, lead || "الرياضيات", end || "السادس العلمي", rule, center || "الفصل الأول", value, typography);
                if (type === "footer") {
                  const number = sample.ownerDocument.createElement("span");
                  number.className = "pg-footer-num";
                  number.textContent = "1";
                  Object.assign(number.style, furnitureTextStyle(typography?.pageNumber));
                  sample.append(number);
                }
              }}/>
            <span>{label}</span>
          </button>;
        })}
      </div>}
    </details>;
  };
  return <>{renderGroup("header")}{renderGroup("footer")}</>;
}
