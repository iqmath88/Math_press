import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type { Editor } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { shiftColumnWidths } from "./layoutStudio";

export default function ColumnDivider({ editor, position, node, zoom, index }:{
  editor:Editor; position:number; node:ProseMirrorNode; zoom:number; index:number;
}) {
  const grip = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{pointer:number; start:number; width:number; scale:number; widths:number[]}>();
  const [offset,setOffset] = useState(0);
  const [location,setLocation] = useState<{left:number;top:number}>();
  useLayoutEffect(() => {
    const block = editor.view.nodeDOM(position);
    const source = grip.current?.parentElement;
    if (!(block instanceof HTMLElement) || !source || block.children.length !== node.childCount) { setLocation(undefined); return; }
    const measure = () => {
      const origin = source.getBoundingClientRect();
      const scale = origin.width / source.offsetWidth || 1;
      const right = block.children[index].getBoundingClientRect(), left = block.children[index+1].getBoundingClientRect();
      setLocation({left:((right.left+left.right)/2-origin.left)/scale,top:(right.top-origin.top)/scale});
    };
    const observer = new ResizeObserver(measure);
    observer.observe(block);
    observer.observe(source);
    measure();
    return () => observer.disconnect();
  }, [editor,position,node,zoom,index]);
  if (node.childCount < 2 || String(node.attrs.layout).startsWith("stack-")) return null;
  const weights = (block:HTMLElement) => {
    const sizes=[...block.children].map(child=>child.getBoundingClientRect().width);
    const total=sizes.reduce((sum,width)=>sum+width,0);
    const widths=sizes.map(width=>Math.round(10000*width/total));
    widths[widths.length-1]+=10000-widths.reduce((sum,width)=>sum+width,0);
    return Array.isArray(node.attrs.widths) ? node.attrs.widths as number[] : widths;
  };
  const commit = (widths:number[]) => {
    const state=editor.state;
    if (state.doc.nodeAt(position)!==node || JSON.stringify(node.attrs.widths)===JSON.stringify(widths)) return;
    editor.view.dispatch(closeHistory(state.tr.setNodeAttribute(position,"widths",widths)));
  };
  const finish = (event:PointerEvent<HTMLButtonElement>, accept:boolean) => {
    const drag=gesture.current;
    if(!drag || drag.pointer!==event.pointerId) return;
    gesture.current=undefined;
    setOffset(0);
    if(accept && Math.abs(event.clientX-drag.start)>3)
      commit(shiftColumnWidths(drag.widths,index,-10000*(event.clientX-drag.start)/drag.width));
  };
  return <button ref={grip} type="button" hidden={!location} className="column-divider-grip no-print"
    style={{left:(location?.left??0)+offset, top:location?.top}}
    aria-label={`فاصل الأعمدة ${index+1}`}
    onPointerDown={event=>{
      const block=editor.view.nodeDOM(position);
      if(event.button!==0 || gesture.current || !(block instanceof HTMLElement)) return;
      const width=block.getBoundingClientRect().width;
      const tracks=[...block.children].reduce((sum,child)=>sum+child.getBoundingClientRect().width,0);
      if(!width || !tracks) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      gesture.current={pointer:event.pointerId,start:event.clientX,width:tracks,scale:width/block.offsetWidth,widths:weights(block)};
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
      if(!(block instanceof HTMLElement) || block.children.length!==node.childCount)return;
      commit(shiftColumnWidths(weights(block),index,event.key==="ArrowLeft"?100:-100));
    }}>↔</button>;
}
