import {describe,it,expect} from "vitest";
import {planTablePages} from "./tablePagination";
describe("table page planner",()=>{
 it("repeats header and respects remaining space",()=>{
  const p=planTablePages([10,20,20,20],[1,2,3],50,30,1);
  expect(p.map(x=>[x.from,x.to,x.repeatHeader])).toEqual([[0,2,false],[2,4,true]]);
 });
 it("moves first group to a fresh page",()=>{
  expect(planTablePages([10,20],[1],50,5,1)[0].startsNewPage).toBe(true);
 });
 it("does not split a merged group even when oversized",()=>{
  const p=planTablePages([20,20,20],[],40,40);
  expect(p).toEqual([{from:0,to:3,repeatHeader:false,startsNewPage:false,heightMm:60,overflow:true}]);
 });
 it("handles empty tables",()=>expect(planTablePages([],[],50,30)).toEqual([]));
});
