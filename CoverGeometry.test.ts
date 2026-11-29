import { describe,it,expect } from "vitest";
import { conePoint } from "./CoverGeometry";
describe("cover cone geometry",()=>{
 it("uses a single shared apex",()=>{expect(conePoint(0,0).map(x=>Math.abs(x))).toEqual([0,0,0]);});
 it("lies on the double cone for both nappes",()=>{for(const h of [-1,-.5,.5,1])for(let i=0;i<24;i++){const [x,y,z]=conePoint(h,i*Math.PI/12);expect(x*x+z*z).toBeCloseTo(.72*.72*y*y,10);}});
 it("constructs a closed elliptical section satisfying cone and plane",()=>{for(let i=0;i<=96;i++){const t=i*Math.PI/48,h=.38/(1-.36*.72*Math.cos(t));const [x,y,z]=conePoint(h,t);expect(y).toBeCloseTo(.38+.36*x,10);expect(x*x+z*z).toBeCloseTo(.72*.72*y*y,10);expect(y).toBeGreaterThan(0);expect(y).toBeLessThan(1);}});
});
