// Deliberately independent of the editor, MathLive, normal storage and migrations.
// All transactions are readonly. Opening a nonexistent database aborts its
// initial versionchange transaction, so recovery never creates a database.
const DOC_DB = "mathpress-local";
const ASSET_DB = "mathpress-assets";
const DOC_STORE = "documents";
const ASSET_STORE = "images";
const ACTIVE = "\u0000mathpress-active";
const ASSET = /^mathpress-asset:[\da-f-]{36}$/i;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]);
const MAX_PORTABLE_BYTES = 32 * 1024 * 1024;
const MAX_RAW_BYTES = 64 * 1024 * 1024;
type RecordObject = Record<string, unknown>;
export type RecoveryKind = "document" | "draft" | "backup" | "unknown";
export type RecoveryItem = { key: IDBValidKey; kind: RecoveryKind; title: string; version?: number; date?: string };
export class RecoveryError extends Error {
  constructor(readonly code: "unavailable" | "blocked" | "timeout" | "schema" | "missing" | "unsupported" | "oversize" | "asset") { super(code); }
}
const obj = (value: unknown): RecordObject | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as RecordObject : undefined;

function openExisting(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    let settled = false, absent = false;
    const finish = (value: IDBDatabase | null, error?: RecoveryError) => {
      if (settled) { value?.close(); return; }
      settled = true;
      clearTimeout(timer);
      if (error) reject(error); else resolve(value);
    };
    const timer = setTimeout(() => finish(null, new RecoveryError("timeout")), 8000);
    try {
      const request = indexedDB.open(name); // no version argument; never upgrade an existing schema
      request.onupgradeneeded = () => {
        absent = true;
        request.transaction?.abort();
      };
      request.onblocked = () => finish(null, new RecoveryError("blocked"));
      request.onerror = () => finish(null, absent ? undefined : new RecoveryError("unavailable"));
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        finish(request.result);
      };
    } catch { finish(null, new RecoveryError("unavailable")); }
  });
}

async function read<T>(name: string, storeName: string, empty: T,
  start: (store: IDBObjectStore, set: (value: T) => void) => void): Promise<T> {
  const db = await openExisting(name);
  if (!db) return empty;
  try {
    if (!db.objectStoreNames.contains(storeName)) throw new RecoveryError("schema");
    return await new Promise<T>((resolve, reject) => {
      let result = empty;
      const tx = db.transaction(storeName, "readonly");
      const timer = setTimeout(() => {
        try { tx.abort(); } catch { /* already completed */ }
        reject(new RecoveryError("timeout"));
      }, 8000);
      tx.oncomplete = () => { clearTimeout(timer); resolve(result); };
      tx.onabort = () => { clearTimeout(timer); reject(new RecoveryError("unavailable")); };
      try {
        start(tx.objectStore(storeName), value => { result = value; });
      } catch {
        clearTimeout(timer);
        try { tx.abort(); } catch { /* already completed */ }
        reject(new RecoveryError("unavailable"));
      }
    });
  } finally { db.close(); }
}

function describe(key: IDBValidKey, raw: unknown): RecoveryItem | null {
  if (key === ACTIVE) return null;
  const record = obj(raw);
  const kind: RecoveryKind = record?.format === "mathpress" ? "document"
    : record?.format === "mathpress-recovery" ? "draft"
    : record?.format === "mathpress-migration-backup" ? "backup" : "unknown";
  const source = obj(kind === "draft" ? record?.document : kind === "backup" ? record?.original : raw);
  return { key, kind, title: typeof source?.title === "string" ? source.title.slice(0, 200) : "سجل بلا عنوان",
    ...(typeof source?.schemaVersion === "number" ? {version: source.schemaVersion} : {}),
    ...(typeof source?.updatedAt === "string" ? {date: source.updatedAt.slice(0, 40)} : {}) };
}

export async function listRecovery(): Promise<RecoveryItem[]> {
  const items: RecoveryItem[] = [];
  return read(DOC_DB, DOC_STORE, items, (store, set) => {
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) { set(items); return; }
      const item = describe(cursor.primaryKey, cursor.value);
      if (item) items.push(item);
      cursor.continue();
    };
  });
}
function getRecord(key: IDBValidKey): Promise<unknown> {
  return read<unknown>(DOC_DB, DOC_STORE, undefined, (store, set) => {
    const request = store.get(key);
    request.onsuccess = () => set(request.result);
  });
}

function sourceOf(raw: unknown): unknown {
  const record = obj(raw);
  if (record?.format === "mathpress-recovery") return record.document;
  if (record?.format === "mathpress-migration-backup") return record.original;
  return raw;
}

function imageNodes(value: unknown, found: RecordObject[] = [], depth = 0): RecordObject[] {
  if (depth > 128) throw new RecoveryError("unsupported");
  const node = obj(value);
  if (!node) return found;
  const attrs = obj(node.attrs);
  if (node.type === "image" && typeof attrs?.src === "string" && ASSET.test(attrs.src)) found.push(attrs);
  if (Array.isArray(node.content)) for (const child of node.content) imageNodes(child, found, depth + 1);
  return found;
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new RecoveryError("asset"));
    reader.readAsDataURL(blob);
  });
}

type PortableAsset = { original: string; preview?: string; width?: number };
async function getAsset(id: string, includePreview: boolean): Promise<PortableAsset | null> {
  const value = await read<unknown>(ASSET_DB, ASSET_STORE, undefined, (store, set) => {
    const req = store.get(id);
    req.onsuccess = () => set(req.result);
  });
  if (value instanceof Blob && TYPES.has(value.type)) return { original: await dataUrl(value) };
  const asset = obj(value);
  if (!(asset?.bytes instanceof ArrayBuffer) || typeof asset.type !== "string" || !TYPES.has(asset.type)) return null;
  return { original: await dataUrl(new Blob([asset.bytes], { type: asset.type })),
    ...(includePreview && asset.preview instanceof ArrayBuffer ? {preview: await dataUrl(new Blob([asset.preview], {type:"image/webp"}))} : {}),
    ...(typeof asset.width === "number" ? {width: asset.width} : {}) };
}

// Preserve known JSON records exactly (unknown structured-clone values are
// rejected rather than silently turned into empty objects).
function stringify(value: unknown): string {
  const ancestors = new Set<object>();
  function validate(entry: unknown, depth: number) {
    if (depth > 128) throw new RecoveryError("unsupported");
    if (entry == null || typeof entry === "string" || typeof entry === "boolean" ||
        (typeof entry === "number" && Number.isFinite(entry))) return;
    if (typeof entry !== "object" || ancestors.has(entry)) throw new RecoveryError("unsupported");
    const array = Array.isArray(entry);
    if (!array && Object.getPrototypeOf(entry) !== Object.prototype && Object.getPrototypeOf(entry) !== null)
      throw new RecoveryError("unsupported");
    ancestors.add(entry);
    if (array) {
      for (let i = 0; i < entry.length; i++) {
        if (!Object.hasOwn(entry, i) || entry[i] === undefined) throw new RecoveryError("unsupported");
        validate(entry[i], depth + 1);
      }
    } else {
      // Optional undefined object fields are omitted by the normal MathDoc JSON format.
      for (const child of Object.values(entry)) if (child !== undefined) validate(child, depth + 1);
    }
    ancestors.delete(entry);
  }
  validate(value, 0);
  return JSON.stringify(value, null, 2);
}

function cleanNullableExportFields(node: unknown) {
  const record = obj(node);
  if (!record) return;
  const attrs = obj(record.attrs);
  const fields = record.type === "image" ? ["widthMm","rotation","opacity","border","align","crop","cropTop","cropRight","cropBottom","cropLeft","caption"]
    : record.type === "educationBlock" ? ["frame","font","size","exampleNumber","surface","shadow"]
    : record.type === "tableCell" || record.type === "tableHeader" ? ["fill","borderInk","cellAlign"] : [];
  if (attrs) for (const field of fields) if (attrs[field] == null) delete attrs[field];
  if (Array.isArray(record.content)) for (const child of record.content) cleanNullableExportFields(child);
}

export async function exportRecovery(key: IDBValidKey, rawMode: boolean): Promise<{blob: Blob; missing: number}> {
  if (key === ACTIVE) throw new RecoveryError("unsupported");
  const raw = await getRecord(key);
  if (raw === undefined) throw new RecoveryError("missing");
  const source = obj(sourceOf(raw));
  if (!rawMode && (source?.format !== "mathpress" || typeof source.id !== "string" || typeof source.title !== "string" ||
    ![1,2,3,4,5,6].includes(Number(source.schemaVersion)))) throw new RecoveryError("unsupported");
  // IDB returns a detached clone. These modifications cannot touch stored data.
  const nodes = imageNodes(source?.content);
  if (!rawMode && nodes.length && Number(source?.schemaVersion) < 5) throw new RecoveryError("unsupported");
  const assets: Record<string, PortableAsset> = Object.create(null);
  const missing: string[] = [];
  let assetBytes = 0;
  for (const id of new Set(nodes.map(node => String(node.src)))) {
    let asset: PortableAsset | null = null;
    try { asset = await getAsset(id, rawMode); } catch { /* explicit missing asset, never silently replaced */ }
    if (!asset) { missing.push(id); continue; }
    assetBytes += asset.original.length + (asset.preview?.length ?? 0);
    if (assetBytes > (rawMode ? MAX_RAW_BYTES : MAX_PORTABLE_BYTES)) throw new RecoveryError("oversize");
    assets[id] = asset;
  }
  if (!rawMode && missing.length) throw new RecoveryError("asset");
  if (!rawMode) {
    for (const node of nodes) node.src = assets[String(node.src)].original;
    cleanNullableExportFields(source?.content);
  }
  const payload = rawMode ? { format: "mathpress-recovery-record", version: 1, record: raw, assets, missingAssets: missing } : source;
  const blob = new Blob([stringify(payload)], {type: "application/json;charset=utf-8"});
  if (blob.size > (rawMode ? MAX_RAW_BYTES : MAX_PORTABLE_BYTES)) throw new RecoveryError("oversize");
  return {blob, missing: missing.length};
}
