import {describe,it,expect} from "vitest";
import {buildGeometry,moveStandalonePoint,roundPoint} from "./graphGeometry";
describe("geometry tools",()=>{
 it("constructs named points and preserves unique names",()=>{const a=buildGeometry("points",[{x:1,y:2}],[]);expect(a).toMatchObject({pts:"A(1,2)"});expect(buildGeometry("points",[{x:3,y:4}],[a])).toMatchObject({pts:"B(3,4)"});expect(moveStandalonePoint(a,0,{x:-1,y:5})).toMatchObject({pts:"A(-1,5)"});});
 it("calculates radius and angle",()=>{expect(buildGeometry("circle",[{x:0,y:0},{x:3,y:4}],[])).toMatchObject({radius:"5"});expect(buildGeometry("angle",[{x:1,y:0},{x:0,y:0},{x:0,y:1}],[])).toMatchObject({label:"90°"});});
 it("rejects duplicate points and zero-area polygons",()=>{expect(()=>buildGeometry("line",[{x:0,y:0},{x:0,y:0}],[])).toThrow();expect(()=>buildGeometry("polygon",[{x:0,y:0},{x:1,y:1},{x:2,y:2}],[])).toThrow();});
 it("snaps coordinates",()=>expect(roundPoint({x:1.2,y:-2.8},true)).toEqual({x:1,y:-3}));
});