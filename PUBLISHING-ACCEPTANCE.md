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
