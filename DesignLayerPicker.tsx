type DesignLayer = { id: string; label: string; hidden?: boolean };

export default function DesignLayerPicker({ layers, selected, selectedIds, onSelect, onToggle }: {
  layers: DesignLayer[];
  selected?: string;
  selectedIds?: readonly string[];
  onToggle?: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  return <><label>العنصر المحدد
    <select value={layers.some(layer => layer.id === selected) ? selected : ""}
      onChange={event => { if (event.target.value) onSelect(event.target.value); }}>
      <option value="" disabled>اختر عنصراً</option>
      {layers.map(layer => <option key={layer.id} value={layer.id}>{layer.label}{layer.hidden ? " · مخفي" : ""}</option>)}
    </select>
  </label>
    {onToggle && <details>
      <summary>تحديد عدة عناصر</summary>
      {layers.map(layer => <label key={layer.id}><input type="checkbox"
        checked={selectedIds?.includes(layer.id) ?? false} onChange={() => onToggle(layer.id)}/>{layer.label}</label>)}
    </details>}
  </>;
}
