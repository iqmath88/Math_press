import { arrangeDesignSelection, designArrangementCommands, type DesignScene } from "./designScene";

export function DesignArrangementTools({ scene, ids, apply, options }: {
  scene: DesignScene;
  ids: readonly string[];
  apply: (positions: ReturnType<typeof arrangeDesignSelection>) => void;
  options?: Parameters<typeof arrangeDesignSelection>[3];
}) {
  const count = scene.layers.filter(layer => ids.includes(layer.id) && !layer.hidden && !layer.locked).length;
  if (count < 2) return null;
  return <div role="group" aria-label="ترتيب العناصر المحددة">
    {designArrangementCommands.map(command => <button key={command.id} type="button"
      disabled={count < command.minimum} onClick={() => apply(arrangeDesignSelection(scene, ids, command, options))}>
      {command.label}
    </button>)}
  </div>;
}
