// html2canvas places native list markers at the physical left edge, even for RTL.
// Give it ordinary text to paint while preserving the list gutter and text flow.
const arabicLetters = "أ ب ج د هـ و ز ح ط ي ك ل م ن س ع ف ص ق ر ش ت ث خ ذ ض ظ غ".split(" ");
const latinLetters = [..."abcdefghijklmnopqrstuvwxyz"];

function alphabetic(value: number, alphabet: string[]) {
  if (value < 1) return String(value);
  let label = "";
  while (value > 0) {
    value--;
    label = alphabet[value % alphabet.length] + label;
    value = Math.floor(value / alphabet.length);
  }
  return label;
}

export function printListLabel(style: string, value: number) {
  switch (style) {
    case "none": return "";
    case "disc": return "•";
    case "circle": return "◦";
    case "square": return "▪";
    case "mathpress-arabic-letters": return alphabetic(value, arabicLetters) + ".";
    case "lower-alpha":
    case "lower-latin": return alphabetic(value, latinLetters) + ".";
    case "upper-alpha":
    case "upper-latin": return alphabetic(value, latinLetters).toUpperCase() + ".";
    case "arabic-indic": return String(value).replace(/[0-9]/g, digit => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]) + ".";
    case "decimal-leading-zero": return (value < 0 ? "-" : "") + String(Math.abs(value)).padStart(2, "0") + ".";
    default: return value + ".";
  }
}

export function materializePrintListMarkers(root: HTMLElement) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  if (!view) return;
  const markers: { item: HTMLElement; marker: HTMLElement | null }[] = [];
  for (const list of root.querySelectorAll<HTMLOListElement | HTMLUListElement>("ol, ul")) {
    const items = [...list.children].filter((item): item is HTMLLIElement => item.tagName === "LI");
    const ordered = list.tagName === "OL" ? list as HTMLOListElement : null;
    const step = ordered?.reversed ? -1 : 1;
    let number = ordered?.reversed && !ordered.hasAttribute("start") ? items.length : ordered?.start ?? 1;
    for (const item of items) {
      if (ordered && /^-?\d+$/.test(item.getAttribute("value")?.trim() ?? "")) number = item.value;
      const style = view.getComputedStyle(item);
      const label = item.classList.contains("educational-continuation") ? "" : printListLabel(style.listStyleType, number);
      number += step;
      const marker = label ? document.createElement("span") : null;
      if (marker) {
        marker.className = "print-list-marker";
        marker.textContent = label;
        marker.dir = style.direction === "rtl" ? "rtl" : "ltr";
        marker.setAttribute("aria-hidden", "true");
        marker.style.cssText = "position:absolute;top:0;white-space:nowrap;letter-spacing:normal;unicode-bidi:isolate";
        marker.style[style.direction === "rtl" ? "left" : "right"] = "calc(100% + 0.35em)";
      }
      markers.push({ item, marker });
    }
  }
  for (const { item, marker } of markers) {
    item.style.listStyleType = "none";
    if (!marker) continue;
    item.style.position = "relative";
    item.prepend(marker);
  }
}
