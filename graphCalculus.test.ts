import {describe,it,expect} from "vitest";
import {analyzeCalculus,derivative,validateCalculus,type CalculusSpec} from "./graphCalculus";
import {compileExpr} from "./expr";
const base:CalculusSpec={mode:"tangent",expr:"x^2",other:"x",at:"1",from:"-5",to:"5"};
describe("numerical calculus",()=>{
 it("estimates derivatives",()=>{expect(derivative(compileExpr("x^3"),2)).toBeCloseTo(12,5);expect(derivative(compileExpr("x^3"),2,2)).toBeCloseTo(12,4);});
 it("constructs tangent and vertical normal",()=>{const t=analyzeCalculus(base);expect(t.points[0]).toEqual({x:1,y:1,label:"P"});expect((t.line![1][1]-1)/(t.line![1][0]-1)).toBeCloseTo(2,5);const n=analyzeCalculus({...base,mode:"normal",at:"0"});expect(n.line).toEqual([[0,0],[0,1]]);});
 it("rejects cusp tangent and undefined points",()=>{expect(validateCalculus({...base,expr:"abs(x)",at:"0"})).not.toBeNull();expect(validateCalculus({...base,expr:"1/x",at:"0"})).not.toBeNull();});
 it("classifies local extrema",()=>{const r=analyzeCalculus({...base,mode:"extrema",expr:"x^3-3x"});expect(r.points).toHaveLength(2);expect(r.points[0].x).toBeCloseTo(-1,5);expect(r.points[0].label).toMatch(/^Max/);expect(r.points[1].x).toBeCloseTo(1,5);expect(r.points[1].label).toMatch(/^Min/);});
 it("detects inflection and crossing intersections",()=>{const i=analyzeCalculus({...base,mode:"inflection",expr:"x^3"});expect(i.points).toHaveLength(1);expect(i.points[0].x).toBeCloseTo(0,5);const r=analyzeCalculus({...base,mode:"intersection"});expect(r.points).toHaveLength(2);expect(r.points.map(p=>p.x)[1]).toBeCloseTo(1,5);});
 it("does not treat poles as roots",()=>{expect(analyzeCalculus({...base,mode:"intersection",expr:"1/(x-0.3)",other:"0"}).points).toEqual([]);});
});