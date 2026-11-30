// @vitest-environment jsdom
import {describe,it,expect} from "vitest";
import {triangleGeometry,trianglePresets,triangleConstructions,drawAcademicTriangle} from "./triangleStudio";
import {drawShape} from "./StudioShape";
describe("Triangle Studio",()=>{
 it("preserves exact triangle constraints",()=>{
 const r=triangleGeometry("right");expect(r.lengths[0]**2+r.lengths[2]**2).toBeCloseTo(r.lengths[1]**2,7);
 const i=triangleGeometry("isosceles");expect(i.lengths[0]).toBeCloseTo(i.lengths[1],9);
 const e=triangleGeometry("equilateral");expect(e.lengths[0]).toBeCloseTo(e.lengths[2],9);expect(e.lengths[1]).toBeCloseTo(e.lengths[2],9);
 });
 it("computes valid angle bisectors and circles",()=>{for(const [kind] of trianglePresets){const g=triangleGeometry(kind);const [a,b,c]=g.vertices;expect(g.bisector[1]).toBeCloseTo(b[1]);expect((g.bisector[0]-b[0])/(c[0]-g.bisector[0])).toBeCloseTo(g.lengths[0]/g.lengths[1]);for(const v of g.vertices)expect(Math.hypot(v[0]-g.circum[0],v[1]-g.circum[1])).toBeCloseTo(g.circumradius);expect(g.inradius).toBeGreaterThan(0);}});
 it("renders finite SVG for all presets and constructions",()=>{for(const [trianglePreset] of trianglePresets)for(const [triangleConstruction] of triangleConstructions){const svg=drawAcademicTriangle({trianglePreset,triangleConstruction,triangleAngles:true},"#193c6b","#fff",2);expect(svg.querySelector("polygon")).not.toBeNull();expect(svg.outerHTML).not.toMatch(/NaN|Infinity/);}});
 it("keeps legacy rendering opt-in",()=>{expect(drawShape({kind:"triangle"}).querySelector("polygon")).toBeNull();expect(drawShape({kind:"triangle",trianglePreset:"right"}).querySelector("polygon")).not.toBeNull();});
});