import { useRef, useState, type PointerEvent } from "react";
const edges = ["top","right","bottom","left"] as const;
export type PageMargins = [number,number,number,number];
const labels = ["علوي","أيمن","سفلي","أيسر"];
const clamp = (mm:number) => Math.min(40,Math.max(5,Math.round(mm*2)/2));

export default function VisualPageMargins({ margins, dimensions, apply }: {
  margins:PageMargins; dimensions:[number,number]; apply:(value:PageMargins)=>void;
}) {
  const ruler = useRef<HTMLDivElement>(null);
  const gesture = useRef<{id:number; index:number; bounds:DOMRect; values:PageMargins; latest:PageMargins}>();
  const [draft,setDraft] = useState<PageMargins>();
  const visible = draft ?? margins;
  function begin(event:PointerEvent<HTMLButtonElement>, index:number) {
    if (event.button !== 0 || gesture.current || !ruler.current) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current={id:event.pointerId,index,bounds:ruler.current.getBoundingClientRect(),values:margins,latest:margins};
  }
  function move(event:PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    const { bounds,index,values } = active;
    const x=(event.clientX-bounds.left)/bounds.width*dimensions[0];
    const y=(event.clientY-bounds.top)/bounds.height*dimensions[1];
    const next:PageMargins=[...values];
    next[index]=clamp([y,dimensions[0]-x,dimensions[1]-y,x][index]);
    active.latest=next;
    setDraft(next);
  }
  function finish(event:PointerEvent<HTMLButtonElement>, commit:boolean) {
    const active=gesture.current;
    if (!active || active.id !== event.pointerId) return;
    gesture.current=undefined;
    setDraft(undefined);
    if(commit && active.latest !== active.values) apply(active.latest);
  }
  const [top,right,bottom,left]=visible;
  return <div ref={ruler} className="page-margin-overlay" aria-label="حدود الكتابة">
    <div className="page-margin-boundary" style={{top:`${top}mm`,right:`${right}mm`,bottom:`${bottom}mm`,left:`${left}mm`}}/>
    {edges.map((edge,index)=><button type="button" key={edge} className={`page-margin-grip margin-${edge}`}
      style={{[edge]:`${visible[index]}mm`}} aria-label={`الهامش ${labels[index]}`} title={`${visible[index]} مم`}
      onPointerDown={event=>begin(event,index)} onPointerMove={move}
      onPointerUp={event=>finish(event,true)} onPointerCancel={event=>finish(event,false)}
      onLostPointerCapture={event=>finish(event,false)}
      onKeyDown={event=>{
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const values:PageMargins=[...margins];
        values[index]=clamp(values[index]+(event.key==="ArrowUp" || event.key==="ArrowRight"?1:-1));
        apply(values);
      }}><span>{visible[index]} مم</span></button>)}
  </div>;
}
