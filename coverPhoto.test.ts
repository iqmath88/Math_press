import {describe,it,expect} from "vitest";
import {clearEdgeBackground,coverHistory,initialCoverHistory} from "./coverPhoto";
describe("cover photo",()=>{
 it("removes connected white edges but preserves a disconnected white interior",()=>{const w=7,h=7;const p=new Uint8ClampedArray(w*h*4).fill(255);for(let y=1;y<6;y++)for(let x=1;x<6;x++)if(x===1||x===5||y===1||y===5){const i=(y*w+x)*4;p[i]=p[i+1]=p[i+2]=0;}clearEdgeBackground(p,w,h,15);expect(p[3]).toBe(0);expect(p[(3*w+3)*4+3]).toBe(255);expect(p[(w+1)*4+3]).toBe(255);});
 it("groups consecutive drag changes and supports undo and redo",()=>{let s=initialCoverHistory(0);s=coverHistory(s,{type:"set",update:1,group:"drag",at:100});s=coverHistory(s,{type:"set",update:2,group:"drag",at:200});expect(s.past).toEqual([0]);s=coverHistory(s,{type:"undo"});expect(s.present).toBe(0);s=coverHistory(s,{type:"redo"});expect(s.present).toBe(2);});
 it("clears redo when creating a new edit",()=>{let s=initialCoverHistory(0);s=coverHistory(s,{type:"set",update:1,group:null,at:100});s=coverHistory(s,{type:"undo"});s=coverHistory(s,{type:"set",update:3,group:null,at:200});expect(s.future).toEqual([]);});
});