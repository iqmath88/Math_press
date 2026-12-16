# Recovery & Stability Studio 1.1

Based on alpha.7, with the deployment safeguards from draft PR #29 reapplied.
The HTML startup shell is independent of React, MathLive, editor CSS and IndexedDB.
It tracks HTML, application module, React render, library read, active restore,
and editor readiness. After 30 seconds it offers recovery without declaring a
slow startup a fatal failure. A successful late startup dismisses that warning.

Explicit diagnostic-only mode: add `?mp-recovery=1` to the app URL.
In 1.1 this mode deliberately did not load the editor, register/update the service worker,
or open IndexedDB. In 1.2 this is still the default; the user can explicitly open the
independent, read-only center described below. The JSON report is generated locally and includes
only bounded stage codes, elapsed times, build metadata when available, and boolean
environment indicators. No raw exceptions, URLs, document titles/contents, or identifiers.
Normal restart is explicit; there is no automatic retry, reset, cache purge, or DB deletion.

No changes to storage.ts, the DB schema, document migration, autosave logic or image storage.
The runtime boundary handles render errors; arbitrary background errors after successful
startup are not treated as startup failures. A browser/process crash or an old cached
HTML entry that predates this recovery shell cannot be diagnosed by this feature.

Verification:
- `npm run build`, `npm test`.
- Production preview: `node startup.e2e.cjs chromium` and `node startup.e2e.cjs webkit`.
- Existing recovery E2E exercises autosave, drafts and conflicts; CI also runs PWA upgrades.
- Do not merge or release until the draft PR checks and device smoke test pass.


# Recovery & Stability Studio 1.2 — Advanced Recovery Center

In the diagnostic-only page, choose **فتح مركز الاسترداد**. Its tiny lazy-loaded
module depends neither on React nor on MathLive, the editor, normal storage,
or the document migration engine. It does not open IndexedDB before the
explicit click. It opens existing databases without specifying a version;
it aborts initial creation of an absent database and uses only readonly
transactions. There is no delete, reset, migration, overwrite or cache purge.

- Browse and search saved documents, recovery journals, migration backups,
  and unknown/future JSON records. Metadata only is retained in the list;
  each export rereads the chosen record.
- Download individual supported MathDoc 1–6 records (drafts and pre-migration
  copies included). Original local image bytes are embedded as data URLs.
  The normal importer validates them on opening and creates a new document ID;
  center export does not restore directly into the database.
- Download individual raw `.mathrecovery.json` records, with the original
  stored wrapper, referenced local original/preview images, and explicit
  missing-asset IDs. This file is for manual recovery, not a directly
  importable MathDoc. No external image URL is fetched. Unsupported
  non-JSON structured-clone records are not silently converted.
- If a local original image cannot be read, portable export fails rather than
  exporting a broken MathDoc. Raw export reports the unresolved reference.
- Size limits: 32 MiB portable, 64 MiB raw, without truncation. Individual
  exports only; whole-library export and automated raw recovery are deferred.
- Existing databases are kept intact. An unavailable, blocked, unfamiliar or
  slow database returns a clear status; no repairs are attempted.
- Diagnostic reports remain separate from user-requested document downloads
  and contain no document titles or contents.

Verification: startup E2E on Chromium and WebKit now verifies center loading
while the editor asset is unavailable, no write/schema operations, record
and image equality, complete MathDoc draft and raw exports, missing images,
future schemas, empty profile, and import as a distinct copy. The existing
recovery E2E and offline upgrade checks are retained.
