import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type { Editor } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { closestTwoColumnPreset } from "./layoutStudio";

export default function ColumnDivider({ editor, position, node, zoom }:{
  editor:Editor; position:number; node:ProseMirrorNode; zoom:number;
}) {
  const grip = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{pointer:number; start:number; width:number; scale:number; proportion:number}>();
  const [offset,setOffset] = useState(0);
  const [location,setLocation] = useState<{left:number;top:number}>();
  useLayoutEffect(() => {
    const block = editor.view.nodeDOM(position);
    const source = grip.current?.parentElement;
    if (!(block instanceof HTMLElement) || !source || block.children.length !== 2) { setLocation(undefined); return; }
    const measure = () => {
      const origin = source.getBoundingClientRect();
      const scale = origin.width / source.offsetWidth || 1;
      const [right,left] = [...block.children].map(child=>child.getBoundingClientRect());
      setLocation({left:((right.left+left.right)/2-origin.left)/scale,top:(right.top-origin.top)/scale});
    };
    const observer = new ResizeObserver(measure);
    observer.observe(block);
    observer.observe(source);
    measure();
    return () => observer.disconnect();
  }, [editor,position,node,zoom]);
  if (node.childCount !== 2 || String(node.attrs.layout).startsWith("stack-")) return null;
  const commit = (layout:string) => {
    const state=editor.state;
    if (state.doc.nodeAt(position)!==node || node.attrs.layout===layout) return;
    editor.view.dispatch(closeHistory(state.tr.setNodeAttribute(position,"layout",layout)));
  };
  const finish = (event:PointerEvent<HTMLButtonElement>, accept:boolean) => {
    const drag=gesture.current;
    if(!drag || drag.pointer!==event.pointerId) return;
    gesture.current=undefined;
    setOffset(0);
    if(accept && Math.abs(event.clientX-drag.start)>3)
      commit(closestTwoColumnPreset(drag.proportion-(event.clientX-drag.start)/drag.width));
  };
  return <button ref={grip} type="button" hidden={!location} className="column-divider-grip no-print"
    style={{left:(location?.left??0)+offset, top:location?.top}}
    aria-label="اسحب لتغيير نسبة العمودين"
    onPointerDown={event=>{
      const block=editor.view.nodeDOM(position);
      if(event.button!==0 || gesture.current || !(block instanceof HTMLElement)) return;
      const width=block.getBoundingClientRect().width;
      const right=block.firstElementChild?.getBoundingClientRect().width;
      const left=block.lastElementChild?.getBoundingClientRect().width;
      if(!width || !right || !left) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      gesture.current={pointer:event.pointerId,start:event.clientX,width,scale:width/block.offsetWidth,proportion:right/(right+left)};
    }}
    onPointerMove={event=>{
      const drag=gesture.current;
      if(drag?.pointer===event.pointerId) setOffset(Math.max(-drag.width*.2,Math.min(drag.width*.2,event.clientX-drag.start))/drag.scale);
    }}
    onPointerUp={event=>finish(event,true)} onPointerCancel={event=>finish(event,false)}
    onLostPointerCapture={event=>finish(event,false)}
    onKeyDown={event=>{
      if(event.key!=="ArrowLeft" && event.key!=="ArrowRight") return;
      event.preventDefault();
      const block=editor.view.nodeDOM(position);
      if(!(block instanceof HTMLElement) || block.children.length!==2)return;
      const right=block.children[0].getBoundingClientRect().width, left=block.children[1].getBoundingClientRect().width;
      commit(closestTwoColumnPreset(right/(left+right)+(event.key==="ArrowLeft"?.11:-.11)));
    }}>↔</button>;
}
