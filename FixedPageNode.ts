import { groupMemberState } from "./designGroups";
import { Node } from "@tiptap/core";
import type { DOMOutputSpec } from "@tiptap/pm/model";
import { page, readFreeLayout } from "./freeLayout";
import { fixedPageRoles, isFixedPageRole } from "./fixedPageRoles";
import "./fixedPage.css";

export const FixedPageNode = Node.create({
  name: "fixedPage",
  group: "block",
  atom: true,
  selectable: true,
  isolating: true,
  addAttributes() {
    return { id: { default: null }, design: { default: null }, role: { default: null }, title: { default: null }, chapterPublishing: { default: null } };
  },
  renderHTML({ node }) {
    const design = readFreeLayout(node.attrs.design);
    const frames: DOMOutputSpec[] = (design?.frames ?? []).filter(frame => !groupMemberState(design?.groups, frame.id)?.hidden).map(frame => {
      const style = `left:${100 * frame.x / page.width}%;top:${100 * frame.y / page.height}%;width:${100 * frame.width / page.width}%;height:${100 * frame.height / page.height}%${frame.rotation ? `;transform:rotate(${frame.rotation}deg)` : ""}`;
      const content: DOMOutputSpec | string = frame.kind === "math"
        ? ["span", { class: "math-node", dir: "ltr", "data-latex": frame.value },
           ["math-field", { "read-only": "", tabindex: "-1" }, frame.value]]
        : frame.kind === "text" ? frame.value : "";
      return ["div", { class: "fixed-frame", style, "data-frame-kind": frame.kind }, content];
    });
    const role = isFixedPageRole(node.attrs.role) ? node.attrs.role : "design";
    const title = node.attrs.title || (role === "chapter"
      ? design?.frames.find(frame => frame.kind === "text" && frame.value.trim())?.value.trim().split(/\r?\n/, 1)[0].slice(0, 120)
      : undefined) || fixedPageRoles[role];
    return ["section", { class: "fixed-page", dir: "rtl", "data-fixed-page": node.attrs.id, "data-fixed-role": role, "aria-label": title }, ...frames];
  }
});
