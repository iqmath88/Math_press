import { describe, expect, it } from "vitest";
import { computeBreaks, isEducationalHeading, keepGroupHeight } from "./paginate";

const items = (...hs: number[]) => hs.map(height => ({ height }));

describe("computeBreaks", () => {
  it("keeps everything on one page when it fits", () => {
    const r = computeBreaks(items(100, 200, 300), 1000);
    expect(r.pages).toBe(1);
    expect(r.breaks).toEqual([]);
    expect(r.lastFiller).toBe(400);
  });

  it("moves a block that does not fit to the next page", () => {
    const r = computeBreaks(items(400, 400, 400), 1000);
    expect(r.pages).toBe(2);
    expect(r.breaks).toEqual([{ index: 2, filler: 200 }]);
    expect(r.lastFiller).toBe(600);
  });

  it("allows a block that exactly fills the page", () => {
    const r = computeBreaks(items(500, 500, 10), 1000);
    expect(r.breaks).toEqual([{ index: 2, filler: 0 }]);
    expect(r.pages).toBe(2);
  });

  it("honours manual page breaks", () => {
    const r = computeBreaks([{ height: 100 }, { height: 0, breakAfter: true }, { height: 100 }], 1000);
    expect(r.pages).toBe(2);
    expect(r.breaks).toEqual([{ index: 2, filler: 900 }]);
  });

  it("does not add a second break when a manual break lands on a natural one", () => {
    const r = computeBreaks([{ height: 900 }, { height: 0, breakAfter: true }, { height: 300 }], 1000);
    expect(r.breaks.length).toBe(1);
    expect(r.pages).toBe(2);
  });

  it("lets an oversized block span pages without splitting it", () => {
    const r = computeBreaks(items(100, 2500, 100), 1000);
    expect(r.breaks[0]).toEqual({ index: 1, filler: 900 });
    expect(r.pages).toBe(4);
  });

  it("ignores redundant leading, consecutive and trailing manual breaks", () => {
    const marker = { height: 0, breakAfter: true };
    const r = computeBreaks([marker, ...items(100), marker, marker, ...items(200), marker], 1000);
    expect(r.breaks).toEqual([{ index: 4, filler: 900 }]);
    expect(r.pages).toBe(2);
  });

  it("counts an oversized block that fills an exact number of pages", () => {
    const r = computeBreaks(items(2000), 1000);
    expect(r.pages).toBe(2);
    expect(r.lastFiller).toBe(0);
  });

  it("handles empty input and invalid page height", () => {
    expect(computeBreaks([], 1000).pages).toBe(1);
    expect(computeBreaks(items(10, 10), 0).breaks).toEqual([]);
  });
});

describe("Smart Pagination Studio",()=>{
 it("recognizes native headings and academic title boxes",()=>{
  expect(isEducationalHeading("H2")).toBe(true);
  expect(isEducationalHeading("SECTION","lesson")).toBe(true);
  expect(isEducationalHeading("SECTION","example")).toBe(false);
  expect(isEducationalHeading("P")).toBe(false);
 });
 it("moves a heading with a following block",()=>{
  const r=computeBreaks([{height:800},{height:80,keepWithNext:true},{height:200}],1000);
  expect(r.breaks).toEqual([{index:1,filler:200}]);
 });
 it("keeps a fitting prefix of an oversized heading chain together",()=>{
  const blocks=[{height:800},{height:80,keepWithNext:true},{height:150,keepWithNext:true},{height:900}];
  expect(keepGroupHeight(blocks,1,1000)).toBe(230);
  expect(computeBreaks(blocks,1000).breaks[0]).toEqual({index:1,filler:200});
 });
 it("never joins headings across explicit page breaks",()=>{
  const blocks=[{height:70,keepWithNext:true},{height:0,breakAfter:true},{height:400}];
  expect(keepGroupHeight(blocks,0,1000)).toBe(70);
  expect(computeBreaks(blocks,1000).breaks).toEqual([{index:2,filler:930}]);
 });
});
