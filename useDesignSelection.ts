import { useState } from "react";

export function useDesignSelection<Id extends string>(initial?: Id) {
  const [ids, setIds] = useState<Id[]>(initial === undefined ? [] : [initial]);
  const select = (id?: Id) => setIds(id === undefined ? [] : [id]);
  const toggle = (id: Id) => setIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const extend = (id: Id) => setIds(current => [...current.filter(item => item !== id), id]);
  return { ids, setIds, selected: ids.at(-1), select, toggle, extend, forGesture: (id: Id) => ids.includes(id) ? ids : [id] };
}
