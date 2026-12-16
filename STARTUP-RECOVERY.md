# Recovery & Stability Studio 1.1

Based on alpha.7, with the deployment safeguards from draft PR #29 reapplied.
The HTML startup shell is independent of React, MathLive, editor CSS and IndexedDB.
It tracks HTML, application module, React render, library read, active restore,
and editor readiness. After 30 seconds it offers recovery without declaring a
slow startup a fatal failure. A successful late startup dismisses that warning.

Explicit diagnostic-only mode: add `?mp-recovery=1` to the app URL.
This mode deliberately does not load the editor, register/update the service worker,
or open IndexedDB. It does not edit documents, export documents, or repair the cache;
those belong to later recovery work. The JSON report is generated locally and includes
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
