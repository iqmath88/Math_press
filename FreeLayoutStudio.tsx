import { useGroupCanvas } from "./DesignGroupHandles";
import type { GroupGeometry } from "./designScene";
import { DesignGroupTools } from "./DesignGroupTools";
import { groupMemberState, duplicateDesignGroup, reorderDesignGroup, withoutGroupMembers, type DesignGroup } from "./designGroups";
import { DesignArrangementTools } from "./DesignArrangementTools";
import { DesignStudioToolbar, DesignViewTools, DesignWorkspace, DesignWorkspaceSection } from "./DesignWorkspace";
import { useDesignSelection } from "./useDesignSelection";
import { moveDesignSelection, pageDesignScene } from "./designScene";
import { DesignCanvas } from "./DesignCanvas";
import DesignInspector, { DesignLayerSection, DesignTextField } from "./DesignInspector";
import { useDesignGesture } from "./useDesignGesture";
import DesignLayerPicker from "./DesignLayerPicker";
import { designHistory, initialDesignHistory, reorderDesignLayer } from "./designInteractions";
import { createElement, useReducer, useRef, useState } from "react";
import { page, placeFrame, readFreeLayout, type Frame, type FreeLayout } from "./freeLayout";
import "./freeLayout.css";

const empty: FreeLayout = { format: "mathpress-free-layout", version: 1, frames: [] };
const labels = { text: "نص", math: "معادلة", shape: "مستطيل" };

export default function FreeLayoutStudio({ initial = empty, onApply, onClose }: {
  initial?: FreeLayout; onApply?: (design: FreeLayout) => void; onClose?: () => void;
}) {
  const [history, dispatch] = useReducer(designHistory<FreeLayout>, initial, initialDesignHistory<FreeLayout>);
  const design = history.present;
  const scene = pageDesignScene(design);
  const selection = useDesignSelection<string>();
  const { selected, select: setSelected } = selection;
  const [zoom, setZoom] = useState<number | null>(65);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState("");
  const surface = useRef<HTMLDivElement>(null);
  const frame = design.frames.find(item => item.id === selected);
  const editableFrame = frame && selection.ids.length === 1 &&
    !groupMemberState(design.groups, frame.id)?.locked ? frame : undefined;
  const commit = (next: FreeLayout) => dispatch({ type: "set", update: next, group: null, at: Date.now() });
  const groupFields = (groups: DesignGroup[], frames = design.frames) =>
    groups.length || frames.some(frame => frame.rotation)
      ? { version: 2 as const, groups } : { version: 1 as const, groups: undefined };
  const update = (value: Frame) => {
    if (groupMemberState(design.groups, value.id)?.locked) return;
    const next = { ...design, frames: design.frames.map(item => item.id === value.id ? value : item) };
    if (readFreeLayout(next)) commit(next);
  };
  const add = (kind: Frame["kind"]) => {
    if (design.frames.length >= 80) return;
    const item = { id: crypto.randomUUID(), kind, value: kind === "math" ? "x^2+1" : "", x: 20, y: 20, width: 60, height: 30 };
    commit({ ...design, frames: [...design.frames, item] });
    setSelected(item.id);
  };
  const move = (ids: readonly string[], dx: number, dy: number) =>
    moveDesignSelection(scene, ids, dx, dy, { margin: page.margin, round: true });
  const applyMove = (positions: ReturnType<typeof move>) => {
    if (positions.size) commit({ ...design, frames: design.frames.map(item => {
      const position = positions.get(item.id);
      return position ? { ...item, ...position } : item;
    }) });
  };
  const gesture = useDesignGesture<readonly string[], ReturnType<typeof move>>(move, applyMove);

  const groupFrames = (geometry: Map<string, GroupGeometry>) => design.frames.map(item => {
    const next = geometry.get(item.id);
    return next ? { ...item, x: next.x, y: next.y, width: next.width ?? item.width,
      height: next.height ?? item.height, rotation: next.rotation || undefined } : item;
  });
  const applyGroupTransform = (geometry: Map<string, GroupGeometry>) => {
    const next = { ...design, frames: groupFrames(geometry) };
    if (!readFreeLayout(next)) return false;
    commit(next);
    return true;
  };
  const groupCanvas = useGroupCanvas(scene, selection.ids, surface,
    geometry => !!readFreeLayout({ ...design, frames: groupFrames(geometry) }), applyGroupTransform);
  const artwork = groupCanvas.preview ? groupFrames(groupCanvas.preview) : design.frames;

  return <main className="free-layout" dir="rtl">
    <DesignStudioToolbar className="free-controls">
      <h1>مصمم الصفحة</h1>
      <bdi>MathPress {import.meta.env.VITE_APP_VERSION} · {import.meta.env.VITE_APP_BUILD}</bdi>
      {onApply
        ? <><button type="button" onClick={() => onApply(design)}>تطبيق الصفحة في المستند</button>
          <button type="button" onClick={onClose}>إلغاء</button></>
        : <a href={import.meta.env.BASE_URL}>محرر المستندات</a>}
      <DesignViewTools undo={history.past.length ? () => dispatch({ type: "undo" }) : undefined}
        redo={history.future.length ? () => dispatch({ type: "redo" }) : undefined}
        zoom={zoom} onZoom={setZoom} focused={focused} onFocus={() => setFocused(value => !value)}/>
      <button type="button" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(design)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url; link.download = "mathpress.mathpage"; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>حفظ تصميم الصفحة</button>
      <label>فتح تصميم الصفحة <input type="file" accept=".mathpage" onChange={async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file) return;
        try {
          const next = file.size <= 2_000_000 && readFreeLayout(JSON.parse(await file.text()));
          if (!next) throw new Error();
          commit(next); setSelected(undefined); setError("");
        } catch { setError("تعذر فتح تصميم الصفحة. احتُفظ بالصفحة الحالية."); }
      }}/></label>
      {!onApply && <button type="button" onClick={() => window.print()}>طباعة الصفحة</button>}
      {error && <p role="alert">{error}</p>}
    </DesignStudioToolbar>
    <DesignWorkspace className="free-workspace" data-design-focused={focused}
      library={<DesignWorkspaceSection title="عناصر الصفحة" initiallyOpen>
      {Object.entries(labels).map(([kind, label]) => <button key={kind} type="button" onClick={() => add(kind as Frame["kind"])}>إضافة {label}</button>)}
      </DesignWorkspaceSection>}
      canvas={
      <DesignCanvas className="free-sheet" ref={surface} {...gesture.handlers} aria-label="صفحة A4"
        style={{ width: zoom === null ? "min(210mm, 38.89dvh)" : `${page.width * zoom / 100}mm`, aspectRatio: `${page.width} / ${page.height}` }}>
        {artwork.filter(item => !groupMemberState(design.groups, item.id)?.hidden).map(item => {
          const visual = gesture.preview?.get(item.id) ?? item;
          return <article key={item.id} data-kind={item.kind} className="free-frame" data-selected={selection.ids.includes(item.id)}
            style={{ left: `${100 * visual.x / page.width}%`, top: `${100 * visual.y / page.height}%`,
              width: `${100 * item.width / page.width}%`, height: `${100 * item.height / page.height}%`, transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined }}>
            <button type="button" className="free-grip" aria-label={`تحريك ${labels[item.kind]}`} disabled={groupMemberState(design.groups, item.id)?.locked}
              onFocus={() => { if (!selection.ids.includes(item.id)) setSelected(item.id); }}
              onPointerDown={event => {
                const rect = surface.current?.getBoundingClientRect();
                if (rect?.width && gesture.begin(event, selection.forGesture(item.id), page.width / rect.width)) {
                  event.preventDefault();
                  event.currentTarget.focus({ preventScroll: true });
                  if (selection.ids.includes(item.id)) selection.extend(item.id);
                  else setSelected(item.id);
                }
              }}
              onKeyDown={event => {
                const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
                if (!delta) return;
                event.preventDefault(); applyMove(move(selection.forGesture(item.id), delta[0], delta[1]));
              }}>↔</button>
            {item.kind === "math" ? createElement("math-field", { readOnly: true, tabIndex: -1, value: item.value, ref: (element: (HTMLElement & { value: string }) | null) => {
              if (element && element.value !== item.value) element.value = item.value;
            } }) : item.value}
          </article>;
        })}
        {groupCanvas.overlay}
      </DesignCanvas>}
      inspector={design.frames.length > 0 && <>

        <DesignInspector label={editableFrame ? labels[editableFrame.kind] : "تحرير العناصر والطبقات"}
          layerTools={<DesignLayerSection canReorder={direction => !!editableFrame &&
          !!design.frames[design.frames.indexOf(editableFrame) + direction]} onReorder={direction => {
          if (!frame) return;
          const index = design.frames.indexOf(frame);
          const frames = reorderDesignLayer(design.frames, index, index + direction);
          if (frames) commit({ ...design, frames });
        }}>
          <DesignLayerPicker selected={selected} onSelect={setSelected} selectedIds={selection.ids} onToggle={selection.toggle}
            layers={scene.layers.map((item, index) => ({ id: item.id, hidden: item.hidden, label: `${labels[item.kind === "equation" ? "math" : item.kind === "shape" ? "shape" : "text"]} ${index + 1}` })).reverse()}/>
          <DesignGroupTools scene={scene} ids={selection.ids} select={ids => selection.setIds([...ids])}
            apply={groups => commit({ ...design, ...groupFields(groups) })}
            operations={group => ({
              duplicate: design.frames.length + group.members.length > 80 ? undefined : () => {
                const next = duplicateDesignGroup(design.frames, item => item.id, group, item => ({
                  ...item, id: crypto.randomUUID()
                }));
                if (!next) return;
                const frames = [...design.frames, ...next.copies];
                commit({ ...design, frames, ...groupFields([...(design.groups ?? []), next.group], frames) });
                selection.setIds(next.group.members);
              },
              remove: () => {
                const frames = design.frames.filter(item => !group.members.includes(item.id));
                commit({ ...design, frames, ...groupFields(withoutGroupMembers(design.groups ?? [], group.members), frames) });
                selection.setIds([]);
              }
            })}
            transform={applyGroupTransform}
            reorder={(group, forward) => commit({ ...design, frames: reorderDesignGroup(design.frames, item => item.id, group, forward) })}/>
          <DesignArrangementTools scene={scene} ids={selection.ids} apply={applyMove} options={{ margin: page.margin, round: true }}/>
          {editableFrame && <button type="button" disabled={design.frames.length >= 80} onClick={() => {
            const copy = { ...editableFrame, id: crypto.randomUUID() };
            commit({ ...design, frames: [...design.frames, placeFrame(copy, copy.x + 4, copy.y + 4)] });
            setSelected(copy.id);
          }}>تكرار العنصر</button>}
        </DesignLayerSection>}
          fields={editableFrame ? ([
            ["width", "العرض (مم)", page.width], ["height", "الارتفاع (مم)", page.height]
          ] as const).map(([axis, label, maximum]) => ({
            id: axis, label, min: 10, max: maximum - 2 * page.margin, value: editableFrame[axis],
            onChange: value => update(placeFrame({ ...editableFrame, [axis]: value }, editableFrame.x, editableFrame.y))
          })) : []}>
        {editableFrame && <>
        {editableFrame.kind !== "shape" && <DesignTextField multiline maxLength={4000}
          label={editableFrame.kind === "math" ? "مصدر LaTeX" : "نص الإطار"} value={editableFrame.value}
          onChange={value => update({ ...editableFrame, value })}/>}
        <button type="button" onClick={() => { const frames = design.frames.filter(item => item.id !== editableFrame.id); commit({ ...design, frames, ...groupFields(withoutGroupMembers(design.groups ?? [], [editableFrame.id]), frames) }); setSelected(undefined); }}>حذف العنصر</button>
        </>}
        </DesignInspector>
      </>}/>
  </main>;
}
