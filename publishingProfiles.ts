import { createDocument, parseDocument, protectEducationalDocument } from "./document";
import type { MathPressDocument } from "./types";

const keys = ["page", "headerText", "footerText", "showPageNumbers", "background", "watermark",
  "pageFrame", "pageFurniture", "creativeDesign", "publishingIdentity", "numberingStart", "educationalStyles"] as const;
export type PublishingSettings = Pick<MathPressDocument, typeof keys[number]>;
export type PublishingProfile = { id: string; name: string; settings: PublishingSettings };
export function publishingSettings(doc: MathPressDocument): PublishingSettings {
  return Object.fromEntries(keys.map(key => [key, doc[key]])) as PublishingSettings;
}

export function readPublishingProfile(raw: unknown): PublishingProfile | undefined {
  if (!raw || typeof raw !== "object") return;
  const entry = raw as Partial<PublishingProfile>;
  const name = typeof entry.name === "string" ? entry.name.trim() : "";
  if (!name || name.length > 80 || !entry.settings || typeof entry.settings !== "object") return;
  const settings = Object.fromEntries(keys.filter(key => Object.hasOwn(entry.settings!, key)).map(key => [key, entry.settings![key]]));
  const doc = parseDocument({ ...createDocument(name), ...settings, schemaVersion: 6 });
  if (!doc || (settings.background != null && !doc.background)) return;
  const validated = publishingSettings(protectEducationalDocument(doc));
  return { id: typeof entry.id === "string" && entry.id.length <= 80 ? entry.id : crypto.randomUUID(), name, settings: validated };
}

async function storage<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("mathpress-publishing", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("identities", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("identities", mode);
      const request = operation(tx.objectStore("identities"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export const listPublishingProfiles = async () =>
  (await storage("readonly", store => store.getAll())).map(readPublishingProfile).filter((p): p is PublishingProfile => !!p);
export const storePublishingProfile = (profile: PublishingProfile) => storage("readwrite", store => store.put(profile));
export const deletePublishingProfile = (id: string) => storage("readwrite", store => store.delete(id));
