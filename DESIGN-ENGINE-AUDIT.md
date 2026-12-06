# Cover and fixed-page design architecture

Reference PR #22, 18b7c4d. This checkpoint changes only design editing.

| Area | MathCover at baseline | Fixed page at baseline | This revision |
| --- | --- | --- | --- |
| Data and resources | CoverDraft built-in and custom layer IDs, original image data and processed variants, palette/template/motif/geometry; standalone MathCover and attachment | MathPage frames with stable IDs, millimetres and editable LaTeX; fixed page in MathDoc | Both project to a typed DesignScene for layer inspection. Existing source formats remain authoritative and retain fields outside the projection. |
| Rendering | Artwork SVG and cover raster output | CSS/MathLive frames, fixed page publishing renderer | Both mount the same DesignCanvas interaction surface. Artwork renderers and export paths remain distinct. |
| Pointer operations | Cover coordinates 700×990, move/resize/rotate | Millimetres and bounded movement | Both use useDesignGesture for capture, preview, cancel and one commit. Asset-specific transformation rules remain in adapters. |
| History and layers | Shared history reducer and layer order utility | Shared history reducer and layer order utility | Shared scene exposes IDs and order to the picker. Multi-selection and grouping are still open. |
| Properties | Cover contextual fieldset plus template/3D and photo features | Frame controls with text/LaTeX and width/height | Shared DesignInspector renders the precise geometry controls. Existing format-specific controls are retained to preserve functionality. |
| What remains | Legacy source fields stay editable | No schema change | Persisted shared element model, one complete inspector/control set, shared workspace layout and end-to-end parity are outstanding. Do not delete working format-specific controls before parity. |

## CI recovery and shared selection

[CI 47642559593](https://github.com/iqmath88/Math_press/actions/runs/47642559593) passed after replacing the asserted fixture with a complete typed CoverDraft in 19cc405. Strict TypeScript and the existing regression remain enabled.

| Gate | Current implementation |
| --- | --- |
| Operational scene | Both editors use the scene for multi-layer movement, alignment and center distribution. Their adapters commit the resulting positions in one existing history action. Locked and hidden targets are excluded. |
| Selection and layers | The shared layer picker supports transient multi-selection. Both canvases use the shared pointer lifecycle, including cancel. No persisted group IDs are written. |
| Workspace and inspector | Both mount DesignWorkspace, DesignCanvas and DesignInspector. Workspace toolbars, specialized inspector panels and format-native renderers still differ. |
| Remaining parity | Persistent grouping and ungrouping, collective resize and rotation, shared duplication/deletion and locking/visibility, and common zoom, fit and focus controls remain open. MathDoc 14, MathPage and MathCover stay unchanged. |
