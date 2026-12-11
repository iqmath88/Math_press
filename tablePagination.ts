export type TablePageSegment={from:number;to:number;repeatHeader:boolean;startsNewPage:boolean;heightMm:number;overflow:boolean};
/** Half-open row ranges; never split a group crossing a rowspan. */
export function planTablePages(heights:readonly number[],safe:readonly number[],pageMm:number,remainingMm:number,headerRows=0):TablePageSegment[]{
 if(!Number.isFinite(pageMm)||pageMm<=0||heights.some(h=>!Number.isFinite(h)||h<0))throw new RangeError("Invalid table dimensions");
 const n=heights.length;if(!n)return [];
 const boundaries=new Set(safe.filter(i=>Number.isInteger(i)&&i>0&&i<n));
 const header=Math.max(0,Math.min(n,Math.floor(headerRows)||0));
 const repeat=header>0&&header<n&&boundaries.has(header);
 const prefix=[0];for(const h of heights)prefix.push(prefix[prefix.length-1]+h);
 const headerHeight=repeat?prefix[header]:0;
 const ends=[...boundaries].filter(i=>i>header).sort((a,b)=>a-b);ends.push(n);
 const out:TablePageSegment[]=[];let from=0,k=0;
 while(from<n){
  const repeatHeader=from>0&&repeat;
  const extra=repeatHeader?headerHeight:0;
  let startsNewPage=from>0;
  let capacity=startsNewPage?pageMm:Math.max(0,Math.min(pageMm,Number.isFinite(remainingMm)?remainingMm:pageMm));
  const size=(end:number)=>prefix[end]-prefix[from]+extra;
  if(!startsNewPage&&size(ends[k])>capacity&&capacity<pageMm){startsNewPage=true;capacity=pageMm;}
  let last=k;while(last+1<ends.length&&size(ends[last+1])<=capacity)last++;
  const to=ends[last],heightMm=size(to);
  out.push({from,to,repeatHeader,startsNewPage,heightMm,overflow:heightMm>capacity});
  from=to;k=last+1;
 }
 return out;
}

/** Shared row grouping for editor and print; zero span extends to the end. */
export function safeRowBoundaries(spans:readonly (readonly number[])[]):number[]{
 const blocked=new Set<number>();
 spans.forEach((row,i)=>row.forEach(span=>{const end=span===0?spans.length:Math.min(spans.length,i+Math.max(1,Math.floor(span)||1));for(let j=i+1;j<end;j++)blocked.add(j);}));
 return Array.from({length:Math.max(0,spans.length-1)},(_,i)=>i+1).filter(i=>!blocked.has(i));
}
