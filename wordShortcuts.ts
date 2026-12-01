import {Extension} from "@tiptap/core";
// ProseMirror handles normal Enter, list splitting and native clipboard keys.
// Do not override IME composition or MathLive's own navigation.
export const WordShortcuts=Extension.create({
 name:"wordShortcuts",
 addKeyboardShortcuts(){
  return {
   "Mod-l":()=>this.editor.commands.setTextAlign("left"),
   "Mod-r":()=>this.editor.commands.setTextAlign("right"),
   "Mod-e":()=>this.editor.commands.setTextAlign("center"),
   "Mod-j":()=>this.editor.commands.setTextAlign("justify"),
   "Mod-Enter":()=>this.editor.commands.insertPageBreak(),
   "Mod-Shift-7":()=>this.editor.commands.toggleOrderedList(),
   "Mod-Shift-8":()=>this.editor.commands.toggleBulletList(),
   "Mod-Shift-1":()=>this.editor.commands.toggleHeading({level:1}),
   "Mod-Shift-2":()=>this.editor.commands.toggleHeading({level:2}),
   "Mod-Shift-3":()=>this.editor.commands.toggleHeading({level:3})
  };
 }
});
