import {describe,it,expect} from "vitest";
import {decorationThemes,defaultPageFrame,frameKinds,frameSafeInset,pageFrameUrl,readPageFrame} from "./pageFrame";
import {defaultFurniture,furniturePresets,readPageFurniture} from "./pageFurniture";

describe("Page Decoration Studio 1.4",()=>{
  it("roundtrips every frame kind and preserves existing frame settings",()=>{
    for(const [kind] of frameKinds){
      const frame={...defaultPageFrame,kind};
      expect(readPageFrame(JSON.parse(JSON.stringify(frame)))).toEqual(frame);
      expect(frameSafeInset(frame)).toBeGreaterThan(frame.inset);
      for(const [w,h] of [[210,297],[297,210],[148,210]]){
        const url=pageFrameUrl(frame,w,h);
        expect(decodeURIComponent(url)).toContain('viewBox="0 0 '+w+' '+h+'"');
      }
    }
  });
  it("roundtrips all coordinated decoration themes",()=>{
    for(const [, ,color,kind,preset] of decorationThemes){
      expect(readPageFrame({...defaultPageFrame,color,kind})).toBeDefined();
      expect(readPageFurniture({...defaultFurniture,preset})).toBeDefined();
      expect(furniturePresets.some(item=>item[0]===preset)).toBe(true);
    }
  });
  it("rejects unknown frame types and unsafe colors",()=>{
    expect(readPageFrame({...defaultPageFrame,kind:"unknown"})).toBeUndefined();
    expect(readPageFrame({...defaultPageFrame,color:'red" onclick="bad'})).toBeUndefined();
  });
});
