# Cover and fixed-page design architecture

## Current scope — alpha.5 preview candidate

Verified pre-release baseline [`4a8abfb`](https://github.com/iqmath88/Math_press/commit/4a8abfb8a764ffaed0c451d3b4332a6db526e426): [CI 47905228171](https://github.com/iqmath88/Math_press/actions/runs/47905228171) and [CI 47905160466](https://github.com/iqmath88/Math_press/actions/runs/47905160466) completed successfully. Vercel reported success for that baseline; in-app identity of the new candidate is not yet verified.

The scoped shared workspace and inspector are implemented; shared operational editing, direct group transforms, layer controls and independent group state are retained. Native storage/renderers and cover-only photo/motif/template capabilities intentionally remain adapter-specific. Built-in cover template layers are not freely duplicable/deletable. Physical touch and new-release CI acceptance remain pending. The earlier checkpoints below describe historical states, not current blockers.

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

## Persistent design groups

| Operation | Common implementation | MathCover | Fixed pages | Persistence and output |
| --- | --- | --- | --- | --- |
| Group, select, move, reorder, ungroup | DesignGroupTools, designGroups and the existing scene movement and history | Bound to built-in and custom layer IDs | Bound to frame IDs | The original elements retain geometry, resource references and order. The current transforms render through the existing PDF pipeline. |
| Read and validate | validDesignGroups | Validated at editable cover import | Validated at MathPage and fixed-page import | Flat memberships reject nested references, missing members, duplicate IDs and overlapping membership. |
| File compatibility | MathDoc protection and revision checks | Ungrouped files retain existing format; standalone grouped covers use an added validated draft field | Ungrouped MathPage remains 1; grouped MathPage uses 2 | Grouped MathDocs require MathDoc 15 because older readers cannot preserve the metadata. |
| Remaining gates | Collective resize and rotation, group duplication/deletion, locking, visibility, unified inspector and workspace | Open | Open | The release and chapter work remain gated. |

## Group transformation checkpoint

| Operation | Shared implementation | MathCover | Fixed page | Persistence |
| --- | --- | --- | --- | --- |
| Proportional resize and central rotation | transformDesignGroup and precise inputs in DesignGroupTools | Native SVG size and rotation with per-layer size limits | Integer frame dimensions and angle, with physical bounds checked after rounding | Existing cover fields and MathPage 2. An ungrouped rotated frame retains its angle and remains MathPage 2. |
| Duplicate and delete | Shared duplication command and group tools | Custom layer groups. Built-in template layers remain bound to their template. | All supported frame types | Copies use new element and group IDs. Deletion is a single undoable edit. |
| Print | Existing mixed pipeline | SVG cover rasterization | FixedPageNode uses the same angle as the designer | Tested with the existing PDF export scenario. |

Pointer handles, independent group lock/visibility, complete inspector/workspace parity, and chapter publishing remain open.

## Direct visual group controls

Both DesignCanvas instances use DesignGroupHandles with the shared geometry and pointer transaction hook. Corner and side grips preserve aspect ratio. The rotation grip uses the shown group center, and optional 15-degree snapping. The fixed-page and cover adapters both preview transient geometry and persist a completed gesture once. MathCover and MathPage keep group lock/visibility flags independent of member flags. Full inspector and workspace parity and chapter publishing remain open.

Both inspectors use the same collapsible layer section and layer-order controls. The cover's redundant layer-button list has been removed. Fixed-page layer and element properties are now in one panel, and specialized controls remain available. Full workspace/template-gallery parity is still open.

### Final workspace shell checkpoint

The cover and fixed-page adapters now fill the same DesignWorkspace toolbar, library, canvas and inspector slots. DesignInspector owns the same layer section and geometry disclosure in both adapters and hides individual properties during group selection. Cover templates, personal templates, export, mathematical motifs, assets and appearance stay available as format-specific sections. Fixed-page text, equations and shapes use their existing renderer and model. The scope of the fixed-page model does not include cover-only photo tools or geometric motifs; those controls stay in the cover adapter. No new element types or export changes were introduced.
