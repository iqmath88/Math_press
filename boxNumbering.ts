import {Extension} from "@tiptap/core";
import {Plugin,PluginKey} from "@tiptap/pm/state";
import type {Node as PMNode} from "@tiptap/pm/model";
import {westernDigits} from "./numerals";
export function boxNumbers(doc:PMNode){
 const counts=new Map<string,number>();const changes:{pos:number;number:string}[]=[];
 doc.descendants((node,pos)=>{
  if(node.type.name!=="educationBlock")return;
  const a=node.attrs;const kind=String(a.kind);
  const n=Number(westernDigits(String(a.exampleNumber??"")));
  if(a.numberingMode==="auto"){const next=(counts.get(kind)??0)+1;counts.set(kind,next);if(a.exampleNumber!==String(next))changes.push({pos,number:String(next)});}
  else if(a.numberingMode!=="none"&&Number.isSafeInteger(n)&&n>0)counts.set(kind,Math.max(counts.get(kind)??0,n));
 });
 return changes;
}
export const BoxNumbering=Extension.create({
 name:"boxNumbering",
 addProseMirrorPlugins(){return [new Plugin({key:new PluginKey("boxNumbering"),appendTransaction:(trs,_old,state)=>{
 if(!trs.some(t=>t.docChanged))return null;const changes=boxNumbers(state.doc);if(!changes.length)return null;
 const tr=state.tr;for(const c of changes)tr.setNodeAttribute(c.pos,"exampleNumber",c.number);
 return tr.setMeta("addToHistory",false);
 }})];}
});
