import type { Attributes } from "@tiptap/core";
import { mediaDimension, mediaResizeHandle, mediaSizeAttributes } from "./mediaResize";
import {applyMediaPlacement,mediaPlacementAttribute} from "./floatingStudio";
import Image from "@tiptap/extension-image";
import { Plugin } from "@tiptap/pm/state";
import { assetReference, readImageAsset, storeImage } from "./imageAssets";

export const studioPrintSources = new WeakMap<HTMLImageElement, string>();
export const pendingStudioImages = new WeakMap<HTMLImageElement, Promise<void>>();

export const StudioImage = Image.extend({
  addAttributes() {
    const attrs: Attributes = {...this.parent?.(), ...mediaSizeAttributes,mediaPlacement:mediaPlacementAttribute};
    for (const name of ["width","widthMm","rotation","opacity","border","align","crop","cropTop","cropRight","cropBottom","cropLeft","caption"]) {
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
      frame.append(image, handle);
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
        image.style.rotate=typeof attrs.rotation==="number" ? Math.max(-360,Math.min(360,attrs.rotation))+"deg" : "";
        image.style.opacity=attrs.opacity==null ? "" : String(Math.max(0,Math.min(1,Number(attrs.opacity))));
        image.style.border=typeof attrs.border==="number" ? Math.max(0,Math.min(12,attrs.border))+"px solid currentColor" : "";
        const crop=typeof attrs.crop==="number" ? Math.max(0,Math.min(45,attrs.crop)) : 0;
        const edges=["cropTop","cropRight","cropBottom","cropLeft"].map(key=>
          typeof attrs[key]==="number" ? Math.max(0,Math.min(45,attrs[key])) : crop);
        image.style.clipPath=edges.some(Boolean) ? `inset(${edges.map(edge=>edge+"%").join(" ")})` : "";
      };
      put(node.attrs);
      return {dom,stopEvent,update:updated=>{if(updated.type!==node.type)return false;put(updated.attrs);return true;},destroy:()=>{
        destroyResize();
        destroyed=true;
        releaseImages();
      }};
    };
  }
});
