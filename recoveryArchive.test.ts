// @vitest-environment node
import {describe,it,expect} from "vitest";
import {archiveDigest,readArchive,portableArchiveRecord,MAX_ARCHIVE_BYTES} from "./recoveryData";
const image = "mathpress-asset:11111111-1111-4111-8111-111111111111";
const record = {format:"mathpress",schemaVersion:6,id:"a",title:"رياضيات",
  content:{type:"doc",content:[{type:"image",attrs:{src:image}}]}};
const asset = {original:"data:image/png;base64,AAAA"};
async function file(data: unknown, checksum?: string) {
  const payload=JSON.stringify(data);
  return new Blob([JSON.stringify({format:"mathpress-library-backup",version:1,payload,sha256:checksum??await archiveDigest(payload)})]);
}
describe("recovery library archive",()=>{
  it("checks the exact payload and rejects corruption",async()=>{
    const data={records:[{key:"a",record}],assets:{[image]:asset},missingAssets:[]};
    expect(await readArchive(await file(data))).toEqual(data);
    await expect(readArchive(await file(data,"0".repeat(64)))).rejects.toThrow("unsupported");
  });
  it("rejects duplicate or reserved keys",async()=>{
    for(const keys of [["a","a"],["\u0000mathpress-active"]]) {
      const data={records:keys.map(key=>({key,record})),assets:{},missingAssets:[]};
      await expect(readArchive(await file(data))).rejects.toThrow("unsupported");
    }
  });
  it("never reads an oversize file",async()=>{
    await expect(readArchive({size:MAX_ARCHIVE_BYTES+1} as Blob)).rejects.toThrow("oversize");
  });
  it("creates detached copies with image bytes; rejects missing images and future formats",()=>{
    const result=portableArchiveRecord({format:"mathpress-recovery",document:record},{[image]:asset});
    expect(result).toEqual({...record,content:{type:"doc",content:[{type:"image",attrs:{src:asset.original}}]}});
    expect(record.content.content[0].attrs.src).toBe(image);
    expect(()=>portableArchiveRecord(record,{})).toThrow("asset");
    expect(()=>portableArchiveRecord({...record,schemaVersion:99},{[image]:asset})).toThrow("unsupported");
  });
});
