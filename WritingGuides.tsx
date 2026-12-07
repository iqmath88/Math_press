import { useLayoutEffect, useRef, type RefObject } from "react";
import type { Editor } from "@tiptap/core";

export default function WritingGuides({ editor, paper, zoom }: {
  editor: Editor; paper: RefObject<HTMLElement>; zoom: number;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const page = paper.current;
    const host = overlay.current;
    if (!page || !host) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = page.querySelector(".editor-source");
      const header = root?.querySelector(":scope > .paper-header");
      if (!root || !header) return;
      const origin = host.getBoundingClientRect().top;
      const guides: HTMLElement[] = [];
      let top = header.getBoundingClientRect().bottom;
      for (const marker of editor.view.dom.querySelectorAll(":scope > .pg-break")) {
        const footer = marker.querySelector(":scope > .pg-footer");
        if (footer) {
          const bottom = footer.getBoundingClientRect().top;
          if (bottom > top) {
            const guide = document.createElement("span");
            guide.style.insetBlockStart = `${(top - origin) / zoom}px`;
            guide.style.blockSize = `${(bottom - top) / zoom}px`;
            guides.push(guide);
          }
        }
        const next = marker.querySelector(":scope > .pg-header");
        if (next) top = next.getBoundingClientRect().bottom;
      }
      host.replaceChildren(...guides);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const resize = new ResizeObserver(schedule);
    resize.observe(page);
    editor.on("transaction", schedule);
    schedule();
    return () => {
      resize.disconnect();
      editor.off("transaction", schedule);
      cancelAnimationFrame(frame);
    };
  }, [editor, paper, zoom]);
  return <div className="writing-guides no-print" aria-hidden="true" ref={overlay}/>;
}
