# Visual workspace rollout

| Surface | RC.6 release branch | RC.7 development |
| --- | --- | --- |
| Page design ribbon | One entry for frame design, margins, background, watermark, furniture and numbering. The detailed controls share one draft and Apply action. | Direct margin manipulation and a draggable divider for selected two-column layouts. |
| Frame designer | Fit page and inspect both bands without scrolling the sheet. Existing explicit zoom, visual tools and saved profiles remain available. | The column divider uses five existing ratios so saved documents need no new schema. Wide three-column manipulation and direct educational box controls remain pending. |
| Authoring ribbon | File actions, math shortcuts and contextual tools remain in their existing locations. | Deduplication across Box, Layout, Graph and Shape Studios remains pending. |
| Document model | Same MathDoc and pagination. Opening page design does not adopt an academic frame until editing it explicitly. | Wrapped objects, chapters, groups, layers and text boxes require separate acceptance. |
| Release | Keep PR #20 draft pending physical iPad/Safari approval. | No production deployment before its own acceptance. |

## Resize accuracy follow-up

- The frame test records delivered pointer coordinates, checks the resulting document fraction against the gesture and reserved-band clamp, and independently checks the rendered height and the exported placement. Repeated gestures retain previously stored fractions rather than remeasuring them from rounded browser layout.
- Two- and three-column layouts use exact integer fractions on a 10,000-point scale with a 10% minimum per column. Only neighboring tracks change. Existing presets remain available; selecting one clears the custom widths.
- Custom widths require MathDoc 8 so earlier readers reject rather than flatten them. Documents without custom widths keep the existing format rules.
- Box editing, floating layout, multipage columns, layer and chapter work, full performance and device acceptance remain open.

## Visual Box Studio 3.0 checkpoint

| Requirement | Status |
| --- | --- |
| Width and padding | Contextual grips use pointer capture and keyboard arrows. A guide follows the drag. The document receives one transaction on release. |
| Print and portable designs | The editor and print share the box renderer. Custom width requires MathDoc 9 so older readers reject the file before silently dropping geometry. Padding uses the existing field. Saved styles retain both values. |
| Automatic height | Kept for all boxes. Badge, minimum-height and sidebar handles, drag reordering and snapping remain open. |
| Physical acceptance | iPad Pro touch, Apple Pencil, VoiceOver and long Arabic documents still require device testing. |

## Geometry and ordering follow-up

- The minimum-height grip and precision panel preserve automatic growth. The panel also stores title badge font size, number badge font size, and stripe width. Documents using these four fields require MathDoc 10. MathDoc 9 remains readable and width-only edits keep its existing version rule.
- Dragging or pressing Up/Down on the move grip reorders adjacent boxes in the same parent. It stops at different node types and does not transfer content across columns or containers.
- The Chromium visual box test covers width, padding, minimum height, reordering, undo and print round-trip. The catalogue script verifies all 23 kinds in three A4 exports. Cross-container dragging, dedicated badge resizing handles, smart alignment, and physical iPad acceptance remain open.
