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

## Recovery & Stability Studio 1.3 — library backup / safe restore

- Recovery center can export a versioned `.mathbackup` archive using only readonly
  transactions, even when the editor cannot load. The normal library also offers
  backup after flushing pending current-document changes.
- The archive includes saved documents, journals, migration backups and unknown
  JSON records, with original local image bytes (plus available previews) keyed
  by asset ID. The active pointer is intentionally excluded. No settings,
  custom templates, unreferenced image assets or other origins are included.
- SHA-256 verifies the exact payload against accidental corruption, not authenticity.
  Archive files contain private material in plain text; keep them in a trusted location.
- Bounds: 500 records, 64 MiB archive, 32 MiB per restorable MathDoc. Unsupported
  structured-clone values or oversized archives fail explicitly, never truncate.
  Missing local assets are listed in the archive; affected documents are excluded
  from automated restore rather than silently dropping images.
- Normal-library restore first checks the file and previews eligible/excluded
  records. Legacy schemas 1/2, future or invalid records remain in the original
  archive for manual recovery. The user must explicitly confirm eligible copies.
- Eligible records are validated against the editor schema with supplied-content
  preservation. Original images are embedded as data URLs, avoiding writes to
  the separate asset store. One IndexedDB transaction uses add (not put) with
  new UUIDs and a restored-title suffix. Any failure aborts the whole batch;
  neither the active pointer, source records, nor original image assets are touched.
- A single readonly document transaction captures the stored records; assets are
  read separately (normal image IDs are immutable). Save/close other editing tabs
  before backup to capture their latest edits. Unsaved work on other devices is
  not included. No automatic storage migrations or recovery writes in safe mode.
- The startup browser suite checks checksum rejection, cancel, injected failure
  after the first queued add, complete rollback, successful non-overwriting batch,
  original-image preservation and earlier recovery regressions in both engines.

## Recovery & Stability Studio 1.4 — stress acceptance and bounded image import

- Imported portable images are localized sequentially, so the decoder, preview
  canvas and asset write for one image complete before the next begins.
  Identical image data URLs in the same import reuse one immutable original
  asset ID; placement/size/crop attributes remain independent per node.
  No existing assets are deleted. A failed import can still leave unreferenced
  new assets, as before; automatic garbage collection is not introduced.
- The raster exporter indexes each sheet's equation nodes once rather than
  repeating a DOM query for every equation.
- `stressStudio.e2e.cjs` tests built production assets, in disposable browser
  contexts, at 10, 50, 100 and 200 explicit A4 pages. Each page has Arabic text,
  a unique equation and every tenth page contains an original image. It checks
  image deduplication and original bytes, document persistence, editing and
  autosave, reload, all-page preview order, injected storage failure at 50
  pages, cancellation at 200 pages, and PDF count/physical page size. It uses
  full 10/50-page PDFs at 150 DPI and the last three pages at 100/200; this is
  **not** proof of full 200-page high-DPI export or visual print fidelity.
- A JSON artifact per size/engine records import, autosave, reload, preview and
  PDF duration, file bytes, and sampled Chromium **JavaScript heap only**.
  WebKit reports null heap rather than an invented number. These are observations
  on the CI host, not device memory or latency guarantees. A failing assertion
  fails the workflow; thresholds are generous liveness bounds, not speed SLAs.
- Both browser engines use a 1080x810 touch viewport. Before release on an actual
  iPad, export a personal MathDoc backup, open a fresh synthetic test document,
  repeat 10/50/100-page editing and export in Safari (including 300 DPI with a
  short range), background and reopen the app after the saved indicator, verify
  page count and original images, and test cancellation. Record iPad model,
  OS version, observed times, visual PDF quality and any OS termination.
  Do not clear website data or use irreplaceable original documents for testing.
