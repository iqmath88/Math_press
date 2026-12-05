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
