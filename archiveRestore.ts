import { parseDocument } from "./document";
import { MAX_IMPORT_BYTES, preservesSuppliedContent, validateImportedContent } from "./importValidation";
import { portableArchiveRecord, readArchive } from "./recoveryData";
import type { MathPressDocument } from "./types";

export type RestorePlan = {documents: MathPressDocument[]; skipped: {title:string; reason:string}[]};

/** No storage writes during verification; unknown/older formats remain in the archive. */
export async function inspectArchive(file: Blob): Promise<RestorePlan> {
  const archive = await readArchive(file);
  const documents: MathPressDocument[] = [];
  const skipped: RestorePlan["skipped"] = [];
  for (const {record} of archive.records) {
    let title = "سجل غير معروف";
    try {
      const entry = record as {title?:unknown; document?: {title?:unknown}; original?:{title?:unknown}} | null;
      const label = entry?.document?.title ?? entry?.original?.title ?? entry?.title;
      if (typeof label === "string") title = label.slice(0,200);
      const raw = portableArchiveRecord(record,archive.assets);
      if (new Blob([JSON.stringify(raw)]).size > MAX_IMPORT_BYTES) throw new Error("oversize");
      const parsed = parseDocument(raw);
      const content = parsed && validateImportedContent(parsed.content);
      if (!parsed || !content || !preservesSuppliedContent(raw,{...parsed,content})) throw new Error("unsupported");
      documents.push({...parsed,content});
    } catch (error) {
      skipped.push({title,reason:error instanceof Error && error.message === "asset" ? "أصل صورة مفقود" : "صيغة أو حجم غير مدعوم"});
    }
  }
  return {documents,skipped};
}
