import {describe,it,expect} from "vitest";
import {createDocument,parseDocument,protectEducationalDocument} from "./document";
const cover="data:image/png;base64,iVBORw0KGgo=";
describe("portable document cover",()=>{
 it("preserves existing content while attaching a cover",()=>{const original=createDocument();const doc=protectEducationalDocument({...original,coverImage:cover});expect(doc.schemaVersion).toBe(6);expect(doc.content).toEqual(original.content);expect(parseDocument(JSON.parse(JSON.stringify(doc)))?.coverImage).toBe(cover);});
 it("keeps older documents readable without a cover",()=>{const original=createDocument();expect(parseDocument(original)?.coverImage).toBeUndefined();});
 it("rejects an unsupported cover rather than silently losing it",()=>{expect(parseDocument({...createDocument(),schemaVersion:6,coverImage:"https://example.com/cover.png"})).toBeNull();});
});
