import { editDesignGroup, type DesignGroup } from "./designGroups";
import type { DesignScene } from "./designScene";

export function DesignGroupTools({ scene, ids, select, apply, reorder }: {
  scene: DesignScene;
  ids: readonly string[];
  select: (ids: readonly string[]) => void;
  apply: (groups: DesignGroup[]) => void;
  reorder: (group: DesignGroup, forward: boolean) => void;
}) {
  const selected = scene.layers.filter(layer => ids.includes(layer.id));
  const groups = scene.groups ?? [];
  const group = groups.find(item => item.members.some(id => ids.includes(id)));
  const complete = group && selected.length === group.members.length && group.members.every(id => ids.includes(id));
  return <div role="group" aria-label="مجموعات التصميم">
    {groups.length > 0 && <label>المجموعة
      <select aria-label="المجموعة" value={complete ? group.id : ""} onChange={event => {
        const next = groups.find(item => item.id === event.target.value);
        if (next) select(next.members);
      }}>
        <option value="" disabled>اختر مجموعة</option>
        {groups.map((item, index) => <option key={item.id} value={item.id}>مجموعة {index + 1}</option>)}
      </select>
    </label>}
    {selected.length >= 2 && !complete && <button type="button"
      disabled={selected.some(layer => layer.locked || layer.hidden)}
      onClick={() => apply(editDesignGroup(groups, selected.map(layer => layer.id), crypto.randomUUID()))}>
      تجميع العناصر
    </button>}
    {complete && !selected.some(layer => layer.locked || layer.hidden) && <>
      <button type="button" onClick={() => reorder(group, true)}>إلى مقدمة الطبقات</button>
      <button type="button" onClick={() => reorder(group, false)}>إلى مؤخرة الطبقات</button>
    </>}
    {group && <button type="button" onClick={() => apply(editDesignGroup(groups, group.members))}>فك التجميع</button>}
  </div>;
}
