export type DesignGroup = { id: string; members: string[]; locked?: boolean; hidden?: boolean };

export function validDesignGroups(value: unknown, elementIds: readonly string[]): value is DesignGroup[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > elementIds.length / 2) return false;
  const elements = new Set(elementIds);
  const groups = new Set<string>();
  const used = new Set<string>();
  for (const group of value) {
    if (!group || Object.keys(group).some(key => !["id","members","locked","hidden"].includes(key)) ||
        (group.locked !== undefined && typeof group.locked !== "boolean") ||
        (group.hidden !== undefined && typeof group.hidden !== "boolean") || typeof group.id !== "string" || !/^[a-z\d-]{1,64}$/i.test(group.id) ||
        groups.has(group.id) || elements.has(group.id) || !Array.isArray(group.members) || group.members.length < 2) return false;
    groups.add(group.id);
    for (const member of group.members) {
      if (typeof member !== "string" || !elements.has(member) || used.has(member)) return false;
      used.add(member);
    }
  }
  return true;
}

export function withoutGroupMembers(groups: readonly DesignGroup[], ids: readonly string[]): DesignGroup[] {
  return groups.map(group => ({ ...group, members: group.members.filter(id => !ids.includes(id)) }))
    .filter(group => group.members.length >= 2);
}

export function editDesignGroup(groups: readonly DesignGroup[], selected: readonly string[], id?: string): DesignGroup[] {
  if (!id) return groups.filter(group => !group.members.some(member => selected.includes(member)));
  return [...withoutGroupMembers(groups, selected), { id, members: [...selected] }];
}

export function reorderDesignGroup<T>(layers: readonly T[], getId: (layer: T) => string,
  group: DesignGroup, forward: boolean): T[] {
  const members = new Set(group.members);
  const selected = layers.filter(layer => members.has(getId(layer)));
  const rest = layers.filter(layer => !members.has(getId(layer)));
  return forward ? [...rest, ...selected] : [...selected, ...rest];
}

export function duplicateDesignGroup<T>(layers: readonly T[], getId: (layer: T) => string,
  group: DesignGroup, clone: (layer: T) => T) {
  const copies = layers.filter(layer => group.members.includes(getId(layer))).map(clone);
  if (copies.length !== group.members.length) return null;
  return { copies, group: { id: crypto.randomUUID(), members: copies.map(getId) } };
}


export function groupMemberState(groups: readonly DesignGroup[] | undefined, id: string) {
  return groups?.find(group => group.members.includes(id));
}
