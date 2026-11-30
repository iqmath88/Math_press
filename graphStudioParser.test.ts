import {describe,it,expect} from "vitest";
import {parseGraphCommand} from "./graphStudioParser";
describe("Graph Studio algebra commands",()=>{
 it("parses explicit and named functions",()=>{expect(parseGraphCommand("y=x^2-2",[])).toMatchObject({type:"function",expr:"x^2-2"});expect(parseGraphCommand("g(x)=sin(x)",[])).toMatchObject({type:"function",expr:"sin(x)"});});
 it("parses points and allocates distinct names",()=>{const a=parseGraphCommand("A=(2,3)",[]);expect(a).toMatchObject({type:"points",pts:"A(2,3)"});expect(parseGraphCommand("(1,-4)",[a])).toMatchObject({pts:"B(1,-4)"});expect(()=>parseGraphCommand("A=(0,0)",[a])).toThrow();});
 it("parses vertical lines and standard circles",()=>{expect(parseGraphCommand("x=3",[])).toMatchObject({type:"line",pts:"(3,0) (3,1)"});expect(parseGraphCommand("(x-1)^2+(y+2)^2=9",[])).toMatchObject({type:"circle",pts:"(1,-2)",radius:"3"});});
 it("normalizes Arabic digits and rejects unsupported equations",()=>{expect(parseGraphCommand("x=٣",[])).toMatchObject({pts:"(3,0) (3,1)"});expect(()=>parseGraphCommand("x^2+y^2=-1",[])).toThrow();expect(()=>parseGraphCommand("alert(1)",[])).toThrow();});
});