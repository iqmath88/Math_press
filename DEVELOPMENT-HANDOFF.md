# Current handoff — v0.9.0-alpha.5 preview candidate

Verified pre-release baseline [`4a8abfb`](https://github.com/iqmath88/Math_press/commit/4a8abfb8a764ffaed0c451d3b4332a6db526e426): [CI 47905228171](https://github.com/iqmath88/Math_press/actions/runs/47905228171) and [CI 47905160466](https://github.com/iqmath88/Math_press/actions/runs/47905160466) completed successfully. Vercel reported success for that baseline; in-app identity of the new candidate is not yet verified.

- Package and lockfile version are advanced together; no application logic, schema, dependency or storage change in this release commit.
- Shared DesignWorkspace, DesignInspector, layer and group commands, chapter publication profiles and configurable printed lesson index complete the scoped automated feature gates. Native cover-only tools remain available in their adapter; common storage or renderer replacement is not a gate.
- MathDoc 16 maximum and MathPage 2 remain unchanged. The prior CI includes Chromium/WebKit and upgrade checks. The release commit needs its own CI result.
- Keep PR #22 draft, PR #20 and #21 independent, and do not merge or publish production. Verify build identity and perform physical iPad approval, including sidebar scrolling, touch group handles, offline reopen and 600 DPI PDF. The reported blank pages have no reproducible source fixture yet.
- Next independent phase after preview acceptance: benchmark identical flow and hybrid 10/50/100/200-page fixtures at 300 DPI, repeated median/P95, end-to-end timing, peak memory and size. No performance gain is claimed.

The following sections are historical checkpoints, not current open gates.

## Editable covers and covered PDF export

- Previous RC.7 SHA 3fd9095 failed the WebKit visual box check after padding. The update explicitly preserves NodeSelection on geometry commits. Keep the original acceptance test and check its result on the latest SHA.
- Cover assets and layer state are now portable in standalone .mathcover and attached MathDoc 11 files. Older PNG-only covers still render. Chromium verifies import and reopening in an isolated browser context plus a two-page covered PDF.
- Print Edition embeds the cover before body pages in one pdf-lib instance. See PERFORMANCE-PROFILING.md for the 10-page run and its limits. The binding to an editable cover does not yet add chapter covers or other physical sizes.
- PR #20 stays independent. Do not merge or publish before approval and actual iPad Pro testing.

## Visual box geometry and print preflight

- Baseline caeddc3 passed CI 47295789523. This follow-up preserves width-only MathDoc 9 and adds MathDoc 10 only for the new minimum-height, title-size, numbering-size and stripe-width properties.
- Adjacent boxes in the same container can be moved with pointer or keyboard. Chromium automated coverage includes dragging, undo, import and print. The 23-kind catalogue renders in three A4 modes using boxCatalog.e2e.cjs.
- The first new print advisories cover blank page bodies, estimated low image DPI and cover/body size differences. They do not block export. Full Preflight, editable project covers, PDF benchmarks, and physical iPad remain open.

## Creative & Publishing Engine — Visual Box Studio

- The accepted baseline was b36c791 with full CI 47291819580. Keep RC.6 independent at c19700c and PR #21 in draft.
- Width and padding now have contextual handles. Custom width is saved as 40–100% of the containing block and requires MathDoc 9. Past documents keep their existing version rules. The renderer and saved-style gallery use the persisted values.
- Run visualBox.e2e.cjs in Chromium and WebKit, then keep the full workflow gate. See PRODUCT-AUDIT.md for open phases.

## Professional 1.0 — compact ribbon and command follow-up

- Keep RC.6 at c19700c. On RC.7, CI run 47284343342 stopped at compactStudio WebKit with 111 CSS px in landscape. The follow-up scopes scrollbar-gutter suppression and select box normalization to coarse-pointer compact landscape. Diagnostics include the tab list client height, scroll extent and control dimensions. The 110 px assertion remains, and tab controls are checked for a 44 px minimum in both axes.
- The command registry now covers equation, table, image, graph and page-break insertion and Undo/Redo. The quick-command test exercises Undo from search and Redo from the toolbar against the same edit.
- PRODUCT-AUDIT.md tracks pending Professional 1.0 work. Check the latest PR #21 CI before the device gate.

## Professional 1.0 checkpoint — RC.7

- RC.6 remains independent in PR #20. RC.7 recovery commit 38292e3 changes the future-import fixture from the now-supported MathDoc 8 to the shared maximum + 1. The previous WebKit run reached that fixture after passing frame resize and continuous-column PDF checks.
- RC.7 introduces workspace entry points in the existing ribbon and a shared registry for six file, page and PDF commands. The editor and document are shared across workspaces. See PRODUCT-AUDIT.md for the acceptance matrix.
- Device acceptance, full command consolidation, measured iPad layout limits and the remaining visual editing scope stay open. Monitor the latest PR #21 checks and verify the Vercel build for that SHA before requesting device acceptance.

## Visual Studio WebKit recovery

Both reference CI runs failed the same height check after the south-handle drag. Their logs do not include pointer or hit-test telemetry. The recovery removes CSS zoom from the gesture surface, uses a physical viewport footprint plus a top-left scale transform, and processes final pointer-up coordinates before committing. The original height threshold remains. An explicit browser hit test now verifies the requested grip before sending pointer events.

RC.7 adds a divider for selected, side-by-side, two-column layouts. The drag and arrow keys choose the closest of the five existing printable ratios. Cancel clears the guide without changing the document; accepted movement is an undoable transaction.

## Visual Design Studio 3.0 — staged rollout

RC.6 interface cleanup remains in PR #20. RC.7 adds visual controls for existing four page margins in a separate development branch. See [the workspace acceptance matrix](VISUAL-WORKSPACE-ACCEPTANCE.md).

## Visual Page Frame Designer — RC.6 (PR #20)

- Select page furniture directly in the zoomable sheet and move or resize it with Pointer Events. A complete gesture is one undo step, and pointer cancellation discards the preview update. Placement is relative to the reserved page band and shared by editing, print and PDF.
- The visual-placement preset is explicit in MathDoc so older readers do not silently discard positions. Existing academic templates remain valid.
- Remaining: automatic expansion of reserved bands, equal-spacing guides, fully editable ornaments and physical Safari/iPad Pro validation. Visual guide and collision checks are within each band.

## Publishing recovery — PR #20

- Synchronize the academic-frame reload test with the IndexedDB save acknowledgement and verify reimport independently.
- Academic page bands support document title, page index, page count, distinct logos and offline QR generation. Added local recent and favorite color swatches and four licensed font families.
- The list PDF regression includes a nested solution block inside a column in addition to the multipage list.
- Use [PUBLISHING-ACCEPTANCE.md](PUBLISHING-ACCEPTANCE.md) for the outstanding section, device, deployment and visual checks.

## Premium Academic Page Frame Studio 1.0 — RC.6 development

- Open إطارات الصفحات from تصميم. Choose each band independently, edit the colors and geometry, and apply to all body pages or a selected scope. The rounded reference capsule uses a zero-width border.
- Frame settings share the existing page furniture, typography and publishing identity storage. The academic preset is explicit so older readers reject unsupported designs. Existing documents retain their selected design.
- The color menu supports color swatches and HEX/RGB entry. Existing publishing profiles store and exchange reusable page designs. Controlled scope covers first, odd, even and contiguous body-page ranges.
- Remaining: dynamic metadata/QR/logo fields, chapter scopes, recent and favorite colors, the expanded font catalog, full cross-paper/DPI acceptance and a physical iPad review. The preview's teaching content is illustrative; the exported catalog uses editable MathDoc content from the actual app.

## Professional Publishing Studio 1.0 — list and page design checkpoint (RC.6, PR #20)

- html2canvas 1.4.1 renders an outside list marker at the physical left of its item. The raster export now stages list markers as ordinary, positioned text on the correct side after pagination. Native browser markers remain in the editor and HTML print preview.
- When a direct list in an educational box spans several pages, the print paginator splits it between items and carries the ordered-list start into each fragment. An oversized individual item inside a box and lists inside an oversized column still require follow-up.
- The regression test renders the resulting PDF to pixels and checks both marker gutters. It also checks numbering across an 80-item list inside a box and emits a MathDoc, preview screenshot and PDF through the existing CI artifact.
- The page-design dialog includes 24 header and 24 footer layouts, independently selectable. The same renderer/styles provide gallery and print previews. The legacy eight paired templates are still available. New templates support independent numbering formats, a prefix and first-page number suppression.
- Each existing text zone and the number field can use an independent family, size, color, and weight with the new designs. IBM Plex Sans Arabic and Source Serif 4 ship as local font assets with their SIL OFL 1.1 notices. The existing PWA precache includes their subsets; the editor loads font faces when needed for text.
- The paired preset identifier is stored in the existing furniture field. A reader that cannot parse the preset rejects the import, so it cannot silently strip the paired styles. The legacy defaults remain readable.
- The publishing reference generator produces five editable MathDoc and matching A4 PDF samples from the illustrated related-rates lesson. Look for `publishing-*.mathdoc` and `publishing-*.pdf` in the print-compatibility artifact.
- Continue with editable multi-element zones, dynamic fields, section and parity overrides, per-section numbering and cover exclusions, reusable typography styles, custom-font import, broader visual QA and large-document performance measurement. Physical iPad acceptance remains separate.

# MathPress v0.8.0-alpha.1 — Advanced Glass Document Studio

Branch: `feature/v0.8.0-advanced-glass-document-studio`. The exact base is `884bd684a1e9076404db13b413d86ef9aea6e760` from PR #15. Use the current branch head as the continuation point.

## Implemented in the first increment

- Academic glass defaults for educational boxes, with restrained rounding and gradients. Existing explicit frames, colors, and identities remain usable.
- Text and raster watermarks, with color, opacity, size, rotation, position, parity/first-page targeting and optional repetition. The watermark is independent of pagination and never intercepts editing.
- A second text zone for the header and footer, optional separator rules, a starting number and Arabic digits in editing and print.
- Touch-accessible image reordering alongside the existing figure controls.
- MathDoc 6 for page studio attributes. MathDoc 3–5 continue to load. Older readers reject version 6, and malformed watermark/page settings are rejected before the active document is replaced.

## Work remaining

- Stable text wrapping and layering, direct manipulation handles, section-specific page furniture, rich headers, print presets and the rest of the advanced layout requirements.
- Geometry library expansion, editable angle measurements, advanced tables, rulers and text boxes.
- Full design audit, browser gate, performance comparison, and physical iPad and Windows validation. Test images, math focus and undo/redo, multiple paper sizes, offline restore and print parity.
- Full acceptance pack, including all visual cases and recordings from the task prompt.

## Verification and continuation

Use the Node version in `.nvmrc`. Run `npm ci`, `npm test`, then `npm run build`. Browser stories use `creative.e2e.cjs`, `studio.e2e.cjs`, and the repository workflow. Preview artifacts are attached to Actions; keep the PR draft and production deployment gated on main.

## Verified checkpoint

Code checkpoint `d7976e6c2b405b55e024777e49fc3c6ef640d277`. Files of interest are `watermark.ts`, `WatermarkSettings.tsx`, `pageFurniture.ts`, `PageSettingsDialog.tsx`, `Pagination.ts`, `PrintPagination.ts`, `PrintPreview.tsx` and `pageStudio.e2e.cjs`.

- Local production build and 127 unit tests passed. Chromium passed both page studio and Creative Studio, including iPad emulation. The latter test pins the gallery to match the current dock behavior.
- The Chromium PWA upgrade from v0.6.1-rc.2 preserved existing IndexedDB data. Text and logo PDFs were generated. Text watermark configuration round-trips in the MathDoc 6 browser test.
- Each performance row used 20 measured Chromium rounds. P95 elapsed time for closing the smart-math delimiter, v0.6.1-rc.2 → alpha.1: 1 page 27.37 → 34.82 ms, 10 pages 28.57 → 55.42 ms, 50 pages 51.32 → 68.98 ms, 100 pages 72.64 → 94.78 ms. The older-reference gate remains open. Against the exact parent 884bd68 at 10 pages, the median was 26.64 → 27.43 ms and P95 was 43.98 → 41.87 ms. This measures delimiter conversion, not interactive MathLive exit.
- [Draft PR #16](https://github.com/iqmath88/Math_press/pull/16), [CI for the code checkpoint](https://github.com/iqmath88/Math_press/actions/runs/46133567345) and [Vercel preview build](https://vercel.com/iqmath88s-projects/math-press/Vi1qKbPA4nv3eqGyD74UHutqUZvA).

Continue with the failing CI step if present. Then measure comparable existing workflows before introducing wrapping and layers. Implement and validate these together so they cannot introduce editor/print page disagreements. A document supports one selected watermark, text or image. Section-specific and simultaneous marks are deferred.

## Alpha.2 increment

- Glass box surface strength and optional shadows, solid print fallback, and optional grayscale print. The existing six identities remain available.
- Text center zones for header and footer. The existing leading/trailing zones and numbering still apply.
- Separate cell merge/split controls and saved cell colors and alignment.
- Text and image watermark backups exercised via the Page Studio browser scenario. The same scenario creates the 23-box PDF catalog and a table PDF when Chromium artifacts are enabled.
- The floating geometry experiment is isolated under `experiments/`. See [architecture](FLOATING-ELEMENTS-ARCHITECTURE.md) for anchor and layout decisions.

Still open: richer page chrome and presets, width controls in the table UI, full visual identity audit, direct float integration, WebKit completion and the performance gate.

## Alpha.3 performance increment

Previously green Alpha.2 CI: https://github.com/iqmath88/Math_press/actions/runs/46134384376. Alpha.3 preserves equivalent mapped pagination widgets and skips toolbar refresh on metadata-only transactions. See [profiling and benchmark evidence](PERFORMANCE-PROFILING.md). The 15% gate remains blocked; continue P0 before expanding publishing features. The isolated floating model remains outside the editor.

## Alpha.4 print increment

The branch remains `feature/v0.8.0-advanced-glass-document-studio`, PR #16. Baseline code: `d02cff6d85e65d83128ca4a7c982aeec6e2cae92`. See [print engine notes](PRINT-ENGINE.md) for browser printing, sheet geometry, and independent PDF options.

- Print uses millimetre page sizes and a shared subpixel allowance for PDF and preview, with no separate minimum-height wrapper. Normal sheets and their footers stay together. Overflow remains visible and is reported.
- Letter and Legal work alongside A4/A3/A5. They export using MathDoc 6. Print-only toggles for page furniture and watermark leave saved settings untouched.
- Local Chromium short actual-PDF test verifies one page, selectable numbering and absence of a URL in the extracted text. Emulated iPad Chromium print geometry passed in both orientations. The Apple PDF named in the brief was unavailable.
- Continue with WebKit CI, the real Safari print fixture, and the outstanding performance gate. The floating-element prototype remains isolated. Advanced publishing and teacher productivity tasks from the brief remain open.

The alpha.4 follow-up adds eight font-and-color presets for page furniture, with a settings preview and the same preset in print. The browser test checks the preset after saving and reopening MathDoc 6. Continue with custom furniture presets, distinct first/even/odd content, and the remaining publishing controls.

For the identical short A4 backup, the Chromium comparison produced one physical page before and after. The measured footer edge moves from 1121.98 to 1121.73 CSS px relative to the top. Both outputs retain the page marker. Separate physical PDF probes verified Letter at 612 × 792 pt and Legal at 612 × 1008 pt, one page each. See [performance](PERFORMANCE-PROFILING.md) for the remaining gate failure.

## Alpha.5 checkpoint

- Print sheet geometry, readiness checks, diagnostics, and synthetic short-media
  regression are in place. Retest the original Apple case with the same MathDoc
  and capture the print diagnostics, the native settings, and the resulting PDF.
- Image properties show inherited values without mutating document attrs. DPI
  uses the original pixel width and the rendered width, including auto sizing.
- Remaining gates include the full performance matrix and bottleneck attribution,
  native Safari and Windows checks, the offline PDF prototype, direct manipulation
  and workspace design work, and the remaining publishing and floating-element tasks.
- Keep preview-only delivery on PR #16.

The warm dollar-conversion run is recorded in PERFORMANCE-PROFILING.md. P95
exceeds the limit at 10, 50 and 200 pages. The trace confirms that the editor
pagination transaction reduction remains active. The remaining latency has not
been attributed to a specific component.

The next alpha.5 checkpoint narrows editor selection refreshes to actual box
or media context changes. Selecting an image no longer opens the box and
geometry controls unless the user expands the design toolbar. Explicitly
opening design still provides the shape picker. Run creative browser tests
when changing selection or inspector behavior. Investigate the remaining
MathLive/style cost separately. The 15% threshold is still an acceptance gate.

The media checkpoint adds a pointer resize handle for selected images and
shapes. The document width is committed once on pointer release as an isolated
Undo step. Existing width controls remain the keyboard-accessible path.
Physical iPad touch and rotation-handle work are still pending. The focused
performance rerun continues to fail the threshold at 10 and 50 pages.

### Safari conics recovery

The second Apple PDF was confirmed to have the 4-to-8 split, with right-edge
overflow and no usable build identifier. The watermark CSS override was
reproduced separately by the new print regression. The physical print wrappers
now start at the left edge independently of editor direction; the document keeps
RTL styling. See PRINT-ENGINE.md for scope and measurements. The new
safariRecovery.e2e.cjs generates the reference MathDoc and Chromium PDFs for
1, 4, 10, 50 and 100 pages and checks print-media geometry with WebKit in CI.
Keep the independent desktop PDF probe isolated and verify native print on an
Apple device with a recorded build ID before closing the issue.

### Alpha.6 P0 checkpoint

The independent PDF spike generated four-page fixture files with PDFKit,
pdf-lib and pdfmake and an offline one-page browser PDF Blob. None met the
logical Arabic extraction gate. The probe and CI samples are isolated from
the app. Read PRINT-ENGINE.md for versions and reproduction, then continue
with shaping clusters and explicit BiDi run layout. The version button opens
build diagnostics for the real-iPad check. The independent publisher,
workspace redesign, glass boxes and full performance gates remain open.

### Alpha.7 Print Edition and compact workspace

The isolated Print Edition probe uses HarfBuzz and Unicode BiDi to generate
vector PDF files with a synthetic conics fixture. It verifies counts for
1, 4, 10, 50, 100, and 200 pages. The accepted Print Edition gate is visual
fidelity of the actual reference MathDoc. Search and copy remain a separate
Professional Edition requirement. See PRINT-ENGINE.md for sample scope and
measurements. Next implement an adapter from actual print sheets, compare
reference output, and then build the PDF-blob preview and sharing UI.

The design entry moved to the quick toolbar; the dedicated row now mounts
only for explicit design or context. Tablet landscape uses a single-row
header and horizontally scrollable tabs. Box treatments changed only in the
screen editor and gallery and preserve custom surface controls. Full
workspace and box redesign, device validation, and the editor performance
gate remain open.

### Alpha.8 export integration checkpoint

Print preview offers an experimental raster PDF dialog. It reuses actual
MathDoc pagination, loads its renderer only on demand, and produces a PDF
Blob without the browser print API. The independent vector HarfBuzz prototype
remains isolated. Continue with vector integration, complete CSS and element
coverage, and native iPad testing before approval. See PRINT-ENGINE.md.

### Alpha.9 DPI and transformed image checkpoint

The independent exporter defaults to 300 DPI and renders all five requested
physical resolutions on desktop. The cropped/rotated reference and conics are
part of the browser regression. Physical dimensions are checked using PDF
image metadata. On devices over the per-page allocation budget the dialog
blocks explicitly. Continue with long real documents and peak memory,
real iPad testing, and the remaining Glass Studio, boxes and performance work.

The next checkpoint archives a ten-page teaching workbook (calculus and
conics) with real equations, boxed content, plots and an image. Chromium
downloads and inspects the integrated PDF and checks cancelled export
leaves all sheets in place. The sampled JavaScript heap and output
metrics are published with print-compatibility evidence. Next measure
50/100/200-page independent raster workloads and true device memory.

Extended 50/100/200-page samples completed on Chromium Linux at 300 DPI
using the ten-page workbook as repeated chapters. The 200-page rerun
required a longer preview wait and took 145.68 seconds to export.
PRINT-ENGINE.md records timing, files and sampled memory separately from
iPad/real Safari acceptance. The 23-box redesign and editor performance
comparison remain pending.

### Alpha.10 tiled PDF checkpoint

High DPI and pages over the single-buffer limit use overlapping tiles embedded
directly in one PDF sheet. The lower-DPI A4 path is preserved. A six-page
calculus MathDoc exported in Chromium with the Apple tablet budget selected:
210 image tiles at 600 DPI, 4,893,364 bytes, 32.58 s, largest observed canvas
1,343,544 pixels. Keep this tolerance and compare with actual iPad hardware.
Next optimize repeated tile rendering and encoded memory, then validate the
workspace and box redesign. The physical-device and performance gates are open.

Alpha.10 follow-up adds clip overdraw to address observed seams in Poppler,
device-memory-informed tile edges, JPEG deduplication, and temporary cropped
image Blob URLs. The export dialog shows the active page, and the test
cancels a tiled job without losing the six sheets. The vector path remains
isolated. Next validate native Files/share/print on the preview with the
six-page sample, rerun the 50/100/200 timing and peak memory comparisons
under controlled conditions, then finish the premium workspace and 23 boxes.
The stable rollback reference remains main at 9f978463d9a4b7cf2d76f848bc7ee6ca4313c872.

A workspace checkpoint docks document properties beside the paper and bounds
the panel's independent scrolling. Chromium verifies panel and stage do not
overlap in either tablet orientation, while landscape header + tabs remains
101 CSS px. The full premium workspace and educational boxes remain open.
The 50/100/200 desktop reruns and their limitations are in PRINT-ENGINE.md.

### Alpha.11 academic catalog and raster profiling checkpoint

The user reports exporting and saving a six-page 600-DPI PDF on real iPad
with alpha.10. This is a user-confirmed real-device export and save, not
confirmation of paper printing, long workloads, or the alpha.11 build.
The alpha.11 regression still produces 210 tiles under the simulated budget.

The raster path skips duplicate linked stylesheets in its cloned document,
re-injects the serialized styles, and caches bounded MathLive static markup
within one job. The browser workbook test records prepare, paint, encode,
and serialize timings in its artifact. The 23 academic markers and group
header styles apply to both the library and exported blocks. Catalog samples
use MathPress's independent PDF export in color, gray, and economy. Graph
numeric direction and vertex label offsets were adjusted. More sophisticated
template variants, full inspector/Glass redesign, and the editing performance,
long export and real-device paper print gates remain open.

The chapter-cover and answer-model templates use existing MathDoc node
types. The app information dialog identifies independent raster Print
Edition. Continue timing large PDF workloads separately from preview
preparation, then profile equation editing against v0.6.1-rc.2.

Single Chromium 300-DPI runs exported 50, 100 and 200 pages successfully.
See the timing breakdown and limits in PRINT-ENGINE.md. The 100-page run
overlapped template QA and requires a clean controlled rerun for comparison.
Next isolate repeated html2canvas parsing/painting and measure equation
editing before considering release. Verify the catalog and both templates
on iPad, then test exporting, saving and printing the six-page sample.

Fresh 20-round Chromium comparisons against v0.6.1-rc.2 put equation
conversion P95 above the 15% limit at both 10 and 50 pages. See
PERFORMANCE-PROFILING.md. Prioritize profiling the 50-page conversion
tail separately from the PDF paint path before release.

### Alpha.12 conversion profiling and bounded readback

Pagination reuses a single DOM traversal for observer registration and
measurement, with full refresh for geometry changes retained. A 100-page
inspector/edit/history regression guards MathLive identity. Three same-host
Chromium comparisons and the trace are summarized in PERFORMANCE-PROFILING.md:
10 pages remain above the 15% gate. The alpha.11 PDF path is retained;
grayscale readback is now bounded in 128-row bands. Next isolate
MathLive/style dispatch cost in small documents and time real existing
equation editing. Revalidate six-page 600 DPI save and paper print on
the device, long export speed, and any remaining design gates before release.

The portable conversion benchmark records 20 samples at each of 10, 50
and 100 pages. The second run again failed the 10-page gate. The six-page
600-DPI regression and a local alpha.11 → alpha.12 offline PWA upgrade
preserving IndexedDB passed. PAPER print and existing-equation latency
still need dedicated evidence.

### Alpha.13 fixed conversion cost

Text-ending conversion uses a model-only trial and applies the literal
edit through plugins once. Non-text endings retain the older path for
trailing-paragraph safety. Ten-page trace and same-host closing-dollar
results are in PERFORMANCE-PROFILING.md; the 10-page median remains above
the 15% cap. Existing-equation benchmark mode measures open/input/commit/
Undo/Redo separately on the exponent fixture. PDF Blob creation avoids an
extra full-output copy where buffer ownership permits. Device printing,
controlled long PDF comparison, all equation cases, and remaining design
gates keep production unapproved. Prior recovery point: c6b14284.

Independent Chromium input measurements on the exponent path now show
the existing-equation median above the gate at 10, 50 and 100 pages.
The 600-DPI regression passed with 210 tiles. The iPad QA bundle adds
ipad-workbook-50.mathdoc beside calculus-6.mathdoc and the catalog.
Open, edit and undo/redo in the short document, then open Properties and
confirm selection. Export short at 600 DPI and medium at 300 DPI. Save
to Files, open both in an independent reader, and print one page.

Final 300-DPI local workloads completed at 50, 100 and 200 pages;
PRINT-ENGINE.md records their wall time, file sizes and sampled heap.
All miss the speed thresholds, and no comparable total memory reduction
is established. For native iPad validation use the short/medium MathDoc
and catalog in CI print-compatibility. The existing-field gate, physical
printing, remaining academic polish and controlled speed gate prevent RC
or production deployment. Main and the stable rollback base were not changed.

## Alpha.14 checkpoint

Continue in PR #16 from the alpha.13 base `85d3f9f`. Its full CI succeeded.
The original dirty local checkout was preserved and work continued in a detached
worktree based on the remote head. Main remained at `9f97846`.

- ProseMirror owns the editable content. App schedules persistence from the latest
  content snapshot and keeps document settings in React state. Exports, templates,
  metadata changes, visibility flush and document replacement use the latest
  snapshot. The page list listens for editor updates only while it is displayed.
- Print Edition scopes the rasterizer's clone to its staged sheet and injects
  the normalized stylesheet once into each clone. Clone/font readiness is timed
  within the paint phase. Existing page-local cleanup and DPI rules remain.
- Six document identities have heading rules layered on the existing fonts and
  palettes. The example question includes editable givens and required fields.
  The 23-type catalog includes a worked derivative problem with three styled
  sections. The catalog browser test verifies the freshly edited MathDoc export.
- The conversion median at 10 pages and P95 at 100 pages still exceed the 15%
  reference gate. Warm existing-equation input remains over budget. See
  PERFORMANCE-PROFILING.md. Do not mark this branch Ready or publish it.
- Actual iPad testing, physical printing, full theme-by-theme visual review and
  the open performance gates remain release requirements.

### Alpha.14 follow-up verification

- `4b3cece` eliminates unnecessary MathLive value reads after draft tracking
  begins. Switched the new heading decoration color to a raster-compatible CSS
  value after the conics regression reproduced html2canvas's unsupported
  `color()` failure. The four-page Chromium offline PDF passed after the fix.
- Active equation drafts now commit using the normal text handoff before
  MathDoc export, preview or new document. The focused Chromium regression
  verifies the updated equation in the downloaded MathDoc and focus in the
  editor after export. It also checks the 100-page inspector path and Undo/Redo.
- Node 22.23.5 build and 139 unit tests passed. Local Chromium passed
  compact Studio (101 px landscape header and tabs), Print Edition 150–600 DPI
  (including six pages at 600 DPI with 210 tiles), 1/4/6/10/50/100-page print
  geometry, and the alpha.13 PWA upgrade preserving IndexedDB. MathDoc 6,
  watermark and the three catalog output modes passed the Page Studio run.
  Native iPad and physical print gates are pending.
- Resume with stage-level 300 DPI metrics in PRINT-ENGINE.md. Further gains
  require isolating clone and rendering work from preview construction, then
  retiming equivalent fixtures. A single run per size is not enough to claim
  that the time or memory goals are closed.

### Alpha.14 gallery and release gates

GitHub build 46240613487 reproduced a stale gallery selection after changing
box padding without moving the cursor. The shell state split exposed a former
implicit rerender. The editor now subscribes to selected box/media attribute
changes and the containing solved-example node. Changes in unrelated text or
metadata do not refresh that UI. The Chromium Creative Studio scenario passed
again after this change. The same CI run had already verified the 100-page
MathLive draft backup and inspector scenario on both engines, history (30
WebKit rounds), and the four smart-math matrix jobs.

Visual review of the three-mode catalog exposed ink-heavy fills in economy
mode. The catalog now checks transparent box headings and the economy CSS
keeps borders without drawing the fills. Continue the complete six-identity
visual audit with matching before/after fixtures and physical print.
The 200-page PDF succeeded on retry; its diagnostic timing was not isolated.
See PRINT-ENGINE.md for phase timings and measurement limitations.

Release decision: experimental preview. Conversion and existing MathLive
latency fail the 15% gate; PDF targets are open; the complete catalog/identity
audit, final CI and native iPad/physical print verification remain gates.
Do not change main, the draft status, tags or the production deployment until
the acceptance conditions are met.

The final runtime benchmark uses the `d289180` build. The latest table in
PERFORMANCE-PROFILING.md supersedes the initial subscription-only experiment.
CI 46241203829 passed the four repeated editing jobs and the targeted
print/MathLive scenarios. The full build's browser job stopped at a strict
fixture locator that matched three paragraphs after adding givens and required
fields to the worked example. The fixture now targets the question prompt
and asserts the two extra fields separately. Continue from the newest CI
run and its print-compatibility artifact.

The browser fixture sets the ordinary 12 mm margin preset through the ribbon
so the expanded solved example and all 11 sections still fit on one A4 page.
The full Chromium Creative Studio run with sample generation passed locally.

## Alpha.14.1 — Editing & Interaction Refinement

Continue PR #16 on the existing development branch. The verified starting
head was `dd6b9e9f3627906b0345c5c8fdb694aa9785e614`. The release gates
established in alpha.14 remain in effect for production.

- `numerals.ts` converts the two Arabic digit ranges for text entry, paste,
  new authoring content and the explicit file-ribbon conversion. Existing
  MathDoc input keeps its authored digits until conversion. The conversion
  uses one editor history entry and an allowlist of display and math fields.
  Resource references and graph item IDs stay intact. The pre-existing legacy
  Arabic-Indic footer option is retained. Existing title/header/footer
  settings can be edited separately and are outside that editor history entry.
- The shared media resize frame previews through animation-frame transforms.
  Pointer release commits sizes separately from mathematical definitions.
  Images and shapes have rotation grips, and JSXGraph preserves equal axes
  when configured. Resize dimensions round-trip in MathDoc 6. Inspector size
  controls use mm, cm or px. Font/readability and unusual nested rotated-image
  layouts still require device checks.
- `interaction.e2e.cjs` covers numeral input/paste/conversion/history, independent
  rectangle axes, locked corners for circle/square/triangle, rotation, image/
  graph sizing, undo/redo, MathDoc reopen, handle-free print, 300/600 DPI PDF
  and iPad emulation. Actual Safari on iPad, trackpad and Apple Pencil remain
  a physical-device gate. On iPad, resize each element at two zoom levels,
  cancel one gesture, compare preview with the saved 300/600 DPI PDFs, and
  verify that the next Undo restores just the completed resize.

The follow-up isolates signed values, coordinate pairs, intervals, year
ranges and common numeric units in RTL prose using transient editor
decorations. The decorations are copied into the print layout and are not
stored in MathDoc. Only changed text ranges are rescanned during ordinary
editing. Chromium PDF review confirmed that `[0, 4]` is rendered in its
authored order after the fix.

Focused 10-page Chromium comparison against alpha.14 (20 samples plus two
warmups per build, median/P95 in ms): conversion 34.03/52.95 → 26.76/48.11;
editing an existing exponent 57.28/83.58 → 57.18/83.38. The original
alpha.14 release gates were outside this run. Chromium and WebKit passed the
new interaction scenario in the first CI run. The existing Creative Studio
scenario has been updated to assert Western digits for the shape dimension
while still entering Arabic-Indic digits as input.

## v0.8.0-alpha.15 — Royal Glass Professional Publishing Studio

The starting point was PR #16 at `cddc6d9`, including the reorganized Royal
Glass ribbon, section-specific page shortcuts, and watermark grips. The CI
failure at 46282364074 came from browser scenarios targeting the old
“لوحة الرياضيات” button and old theme labels. Assertions now exercise the
new math tab and theme controls without skipping the scenarios.

- Added five physical frame presets with color, opacity, line weight and
  edge inset, plus optional safe-area guides and a clearance warning.
  Existing raster backgrounds can coexist with frames.
- Logo cleanup previews a user-selected color and tolerance, reports real
  source transparency, clears pixels connected to image edges and preserves
  the saved source for restoration. The processed PNG can be downloaded.
- Publishing identities use a separate IndexedDB database for appearance
  snapshots. Save, reuse, rename/update, duplicate, import/export and delete
  a named identity. The draft settings are previewed, then applied explicitly.
  Content, identifiers and image assets in the editor are preserved.
- The focused Chromium scenario produced MathDoc and 300/600 DPI A4 PDFs
  with the same frame and processed logo. CI includes the matching WebKit
  scenario. Keep PR #16 in Draft and production at its existing release.
- Resume with physical Safari printing and device checks, standalone raster
  frame transform controls, default/standalone asset libraries, contextual
  math and quick commands, richer Word fixtures, PDF compression profiling,
  and the previous performance gates. Use the print-compatibility artifact
  for the sample document, PDFs and settings screenshot.

The follow-up updates the rest of the browser scenarios to the new Design
tab, including authoring, exports and visual fixtures. Quick Commands is
available under View and with Ctrl/Cmd+Shift+K from the editor. Search
accepts English aliases and Arabic command labels. It reuses editor
commands and the image picker. The system high-contrast preference now
strengthens the controls without affecting the page. Local Chromium design,
editing, publishing, responsiveness and educational scenarios passed, along
with 144 unit tests. Word and PDF performance work and the native iPad
acceptance still remain open.

The 10-page Royal Glass profiling compared the default design, low effects
and the same build with only two CSS adjustments. The latter reproduced
the benefit without switching the workspace to low effects. The light
workspace ships one stage gradient and no redundant blur behind its opaque
Royal header. The full matrix and native-device gates remain open.

## v0.8.0-rc.1 — Professional Production Edition

Base `6585d51`, PR #16. The release is a candidate for preview pending
performance, real iPad, physical print and native-print policy gates.

| Priority | Reproduction and cause | Change and verification |
| --- | --- | --- |
| P0 | A Word list paragraph with a manual page break loses the break because list construction filtered page-break blocks. | Flush the list at the break and retain continuation blocks. The DOCX unit fixture and rcWord browser scenario verify content order and two physical page regions. |
| P1 | Missing Word drawing relationships were counted as imported images. | Report unresolved images separately and keep review markers. Validate with the DOCX unit fixture. |
| P1 | Word leaf nodes for discretionary hyphens and symbol glyphs were skipped. | Preserve applicable characters and report font-private glyphs with a visible marker. |
| P1 | Native Safari and long-document benchmarks remain unapproved. | Retain the existing stable deployment. Use RC-ACCEPTANCE.md and CI artifacts for evidence. |

List numbering across manual page breaks and font-dependent symbols may need
review. This pass does not claim full layout fidelity or changes to the
independent PDF compression algorithm. Guides and backup instructions are in
GUIDE-AR.md. Keep known-good production and PR #16 open for acceptance.

## v0.8.0-rc.2 — High Performance & Production Readiness

- Base 53d96f24307f7692c56cd3b9d95d002229e9f5c6 on PR #16.
- Delimiter input and conversion share a view update via an appended transaction. The history boundary remains in place and the positional fallback handles structural changes.
- Raster export isolates one staged page in a reusable same-origin iframe. The frame loads the print stylesheet once, and html2canvas handles font readiness in each scoped clone. The frame is removed on completion, cancellation or error.
- DOCX import reads per-list numbering starts and overrides and carries list numbering across explicit page breaks.
- Local build, 147 unit tests, and focused Chromium equation, page design, Safari-reference and Word round trips passed. Safari-reference runs verify output in Chromium. Actual iPad Safari, Apple Pencil, native printing and physical output remain pending.

## v0.8.0-rc.3 — Data Safety, Recovery & Performance Edition

P0 persistence work starts from 640da98. RC.2 loaded the library but always initialized and scheduled a write for a fresh document. It stored no active ID and only committed MathLive edits on acceptance. RC.3 reads the library before mounting the editor and stores the active ID with document writes. Autosave is bounded and applies revision checks within the write transaction. MathLive drafts get a separate checkpoint with copy, export and conditional restore. See DATA-PERSISTENCE-AND-RECOVERY.md and recovery.e2e.cjs.

The report that a user's work disappeared on refresh does not demonstrate deletion. Without the affected browser profile, the exact balance between a hidden saved document and uncommitted changes remains unknown. The RC.2 PDF performance baselines remain open. Actual iPad, Apple Pencil, native Safari printing and physical print acceptance remain separate gates.

The follow-up adds a standalone save-copy action and covers copying while an edit is still pending. Manual save and export also accept a revision when MathLive focus is temporarily within the contextual controls.

The Word batch brings supported section changes into the existing page-break model and retains numbering continuity or documented section restarts. It warns for odd/even parity, column breaks and unsupported compound labels. PDF timing now separates staging font and image waits, clone time, post-clone raster work, embedding and Blob creation. Rendering and compression settings remain as in RC.2.

The release lifecycle test now verifies startup restore without visiting the library. It waits for the replacement editor node before editing or counting MathLive nodes because switching drains the previous document's save queue.

## Current preview checkpoint — Cover Studio 5.1 (2026-11-30)

- Code checkpoint: `1ca50f90e8491741f308ac3af308a592481be537`; package version remains `0.8.0-rc.3`. PR #16 remains draft; its base is `feature/v0.7.0-creative-studio`, not main.
- Both Actions runs [46314702121](https://github.com/iqmath88/Math_press/actions/runs/46314702121) and [46314695819](https://github.com/iqmath88/Math_press/actions/runs/46314695819) succeeded; Vercel reported success for this code checkpoint. The subsequent documentation commits do not alter application code.
- Cover implementation: CoverStudio.tsx, CoverGeometry.tsx, coverPhoto.ts, coverDocument.test.ts, CoverGeometry.test.ts and coverPhoto.test.ts. Free-design photo/text/shape layers preserve original images within import budgets; edge-background cleanup is not AI portrait segmentation. Cover presets and active drafts use a separate IndexedDB database. Undo history is session-local.
- MathDoc 6 can hold a portable A4 300 DPI cover PNG snapshot, optionally prepended during independent PDF export. The editable cover scene is not yet embedded in MathDoc. Direct cover PDF has strip rendering through 600 DPI; PNG export is limited to 300 DPI. Real iPad memory, image filters, export parity, seams, offline recovery and physical print need dedicated verification.
- Do not merge to production before real-device, print, persistence and performance gates are satisfied. Continue with targeted cover E2E tests, document-specific editable cover assets, grouping, and performance measurement. Existing native Safari print limitations remain; independent PDF is the recommended route.

## v0.8.0-rc.6 · Illustrated Example Studio

Base ade4cfb. Development branch feature/rc6-illustrated-example-studio. The 14 illustrated layout choices reuse the columns schema. Graphs, shapes and ink support persisted alignment, percentage width and vertical spacing. The print engine can re-create nested educational shells around split content. InkDrawing uses bounded SVG stroke data; pointer events are captured only inside the drawing dialog. MathDoc 7 protects new ink, nested layouts, stacked layouts and opt-in geometry ratios while version 3–6 documents remain readable. IndexedDB's database version is unchanged.

Release gates remain the complete Chromium/WebKit workflows and iPad Pro hardware checks. Word-style floating text wrapping and behind/in-front layering are deferred. Large individual column groups can still exceed a page and trigger the existing overflow warning. Verify printed output and reopening before merging.

The illustrated ladder exposed a raster-only issue in html2canvas 1.4. The cloned educational box styles now convert computed `color(srgb …)` values to compatible RGBA before capture. The original editor and vector print styles are unchanged. Keep an illustrated reference export in the release E2E checks.

WebKit draft CI previously placed a freehand drawing outside the tapped step. The editor now explicitly resolves a newly tapped educational paragraph to its own text selection before opening contextual dialogs. Follow the new full PR run before release.

## Hybrid Educational Publishing Studio · alpha.1

- Isolated branch based on 052ae92, verified by full RC.7 CI 47306761956. Run the fixed-page proof at ?studio=free-layout.
- A4 frames can be added, moved by pointer or keyboard, resized via accessible sliders, edited and exported or restored as .mathpage. MathLive renders the editable LaTeX source. Browser print is an experimental path.
- Next gates: WebKit print parity, actual iPad, shared layers with Cover Studio, cross-page anchored behavior, an integrated publishing format and quality review for complex text or formulas.

### Publishing gate follow-up

Print Preflight now attaches missing image and page overflow errors to the affected page, with a jump to that page. Existing print resource blockers are preserved and low-DPI/cover-size notices remain advisory. Further contrast, numbering and overlap checks remain open.

## Unified Hybrid Publishing Engine · alpha.2

Base remains PR #21 at 98c84d9, stacked under PR #22. Baseline CI passed for both branches (47309168302 and 47309526701). The new root-only fixedPage atom participates in ordinary storage, history and PDF ordering. The test artifact represents two fixed pages, four flow pages and one editable front cover. See the acceptance matrix for pending print and manual-device gates. Roll back to the verified alpha.1 preview if needed; keep any MathDoc 12 backups for reopening in alpha.2 because older readers intentionally reject them.

### Hybrid Page Designer alpha.3

Continues PR #22 on top of da40a7d. New fixed page metadata requires MathDoc 13 to avoid older readers losing cover and numbering semantics. Keep earlier backups available for rollback. Add or edit a fixed page in the existing designer, and choose its type and name. Reorder explicit page slots in the Pages panel. The older editable front cover continues to work through Cover Studio. See PUBLISHING-ACCEPTANCE.md for remaining gates.

### Alpha.4 educational pagination

PR #22 continues from a539cba. Box pagination and continuation controls now use MathDoc 14 only when explicitly selected. The default paginator keeps a fitting solution step together and prints a continuation label where the example spans pages. See PRINT-ENGINE.md for the template comparison, limits of the missing reference attachment, and test coverage. The original and corrected editable fixtures are in experiments/fixtures.

### Professional design and publishing — alpha.5 development checkpoint

PR #22 continues from verified alpha.4 (4b75710, CI 47420707579). The package remains alpha.4 until the approved alpha.5 scope is complete. MathDoc 14 is unchanged.

DesignStudio provides a common entry component while preserving the two existing renderers and MathCover resources. The chapter panel derives ranges from explicit chapter-cover nodes and moves adjacent chapter ranges in one transaction. The preface stays before the first range, and a back cover ends the active range. This checkpoint does not migrate MathCover to a shared layer schema, add independently configurable chapter layout settings, or claim parity on iPad.

### Alpha.5 diagnostics and shared interactions

Diagnose a reproduced split using the table under Print Diagnostics. The diagnostic snapshot concerns preview geometry, and an unavailable element height is displayed explicitly. The same rebuilt ladder fixture continues to be the comparison input; the original PDF split is not claimed fixed. Shared design history is independent of legacy asset formats. The chapter index is generated in preview and is not a persisted or printed TOC. See PUBLISHING-ACCEPTANCE.md.

### Alpha.5 closure follow-up

The common layer picker is now used by both cover and free layout. Preserve the remaining cover-specific inspectors until their options are migrated safely. Print-specific density and inclusion of a chapter index are opt-in preview settings; no MathDoc schema change was needed. The chapter index is generated from finished body sheets and inserted without a recursive pagination pass. See PUBLISHING-ACCEPTANCE.md for outstanding gates.

### Design engine refactoring from 18b7c4d

See DESIGN-ENGINE-AUDIT.md for the comparison matrix and remaining boundaries. DesignCanvas, DesignInspector, useDesignGesture and the typed design scene are shared by both authoring paths. MathCover/MathPage and MathDoc 14 storage and export formats are unchanged. Keep specialized controls and renderers until parity is established.

### CI recovery and operational multi-selection on PR #22

19cc405 fixes TS2352 without loosening type checks. Full CI 47642559593 passed. The next checkpoint uses DesignScene for bounded multi-layer moves, alignment and center distribution in both existing studios. Keep their native asset/source adapters and the existing schema. An unchecked multi-selection is only editor state; it is not a persisted group. See DESIGN-ENGINE-AUDIT.md and PUBLISHING-ACCEPTANCE.md for open gates. Keep alpha.4 and leave PR #20 and PR #21 independent.

### Persistent grouping on PR #22

The shared group editor supports grouping, selecting, moving and reordering a group, selecting individual layers, and ungrouping in both studios. Groups are flat and retain stable member IDs. Grouped MathPage files use version 2, and grouped MathDoc exports use 15 to prevent older readers from dropping metadata. Existing designs keep their format when no group metadata is used. Keep the package at alpha.4. Remaining gates are tracked in DESIGN-ENGINE-AUDIT.md.

### Group transform commands

PR #22 keeps MathDoc 15 and MathPage 2. Both studios use the same proportional group resize and central-rotation commands through precise controls. Fixed-page angles are persisted and rendered in the browser and publishing DOM. Duplicate/delete applies to fixed-page frames and custom-cover layers. Direct handles and group lock/visibility remain open, as do full workspace and chapter gates.

### Direct group controls

PR #22 adds shared on-canvas resize and rotation handles using useDesignGesture. Pointer cancellation drops the preview and keyboard arrows work on focused handles. Group lock and visibility are held in the group record, separate from individual layer flags. MathDoc 15 and MathPage 2 remain current. The complete shared inspector, chapter settings and printed-index customization are outstanding.

### Contextual properties and shared view tools

At 8ca1a55, CI 47687488669 was green. The follow-up docks creative and column controls inside the publishing workspace and groups box settings into collapsible sections. DesignViewTools is shared by the cover and fixed-page studios. The workspace and inspector gates remain open. The earlier two-page ladder attachment remains the only PDF available in this workspace; the one-page 600 DPI export is user-reported.

### Printed lesson index and shared text inspector

PR #22 adds opt-in printed lesson titles and preview typography controls without changing MathDoc 15 or MathPage 2. Keep the bounded index row budget so page numbers do not trigger recursive pagination. Academic print fields now support {{lesson}} and {{chapterNumber}}. Cover text, fixed-page text and LaTeX reuse DesignTextField while format-specific controls remain. Independent chapter settings and complete inspector/workspace parity are outstanding.

### Chapter publishing after the WebKit PDF regression

CI 47869898506 passed the PDF regression on WebKit and all other required build checks. The evidence supports regression acceptance; the previous CI log did not isolate the precise reason Preflight blocked the old build. Chapter profiles are edited under نشر الفصل in the chapter cover designer. Legacy documents remain readable, and profiles require MathDoc 16 because earlier readers would not preserve them. MathPage 2 remains unchanged. Keep the app at alpha.4 until the outstanding workspace gates pass.

### Shared design workspace and inspector

Both editors fill the same workspace slots. The common inspector exposes layer/group commands independently of single-selection properties. Existing format-specific tools are under collapsible sections. MathDoc 16 and MathPage 2 were not changed, and the print engine was not edited. Baseline a32ec72 passed 47876638124. Verify the new commit's CI and preview before bumping the package version.
