import type { MathPressDocument } from "./types";
import { parseDocument, protectEducationalDocument } from "./document";

const DB_NAME = "mathpress-local";
const STORE = "documents";
const ACTIVE_KEY = "\u0000mathpress-active";
const recoveryKey = (id: string) => `\u0000mathpress-recovery:${id}`;

export class DocumentConflict extends Error {
  constructor() { super("تغيّرت النسخة المحفوظة في نافذة أخرى."); }
}
const BACKUP_FORMAT = "mathpress-migration-backup";
const backupKey = (id: string) => `\u0000mathpress-backup:${id}`;

type MigrationBackup = { id: string; format: typeof BACKUP_FORMAT; documentId: string; original: unknown };
function isMigrationBackup(value: unknown): value is MigrationBackup {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<MigrationBackup>;
  return entry.format === BACKUP_FORMAT && typeof entry.documentId === "string" && "original" in entry;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("تعذر فتح التخزين المحلي"));
  });
}

type WriteOptions = { expected?: string | null; active?: boolean; recovery?: boolean; writer?: string; acceptedRecovery?: string };

export async function saveDocument(doc: MathPressDocument, options: WriteOptions = {}): Promise<string> {
  const db = await openDb();
  try {
    return await new Promise<string>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      let stamp = "";
      let failure: unknown;
      const existing = store.get(doc.id);
      existing.onsuccess = () => {
        try {
          const previous = existing.result;
          if (options.expected !== undefined &&
            (previous === undefined ? options.expected !== null : (previous?.updatedAt ?? "") !== options.expected || options.expected === null))
            throw new DocumentConflict();
          if (previous?.format === "mathpress" && previous.schemaVersion > 6) throw new DocumentConflict();
          if (options.recovery) {
            const journal = store.get(recoveryKey(doc.id));
            journal.onsuccess = () => {
              if (journal.result && journal.result.writer !== options.writer) {
                failure = new DocumentConflict();
                tx.abort();
                return;
              }
              store.put({ id: recoveryKey(doc.id), format: "mathpress-recovery", base: options.expected,
                writer: options.writer, document: protectEducationalDocument(doc) });
              if (options.active) store.put({ id: ACTIVE_KEY, documentId: doc.id });
            };
            return;
          }
          const protectedDoc = protectEducationalDocument(previous?.schemaVersion >= 4 && previous.schemaVersion > doc.schemaVersion
            ? { ...doc, schemaVersion: previous.schemaVersion } : doc);
          const previousTime = Date.parse(previous?.updatedAt ?? "");
          stamp = new Date(Math.max(Date.now(), Number.isFinite(previousTime) ? previousTime + 1 : 0)).toISOString();
          if (previous?.format === "mathpress" && ([1, 2].includes(previous.schemaVersion) ||
            (previous.schemaVersion === 3 && protectedDoc.schemaVersion >= 4 && protectEducationalDocument(previous).schemaVersion >= 4))) {
            const prior = store.get(backupKey(doc.id));
            prior.onsuccess = () => {
              if (!prior.result) store.put({ id: backupKey(doc.id), format: BACKUP_FORMAT, documentId: doc.id, original: previous });
            };
          }
          store.put({ ...protectedDoc, updatedAt: stamp });
          const journal = store.get(recoveryKey(doc.id));
          journal.onsuccess = () => {
            if (journal.result && [options.writer, options.acceptedRecovery].includes(journal.result.writer))
              store.delete(recoveryKey(doc.id));
          };
          if (options.active) store.put({ id: ACTIVE_KEY, documentId: doc.id });
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(stamp);
      tx.onabort = () => reject(failure ?? tx.error ?? new Error("تم إلغاء الحفظ"));
    });
  } finally {
    db.close();
  }
}

export async function rememberActiveDocument(id: string) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      const existing = store.get(id);
      existing.onsuccess = () => {
        if (existing.result?.format === "mathpress") store.put({ id: ACTIVE_KEY, documentId: id });
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("تعذر حفظ موضع العمل"));
    });
  } finally { db.close(); }
}

/** يقرأ المستندات والنسخ قبل الترقية دون تعديل السجلات أثناء القراءة. */
export async function loadLibrary(): Promise<{ documents: MathPressDocument[]; backups: Map<string, unknown>; activeId: string | null; migrationRequired: Set<string>; revisions: Map<string, string>; recovery: { document: MathPressDocument; base: string | null; writer: string }[] }> {
  const db = await openDb();
  try {
    const raw = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as unknown[]);
      request.onerror = () => reject(request.error);
    });
    const backups = new Map<string, unknown>();
    const documents: MathPressDocument[] = [];
    const revisions = new Map<string, string>();
    const migrationRequired = new Set<string>();
    const recovery: { document: MathPressDocument; base: string | null; writer: string }[] = [];
    let activeId: string | null = null;
    for (const record of raw) {
      if (isMigrationBackup(record)) {
        backups.set(record.documentId, record.original);
      } else if (record && typeof record === "object" && "id" in record && record.id === ACTIVE_KEY) {
        if ("documentId" in record && typeof record.documentId === "string") activeId = record.documentId;
      } else if (record && typeof record === "object" && "format" in record && record.format === "mathpress-recovery") {
        if ("base" in record && (record.base === null || typeof record.base === "string") && "document" in record) {
          const draft = parseDocument(record.document);
          if (draft && "writer" in record && typeof record.writer === "string") recovery.push({ document: draft, base: record.base, writer: record.writer });
        }
      } else {
        const document = parseDocument(record);
        if (document) {
          documents.push(document);
          if (record && typeof record === "object" && "schemaVersion" in record && [1, 2].includes(Number(record.schemaVersion)))
            migrationRequired.add(document.id);
          revisions.set(document.id, record && typeof record === "object" && "updatedAt" in record && typeof record.updatedAt === "string" ? record.updatedAt : "");
        }
      }
    }
    documents.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { documents, backups, activeId, migrationRequired, revisions, recovery };
  } finally {
    db.close();
  }
}

export async function loadDocuments(): Promise<MathPressDocument[]> {
  return (await loadLibrary()).documents;
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.delete(id);
      store.delete(backupKey(id));
      store.delete(recoveryKey(id));
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("تعذر حذف المستند"));
    });
  } finally {
    db.close();
  }
}

/** Add independent copies in one transaction. Never put/delete records, touch
 * the active pointer, or write to the separate image store. Images are inline
 * in the validated portable documents, so quota failure rolls back the batch. */
export async function restoreDocumentCopies(documents: readonly MathPressDocument[]): Promise<number> {
  if (!documents.length) return 0;
  const copies = documents.map(doc => ({...doc,id:crypto.randomUUID(),title:doc.title+" (نسخة مستعادة)",updatedAt:new Date().toISOString()}));
  const db = await openDb();
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction(STORE,"readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("تم إلغاء استعادة الدفعة"));
      try {
        const store = tx.objectStore(STORE);
        for (const copy of copies) store.add(copy);
      } catch (error) {
        try { tx.abort(); } catch { /* already aborted */ }
        reject(error);
      }
    });
    return copies.length;
  } finally { db.close(); }
}
