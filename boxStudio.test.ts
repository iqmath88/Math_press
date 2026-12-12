import {describe,it,expect} from "vitest";
import {boxPalettes,premiumBox,boxKinds} from "./boxStudio";
import {blockTypes,blockFrames} from "./creativeDesign";
describe("Box Studio 2.0",()=>{
 it("covers every existing educational kind",()=>{expect(Object.keys(boxKinds).sort()).toEqual(blockTypes.map(([kind])=>kind).sort());for(const [kind] of blockTypes)for(const palette of boxPalettes){const p=premiumBox(kind,palette.id);expect(p.appearance).toBe("premium");expect(blockFrames).toContain(p.frame);expect(p.accent).toMatch(/^#[0-9a-f]{6}$/i);expect(p.background).toMatch(/^#[0-9a-f]{6}$/i);}});
 it("keeps economy surfaces white",()=>{for(const [kind] of blockTypes)expect(premiumBox(kind,"economy").background).toBe("#FFFFFF");});
 it("uses gradients only outside economy",()=>{expect(premiumBox("example","royal").headingFinish).toBe("gradient");expect(premiumBox("example","economy").headingFinish).toBeNull();});
 it("honors explicit frame choices",()=>expect(premiumBox("example","royal","header").frame).toBe("header"));
 it("falls back to a valid palette",()=>expect(premiumBox("definition","unknown")).toEqual(premiumBox("definition","royal")));
});
it("uses flat semantic colors for the academic learning identity",()=>{expect(premiumBox("example","academic-learning")).toMatchObject({accent:"#203E70",headingFinish:null,radius:5});expect(premiumBox("warning","academic-learning").accent).toBe("#B33340");expect(premiumBox("note","academic-learning").accent).toBe("#287D65");});
