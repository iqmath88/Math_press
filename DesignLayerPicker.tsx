type DesignLayer = { id: string; label: string };

export default function DesignLayerPicker({ layers, selected, onSelect }: {
  layers: DesignLayer[];
  selected?: string;
  onSelect: (id: string) => void;
}) {
  return <label>العنصر المحدد
    <select value={layers.some(layer => layer.id === selected) ? selected : ""}
      onChange={event => { if (event.target.value) onSelect(event.target.value); }}>
      <option value="" disabled>اختر عنصراً</option>
      {layers.map(layer => <option key={layer.id} value={layer.id}>{layer.label}</option>)}
    </select>
  </label>;
}
