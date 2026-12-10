import type { Attributes } from "@tiptap/core";
import { mediaDimension, mediaResizeHandle, mediaSizeAttributes } from "./mediaResize";
import {applyMediaPlacement,mediaPlacementAttribute} from "./floatingStudio";
import Image from "@tiptap/extension-image";
import { closeHistory } from "@tiptap/pm/history";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import { assetReference, readImageAsset, storeImage } from "./imageAssets";

export const studioPrintSources = new WeakMap<HTMLImageElement, string>();
export const pendingStudioImages = new WeakMap<HTMLImageElement, Promise<void>>();

export const StudioImage = Image.extend({
  addAttributes() {
    const attrs: Attributes = {...this.parent?.(), ...mediaSizeAttributes,mediaPlacement:mediaPlacementAttribute};
    for (const name of ["width","widthMm","rotation","opacity","border","align","crop","cropTop","cropRight","cropBottom","cropLeft","caption","wrapMode","offsetXmm","offsetYmm","layerMode","layerOrder"]) {
      attrs[name] = {default:null,parseHTML:(el:HTMLElement)=>{
        const raw = el.getAttribute("data-image-"+name);
        try { return raw === null ? (name==="width" ? el.style.width || null : null) : JSON.parse(raw); }
        catch { return null; }
      },renderHTML:(value:Record<string,unknown>)=>value[name]==null ? {} : {["data-image-"+name]:JSON.stringify(value[name])}};
    }
    return attrs;
  },
  addProseMirrorPlugins() {
    const editor = this.editor;
    const insert = (data: DataTransfer | null, pos: number) => {
      const file = data && ([...data.files].find(value => value.type.startsWith("image/")) ??
        [...data.items].find(item => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile());
      if (!file) return false;
      const original = editor.state.doc;
      void storeImage(file).then(src=>{
        if (!editor.isDestroyed && editor.state.doc===original)
          editor.chain().focus().insertContentAt(pos,{type:"image",attrs:{src,alt:file.name}}).run();
        else if (!editor.isDestroyed)
          editor.view.dom.dispatchEvent(new CustomEvent("studio-image-error",{detail:"تغيّر المستند أثناء قراءة الصورة. أعد الإدراج في الموضع المطلوب."}));
      }).catch(error=>{ if (!editor.isDestroyed) editor.view.dom.dispatchEvent(new CustomEvent("studio-image-error",{detail:String(error.message)})); });
      return true;
    };
    return [new Plugin({props:{
      handlePaste:(view,event)=>insert(event.clipboardData,view.state.selection.from),
      handleDrop:(view,event,_slice,moved)=>{
        if(moved) return false;
        const pos = view.posAtCoords({left:event.clientX,top:event.clientY})?.pos;
        return pos===undefined ? false : insert(event.dataTransfer,pos);
      }
    }})];
  },
  addNodeView() {
    return (props)=>{
      const {node}=props;
      const dom=document.createElement("figure");
      dom.className="studio-image";
      const image=document.createElement("img");
      const caption=document.createElement("figcaption");
      const frame = document.createElement("div");
      frame.className = "studio-image-frame";
      const { handle, stopEvent, destroyResize } = mediaResizeHandle(props, frame, () => image);
      const cropHandles=document.createElement("span");
      cropHandles.className="studio-crop-handles no-print";
      let cancelCrop: (()=>void)|undefined;
      for(const [key,edge,label] of [["cropTop","top","أعلى"],["cropRight","right","يمين"],["cropBottom","bottom","أسفل"],["cropLeft","left","يسار"]] as const){
        const grip=document.createElement("button");
        grip.type="button";grip.dataset.cropEdge=edge;grip.title="قص "+label;grip.setAttribute("aria-label",grip.title);
        cropHandles.append(grip);
        grip.addEventListener("pointerdown",start=>{
          const {editor,getPos}=props;
          const pos=getPos(), selection=editor.state.selection;
          if(start.button!==0||typeof pos!=="number"||!(selection instanceof NodeSelection)||selection.from!==pos)return;
          const rect=image.getBoundingClientRect();
          if(!rect.width||!rect.height||Number(selection.node.attrs.rotation||0)%360!==0)return;
          start.preventDefault();start.stopPropagation();cancelCrop?.();
          const keys=["cropTop","cropRight","cropBottom","cropLeft"];
          const values=keys.map(k=>Math.max(0,Math.min(45,Number(selection.node.attrs[k]??selection.node.attrs.crop??0)||0)));
          const index=keys.indexOf(key), initial=values[index], old=image.style.clipPath;
          const listeners=new AbortController(), options={signal:listeners.signal};
          const pointer=start.pointerId;
          const update=(e:PointerEvent)=>{
            const delta=edge==="top"?(e.clientY-start.clientY)/rect.height:edge==="bottom"?(start.clientY-e.clientY)/rect.height:edge==="left"?(e.clientX-start.clientX)/rect.width:(start.clientX-e.clientX)/rect.width;
            values[index]=Math.round(Math.max(0,Math.min(45,initial+delta*100)));
            image.style.clipPath="inset("+values.map(v=>v+"%").join(" ")+")";
          };
          const cleanup=()=>{listeners.abort();image.style.clipPath=old;cancelCrop=undefined;if(grip.hasPointerCapture(pointer))grip.releasePointerCapture(pointer);};
          cancelCrop=cleanup;grip.setPointerCapture(pointer);
          grip.addEventListener("pointermove",e=>{if(e.pointerId===pointer)update(e);},options);
          grip.addEventListener("pointerup",e=>{
            if(e.pointerId!==pointer)return;update(e);cleanup();
            const {state,view}=editor;
            if(getPos()!==pos||!(state.selection instanceof NodeSelection)||state.selection.from!==pos||state.selection.node!==selection.node||values[index]===initial)return;
            const tr=closeHistory(state.tr.setNodeMarkup(pos,undefined,{...selection.node.attrs,[key]:values[index]}));
            view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)));
            view.dispatch(closeHistory(view.state.tr).setMeta("addToHistory",false));
          },options);
          grip.addEventListener("pointercancel",cleanup,options);
          grip.addEventListener("lostpointercapture",cleanup,options);
        });
      }
      const moveGrip=document.createElement("button");
      moveGrip.type="button";moveGrip.className="studio-image-move no-print";
      moveGrip.textContent="↔";moveGrip.title="تحريك الصورة";moveGrip.setAttribute("aria-label",moveGrip.title);
      moveGrip.style.cssText="position:absolute;top:12px;left:12px;z-index:6;touch-action:none;cursor:move;width:36px;height:36px;";
      let cancelMove:(()=>void)|undefined;
      moveGrip.addEventListener("pointerdown",start=>{
        const {editor,getPos}=props, pos=getPos(), selection=editor.state.selection;
        if(start.button!==0||typeof pos!=="number"||!(selection instanceof NodeSelection)||selection.from!==pos)return;
        start.preventDefault();start.stopPropagation();cancelMove?.();
        const paper=dom.closest<HTMLElement>(".paper"), rect=dom.getBoundingClientRect();
        const scale=paper?.offsetWidth?paper.getBoundingClientRect().width/paper.offsetWidth:1;
        if(!Number.isFinite(scale)||scale<=0)return;
        const unit=96/25.4*scale, bounds=paper?.getBoundingClientRect();
        const x0=Number(selection.node.attrs.offsetXmm)||0,y0=Number(selection.node.attrs.offsetYmm)||0;
        let x=x0,y=y0;
        const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
        const old=dom.style.translate, listeners=new AbortController(), options={signal:listeners.signal}, pointer=start.pointerId;
        const guides=[document.createElement("span"),document.createElement("span")];
        for(const guide of guides){guide.className="no-print";guide.style.cssText="position:fixed;pointer-events:none;z-index:9999;background:#0f766e;display:none;";document.body.append(guide);}
        const snap=(delta:number,origin:number,targets:number[])=>{
          const nearest=targets.map(t=>({target:t,shift:(t-origin)/unit})).sort((a,b)=>Math.abs(a.shift-delta)-Math.abs(b.shift-delta))[0];
          return nearest&&Math.abs(nearest.shift-delta)*unit<=6?nearest:null;
        };
        const update=(e:PointerEvent)=>{
          let dx=(e.clientX-start.clientX)/unit,dy=(e.clientY-start.clientY)/unit;
          guides.forEach(g=>g.style.display="none");
          if(bounds&&!e.altKey){
            const candidatesX=[[rect.left,bounds.left],[(rect.left+rect.right)/2,(bounds.left+bounds.right)/2],[rect.right,bounds.right]];
            const candidatesY=[[rect.top,bounds.top],[(rect.top+rect.bottom)/2,(bounds.top+bounds.bottom)/2],[rect.bottom,bounds.bottom]];
            const sx=candidatesX.map(([o,t])=>snap(dx,o,[t])).filter((v):v is NonNullable<typeof v>=>v!==null).sort((a,b)=>Math.abs(a.shift-dx)-Math.abs(b.shift-dx))[0];
            const sy=candidatesY.map(([o,t])=>snap(dy,o,[t])).filter((v):v is NonNullable<typeof v>=>v!==null).sort((a,b)=>Math.abs(a.shift-dy)-Math.abs(b.shift-dy))[0];
            if(sx&&Math.abs(x0+sx.shift)<=50){dx=sx.shift;Object.assign(guides[0].style,{display:"block",left:sx.target+"px",top:bounds.top+"px",width:"1px",height:bounds.height+"px"});}
            if(sy&&Math.abs(y0+sy.shift)<=50){dy=sy.shift;Object.assign(guides[1].style,{display:"block",left:bounds.left+"px",top:sy.target+"px",width:bounds.width+"px",height:"1px"});}
          }
          if(bounds&&rect.width<=bounds.width)dx=clamp(dx,Math.min(0,(bounds.left-rect.left)/unit),Math.max(0,(bounds.right-rect.right)/unit));
          if(bounds&&rect.height<=bounds.height)dy=clamp(dy,Math.min(0,(bounds.top-rect.top)/unit),Math.max(0,(bounds.bottom-rect.bottom)/unit));
          x=Math.round(clamp(x0+dx,-50,50)*10)/10;y=Math.round(clamp(y0+dy,-50,50)*10)/10;
          dom.style.translate=x+"mm "+y+"mm";
        };
        const cleanup=()=>{listeners.abort();guides.forEach(g=>g.remove());dom.style.translate=old;cancelMove=undefined;if(moveGrip.hasPointerCapture(pointer))moveGrip.releasePointerCapture(pointer);};
        cancelMove=cleanup;moveGrip.setPointerCapture(pointer);
        moveGrip.addEventListener("pointermove",e=>{if(e.pointerId===pointer)update(e);},options);
        moveGrip.addEventListener("pointerup",e=>{
          if(e.pointerId!==pointer)return;update(e);cleanup();
          const {state,view}=editor;
          if(getPos()!==pos||!(state.selection instanceof NodeSelection)||state.selection.from!==pos||state.selection.node!==selection.node||(x===x0&&y===y0))return;
          const tr=closeHistory(state.tr.setNodeMarkup(pos,undefined,{...selection.node.attrs,offsetXmm:x,offsetYmm:y}));
          view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)));
          view.dispatch(closeHistory(view.state.tr).setMeta("addToHistory",false));
        },options);
        moveGrip.addEventListener("pointercancel",cleanup,options);
        moveGrip.addEventListener("lostpointercapture",cleanup,options);
      });
      frame.append(image, handle,cropHandles,moveGrip);
      dom.append(frame, caption);
      let previous="", url="", printUrl="", destroyed=false;
      const releaseImages = () => {
        studioPrintSources.delete(image);
        if(url) URL.revokeObjectURL(url);
        if(printUrl) URL.revokeObjectURL(printUrl);
        url=printUrl="";
        delete image.dataset.originalWidth;
      };
      const put = (attrs: Record<string,unknown>)=>{
        if(typeof attrs.src==="string" && previous!==attrs.src) {
          previous=attrs.src;
          const src=previous;
          releaseImages();
          if(assetReference.test(src)) {
            image.removeAttribute("src");
            const ready = readImageAsset(src).then(({original,preview,width})=>{
              if(destroyed || previous!==src) return;
              if(width) image.dataset.originalWidth=String(width);
              image.src=url=URL.createObjectURL(preview ?? original);
              if(preview) studioPrintSources.set(image,printUrl=URL.createObjectURL(original));
            });
            pendingStudioImages.set(image,ready);
            void ready.catch(()=>{if(!destroyed && previous===src) image.alt="أصل الصورة غير موجود";});
          } else {
            pendingStudioImages.delete(image);
            image.src=src;
          }
        }
        image.alt=typeof attrs.alt==="string" ? attrs.alt : "";
        image.title=typeof attrs.title==="string" ? attrs.title : "";
        caption.textContent=typeof attrs.caption==="string" ? attrs.caption : "";
        caption.hidden=!caption.textContent;
        const width=Number(attrs.widthMm);
        dom.style.width=width>0 && width<=400 ? width+"mm" :
          typeof attrs.width==="string" && /^\d+(?:\.\d+)?%?$/.test(attrs.width) ? (attrs.width.endsWith("%") ? attrs.width : attrs.width+"px") : "";
        const height = mediaDimension(attrs.heightMm);
        image.style.height = height ? height + "mm" : "";
        image.style.objectFit = height ? "fill" : "";
        dom.style.marginInlineStart=attrs.align==="end" || attrs.align==="center" ? "auto" : "0";
        dom.style.marginInlineEnd=attrs.align==="start" || attrs.align==="center" ? "auto" : "0";
        applyMediaPlacement(dom,attrs);
        const layer=attrs.layerMode==="front"||attrs.layerMode==="behind"?attrs.layerMode:"normal";
        dom.dataset.imageLayer=layer;
        const order=Math.max(0,Math.min(20,Math.trunc(Number(attrs.layerOrder)||0)));
        dom.style.zIndex=layer==="front"?String(10+order):layer==="behind"?String(-21+order):"";
        const offset=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?Math.max(-50,Math.min(50,v)):0;
        const x=offset(attrs.offsetXmm),y=offset(attrs.offsetYmm);
        dom.style.translate=x||y?`${x}mm ${y}mm`:"";
        if(attrs.wrapMode==="start"||attrs.wrapMode==="end")dom.dataset.imageWrap=attrs.wrapMode;else delete dom.dataset.imageWrap;
        cropHandles.hidden=Number(attrs.rotation||0)%360!==0;
        image.style.rotate=typeof attrs.rotation==="number" ? Math.max(-360,Math.min(360,attrs.rotation))+"deg" : "";
        image.style.opacity=attrs.opacity==null ? "" : String(Math.max(0,Math.min(1,Number(attrs.opacity))));
        image.style.border=typeof attrs.border==="number" ? Math.max(0,Math.min(12,attrs.border))+"px solid currentColor" : "";
        const crop=typeof attrs.crop==="number" ? Math.max(0,Math.min(45,attrs.crop)) : 0;
        const edges=["cropTop","cropRight","cropBottom","cropLeft"].map(key=>
          typeof attrs[key]==="number" ? Math.max(0,Math.min(45,attrs[key])) : crop);
        image.style.clipPath=edges.some(Boolean) ? `inset(${edges.map(edge=>edge+"%").join(" ")})` : "";
      };
      put(node.attrs);
      return {dom,stopEvent:event=>stopEvent(event)||(event.target instanceof globalThis.Node&&(cropHandles.contains(event.target)||moveGrip.contains(event.target))),update:updated=>{if(updated.type!==node.type)return false;put(updated.attrs);return true;},destroy:()=>{
        cancelMove?.();
        cancelCrop?.();
        destroyResize();
        destroyed=true;
        releaseImages();
      }};
    };
  }
});
