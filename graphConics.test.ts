import {describe,it,expect} from "vitest";
import {parseConic,conicFeatures,conicCurves} from "./graphConics";
import {parseGraphCommand} from "./graphStudioParser";
import {validateItem,sanitizeSpec,defaultGraphSpec} from "./graphSpec";
describe("standard conics",()=>{
 it("parses translated ellipse with vertical major axis",()=>{const c=parseConic("(x-2)^2/4+(y+1)^2/9=1")!;expect(c).toEqual({kind:"ellipse",h:2,k:-1,a:2,b:3,vertical:false});expect(conicFeatures(c).vertices).toEqual([[2,-4],[2,2]]);expect(conicFeatures(c).foci[0][1]).toBeCloseTo(-1-Math.sqrt(5));});
 it("renders both branches of vertical hyperbola",()=>{const c=parseConic("y^2/9-x^2/4=1")!;expect(c.kind).toBe("hyperbola");expect(c.vertical).toBe(true);const curves=conicCurves(c,10);expect(curves).toHaveLength(2);expect(curves.map(q=>q.y(0))).toEqual([-3,3]);for(const q of curves){const x=q.x(.5),y=q.y(.5);expect(y*y/9-x*x/4).toBeCloseTo(1);}});
 it("parabola focal geometry with negative parameter",()=>{const c=parseConic("(x-2)^2=-8(y+1)")!;expect(c).toEqual({kind:"parabola",h:2,k:-1,a:-2,b:0,vertical:true});expect(conicFeatures(c)).toEqual({vertices:[[2,-1]],foci:[[2,-3]],directrix:{axis:"y",value:1}});});
 it("rejects unsupported and invalid forms",()=>{expect(parseConic("xy=1")).toBeNull();expect(()=>parseConic("x^2/0+y^2/4=1")).toThrow();expect(()=>parseConic("y^2=0x")).toThrow();});
 it("preserves original editable equation through graph spec serialization",()=>{const item=parseGraphCommand("y^2=8x",[]);expect(item.type).toBe("conic");expect(validateItem(item)).toBeNull();const spec={...defaultGraphSpec(),items:[item]};expect(sanitizeSpec(JSON.parse(JSON.stringify(spec))).items).toEqual([item]);});
});