## Current acceptance — v0.9.0-alpha.5 preview candidate

Verified pre-release baseline [`4a8abfb`](https://github.com/iqmath88/Math_press/commit/4a8abfb8a764ffaed0c451d3b4332a6db526e426): [CI 47905228171](https://github.com/iqmath88/Math_press/actions/runs/47905228171) and [CI 47905160466](https://github.com/iqmath88/Math_press/actions/runs/47905160466) completed successfully. Vercel reported success for that baseline; in-app identity of the new candidate is not yet verified.

| Gate | State |
| --- | --- |
| Shared design workspace, inspector, layer/group operations | Implemented for supported native elements; automated baseline passed |
| Chapter profiles, linked numbering and printed H2/H3 index | Implemented; baseline automated acceptance passed |
| MathDoc 16 / MathPage 2 and upgrade safety | Unchanged in release commit; baseline CI passed |
| iPad-size interface, independent scrolling and page-scoped guides | Baseline automated acceptance passed; physical-device approval pending |
| Mixed PDF publishing | Baseline Chromium/WebKit CI passed; mixed A4 portrait scope retained |
| Release commit CI and preview build identity | Pending |
| Reported blank pages | No reproducible source fixture; not claimed resolved |
| Long-document speed, memory, mixed paper sizes and advanced layout | Future independent phases; not claimed complete |
| Production deployment | Not authorized; PR #22 remains draft |

Historical checkpoints follow; their outstanding items reflect the state at the time of writing.

# Premium Publishing Studio acceptance

PR #20 stays in draft pending physical iPad approval.

| Requirement | Implementation and evidence | State |
| --- | --- | --- |
| Frame reload | Wait for the IndexedDB save acknowledgement before reloading; verify teacher, geometry and imported MathDoc separately. The downloadable MathDoc is a snapshot of in-memory state, not a storage acknowledgement. | In automated coverage |
| Reference frame | Colored capsule and semicircular cap, zero default border, separate rule and dot, two-tone page badge. Existing frame E2E checks physical PDF DPI and previews. | In automated coverage |
| Dynamic fields | `{{title}}`, `{{page}}`, and `{{total}}` in academic bands. Preview and printed pages resolve values as text. | Core fields; chapter, lesson, and institutional metadata binding remain |
| Logos and QR | Separate header/footer logos and locally generated QR, stored as bounded inline images alongside their design; E2E round-trips through MathDoc and checks print preview. | In automated coverage; physical QR scan and long payload print quality remain |
| Page rules | Existing first, odd, even, and contiguous physical-page scopes. | Named chapters and section overrides remain |
| Colors | Existing independent band slots plus local recent/favorite swatches. | Automated editor coverage; favorites are device-local |
| Licensed type | Amiri, Cairo, Noto Naskh Arabic, IBM Plex Sans Arabic, Source Serif 4; plus Tajawal, Noto Sans Arabic, Inter, Source Sans 3. Independent family, point size, regular/bold, color per zone. | Bundled under SIL OFL 1.1; verify physical output |
| Reusable profile | Existing publishing-identity storage and JSON import/export use the same validated page-furniture model. | Existing workflow; individual new-media profile and device transfer validation remain |
| Arabic list PDF | Pixel verification of RTL and LTR marker gutters, including a nested solution box inside a column; 80-item print continuation checked. | Automated; splitting an individually oversized item or column remains limited |
| Samples | CI print-compatibility artifact contains 12-page frame catalog, editable lesson examples, DPI outputs, and list proofs. | Check the artifact for each run |
| iPad | Browser automation exercises iPad emulation. | Physical Safari, Files export/import, touch, and Magic Keyboard require approval session |
| Deployment | Vercel preview tied to PR; official deployment gated on approval. | Verify commit status. Cloud 403 occurs at the outbound Envoy CONNECT tunnel before an HTTP response from Vercel. |

## Portable cover and PDF assembly

| Requirement | Evidence | State |
| --- | --- | --- |
| Re-open a project cover | Chromium exports MathDoc 11 and imports it in an isolated browser context, then updates the Arabic text using the restored layer selection. The standalone file uses the same cover schema and includes original artwork. | Chromium verified. WebKit and physical iPad pending. |
| Covered PDF | Cover Studio E2E checks standalone 300/600 DPI A4 exports and a combined two-page PDF. The ten-page benchmark independently checks the eleven-page A4 result and effective DPI on body raster images. | Chromium verified. Independent body/cover paper sizes remain open. |
| Speed and memory | PERFORMANCE-PROFILING.md records the covered baseline and candidate using one identical fixture. | Four-second target, repeated measurements, longer fixtures and physical-device memory pending. |

## Hybrid publishing alpha.2 checkpoint

| Gate | Status and scope |
| --- | --- |
| Ordered mixed MathDoc and PDF | Passed locally in Chromium for two fixed pages interleaved with four flow sheets and the front cover. Three 150-DPI editions have seven A4 pages each. |
| Fixed page edit and compatibility | Chromium checks editing a previously imported fixed page, preservation in exported MathDoc 12 and opening in a clean context. MathDoc 11 remains valid without fixed pages. |
| Other paper sizes and cover types | Not implemented. A4 portrait is required for the mixed pipeline. The fixture has one front cover and no back cover. |
| WebKit on alpha.2 and physical iPad | Pending verification. The alpha.1 run is a historical comparison only. |
| PDF performance and memory | Pending verification for hybrid documents. Existing RC.7 measurements used a different fixture and cannot be reused as hybrid performance evidence. |

## Hybrid Page Designer alpha.3

- Check the mixed booklet fixture in Chromium and WebKit. It includes an editable legacy-style front cover, fixed introduction, three fixed chapter covers, intervening flow, a worked example, a closing divider and an editable back cover.
- Page roles and names require MathDoc 13. MathDoc 12 remains valid for designs without role metadata. Fixed page management swaps explicit page slots, leaving flowing blocks at their original positions. Chapter covers are typed pages; they are not linked to independently movable chapter content.
- The common fixed-page designer provides layer ordering, duplication and redo for covers made in that designer. Legacy MathCover attachments retain their separate authoring interface and resources.
- Mixed A4 portrait remains the only verified paper geometry. Layer locks, grouping, chapter-level numbering policy, cross-size publishing and physical iPad tests are pending.

### Alpha.4 educational example gates

- Chromium: passed corrected one-page A4/600 DPI output and a multi-page, nested 15-step case. Original reference-device PDF comparison remains pending because the named PDF was unavailable.
- WebKit and physical Safari: verify on the alpha.4 SHA and the owner's iPad. Full paper-size and DPI sweep, image direction arrows, and geometric clipping/overlap detection are open.

### Alpha.5 development gates

- Chromium: complete adjacent chapter move and restoration, editable MathDoc reopening and 12-page mixed PDF in three modes.
- Chromium: the same reference reconstruction exports in two 600-DPI pages on both builds. The original PDF's excess whitespace remains unresolved pending its MathDoc or exact layout settings.
- Pending: WebKit for the new commit, physical iPad, definitive preview identity, complete shared design engine, device memory, expanded page geometries and full template catalogue.

### Alpha.5 follow-up checkpoint

- Pagination diagnostics now report each committed break and the actual branch which opened the next sheet. They report the available and used preview pixels, with the attempted element height where measured. A failed probe is removed from both the sheet tree and the report.
- Cover and fixed-page designers now share one history reducer and pointer-to-document delta conversion. Cover pointer gestures use a transient layer preview and commit once. Cancel discards the preview. The separate element storage and inspectors remain open.
- Chapter ranges retain stable cover IDs. Print-preview chapter navigation derives from the actual sheet sequence, and academic furniture can resolve the active chapter through the new chapter field. Independent chapter furniture, identity, numbering and a printable table of contents remain open.
- Keep the package at alpha.4 until the remaining alpha.5 scope passes acceptance.

### Final-closure follow-up

- Both design surfaces now use the same layer selection control. Their contextual property panels, artwork models and storage formats remain separate.
- Print Preview offers three spacing profiles without changing font sizes or persisted content. The active profile is carried into staged raster PDF rendering.
- Optional chapter contents pages are included in the same PDF. Their fixed row budget allows computing the numbering offset once. The fixture verifies the added page. Lesson entries, persistent settings, and independent per-chapter formatting still remain open.
- Keep the package at alpha.4 until all alpha.5 acceptance gates pass.

### Unified design refactoring checkpoint

- Both editors now mount the same canvas component, event lifecycle controller and precision inspector. The format adapters project legacy cover and fixed-page data into the same typed layer scene for selection.
- The existing SVG / HTML artwork, specialized inspectors and source storage are preserved. Shared persisted document model, full multi-selection/grouping, format parity and a single complete editing workspace remain open. See DESIGN-ENGINE-AUDIT.md.
- Keep the package at alpha.4 pending the remaining alpha.5 gates. Printing, pagination, chapters and TOC behavior are outside this refactoring.

### Shared operational selection follow-up

- TypeScript recovery 19cc405 passed the complete [CI workflow](https://github.com/iqmath88/Math_press/actions/runs/47642559593).
- The cover and fixed-page paths use shared multi-selection, bounded movement, alignment and center-distribution commands. Each action commits through the existing history once. See DESIGN-ENGINE-AUDIT.md for the outstanding architectural gates.
- Persistent groups, shared resize/rotation and the full unified inspector and workspace remain open. Package stays at alpha.4 and the MathDoc maximum stays at 14.

### Persistent grouping checkpoint

- MathCover and fixed pages can save, reopen, select, move and ungroup persistent groups through shared editing controls. MathDoc 15 is conditional on new group metadata; prior MathDoc imports remain supported.
- Collective resize and rotation, remaining group commands, full inspector/workspace parity, and chapter publishing remain open. Keep the alpha.4 release version.

### Group transformations checkpoint

Precise group resize and rotation, and duplicate/delete for fixed-page and custom-cover groups, are implemented. Direct manipulation, group lock and visibility, full workspace parity and chapter publishing remain open. Keep the package at alpha.4.

### Direct group handles checkpoint

Both design canvases expose proportional resize and rotation with preview, pointer cancellation and keyboard adjustment. Group lock/visibility persist as metadata. The shared inspector/workspace and chapter publishing gates remain open.

### Professional workspace checkpoint

The contextual rail for box, media and column controls and shared design view controls are implemented. Chapter furniture and numbering, printed lesson index formatting, full inspector parity, and the long-document performance and memory targets remain open.

### Printed index and chapter fields

Print Preview can include top-level H2/H3 lesson titles in the printed chapter index. Font, font size, title alignment and row spacing are preview options. Index entries are derived from the new sheet order and use the same number formatter as the body footer. Academic print furniture also resolves lesson and chapter-number fields. Independent chapter header/footer, identity and numbering options remain open.

### Chapter publication settings

The fixed chapter cover stores an optional publication profile with header and footer text, document identity preset, local start number, and inheritance from the preceding chapter. Linked chapters share the preceding numbering sequence. The printed index and page footers resolve the same labels. MathDoc 16 is only required when chapter settings are saved. The shared design workspace and inspector remain open.

### Shared design workspace validation

The cover and fixed-page design adapters now mount the same toolbar, resource rail, canvas and contextual inspector layout. Browser acceptance checks the shared rails and exercises native text, MathLive, image and group commands in their supported formats. Validate the final CI run, artifacts and preview build before tagging alpha.5.

### iPad properties panel correction

The editing stage and its docked properties now scroll independently within the screen viewport. Writing guides are derived from each rendered header/footer pair and stop at visible page breaks. Regression coverage verifies expanded ribbon dimensions, sidebar scroll isolation, guide boundaries and the existing focus/zoom workflow in iPad-size touch emulation. The pagination algorithm and manual page breaks are unchanged. The reported blank pages could not be traced to a source document in this workspace.
