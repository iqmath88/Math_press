import {Extension} from "@tiptap/core";
// ProseMirror handles normal Enter, list splitting and native clipboard keys.
// Do not override IME composition or MathLive's own navigation.
export const WordShortcuts=Extension.create({
 name:"wordShortcuts",
 addKeyboardShortcuts(){
  const c=this.editor.commands;
  return {
   "Mod-l":()=>c.setTextAlign("left"),
   "Mod-r":()=>c.setTextAlign("right"),
   "Mod-e":()=>c.setTextAlign("center"),
   "Mod-j":()=>c.setTextAlign("justify"),
   "Mod-Enter":()=>c.insertPageBreak(),
   "Mod-Shift-7":()=>c.toggleOrderedList(),
   "Mod-Shift-8":()=>c.toggleBulletList(),
   "Mod-Shift-z":()=>c.redo(),
   "Mod-y":()=>c.redo(),
   "Mod-Shift-1":()=>c.toggleHeading({level:1}),
   "Mod-Shift-2":()=>c.toggleHeading({level:2}),
   "Mod-Shift-3":()=>c.toggleHeading({level:3})
  };
 }
});
