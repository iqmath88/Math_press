import { editDesignGroup, type DesignGroup } from "./designGroups";
import { useState, type FormEvent } from "react";
import { transformDesignGroup, type DesignScene, type GroupGeometry } from "./designScene";

export function DesignGroupTools({ scene, ids, select, apply, reorder, transform, operations }: {
  scene: DesignScene;
  ids: readonly string[];
  select: (ids: readonly string[]) => void;
  apply: (groups: DesignGroup[]) => void;
  transform: (geometry: Map<string, GroupGeometry>) => boolean;
  operations: (group: DesignGroup) => { duplicate?: () => void; remove?: () => void; reason?: string };
  reorder: (group: DesignGroup, forward: boolean) => void;
}) {
  const [error, setError] = useState("");
  const selected = scene.layers.filter(layer => ids.includes(layer.id));
  const groups = scene.groups ?? [];
  const group = groups.find(item => item.members.some(id => ids.includes(id)));
  const complete = group && selected.length === group.members.length && group.members.every(id => ids.includes(id));
  const actions = complete ? operations(group) : undefined;
  const submitTransform = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!group) return;
    const data = new FormData(event.currentTarget);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    const geometry = transformDesignGroup(scene, group, action === "rotate"
      ? { kind: "rotate", degrees: Number(data.get("degrees")) }
      : { kind: "scale", factor: Number(data.get("scale")) / 100 });
    setError(geometry && transform(geometry) ? "" : "يتجاوز التحويل حدود الصفحة أو قيود أبعاد العناصر.");
  };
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
    {complete && <>
      <button type="button" onClick={() => apply(groups.map(item => item === group ? { ...item, locked: !item.locked } : item))}>
        {group.locked ? "إلغاء قفل المجموعة" : "قفل المجموعة"}
      </button>
      <button type="button" onClick={() => apply(groups.map(item => item === group ? { ...item, hidden: !item.hidden } : item))}>
        {group.hidden ? "إظهار المجموعة" : "إخفاء المجموعة"}
      </button>
    </>}
    {complete && !selected.some(layer => layer.locked || layer.hidden) && <>
      <button type="button" onClick={() => reorder(group, true)}>إلى مقدمة الطبقات</button>
      <button type="button" onClick={() => reorder(group, false)}>إلى مؤخرة الطبقات</button>
      <button type="button" disabled={!actions?.duplicate} title={actions?.reason} onClick={actions?.duplicate}>تكرار المجموعة</button>
      <button type="button" disabled={!actions?.remove} title={actions?.reason} onClick={actions?.remove}>حذف المجموعة وعناصرها</button>
      {actions?.reason && <small>{actions.reason}</small>}
      <details>
        <summary>تحويل المجموعة بدقة</summary>
        <form key={group.id} onSubmit={submitTransform}>
          <label>تحجيم متناسب (%) <input name="scale" type="number" min="1" max="500" defaultValue="100" required/></label>
          <button type="submit" value="scale">تحجيم المجموعة</button>
          <label>زاوية التدوير بالدرجات <input name="degrees" type="number" min="-360" max="360" defaultValue="0" step="any" required/></label>
          <button type="submit" value="rotate">تدوير المجموعة</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </details>
    </>}
    {group && !group.locked && <button type="button" onClick={() => apply(editDesignGroup(groups, group.members))}>فك التجميع</button>}
  </div>;
}
