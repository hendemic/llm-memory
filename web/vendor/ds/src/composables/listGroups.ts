import { type MaybeRefOrGetter, toValue } from "vue";

/**
 * One ordered group of items in a grouped list (e.g. one store's shopping items).
 * `useListSelection` and `useSortable` read the same shape, so one computed can feed
 * both and the order they see can't drift apart.
 */
export interface DsListGroup<T, G extends string = string> {
  key: G;
  items: readonly T[];
}

/**
 * Where a row sits in a run of adjacent selected rows. A run renders as one block:
 * only the `first` row rounds its top corners, only the `last` its bottom ones.
 */
export type DsRunPosition = "single" | "first" | "middle" | "last";

export interface DsListIndexEntry<Id, G> {
  id: Id;
  group: G;
  /** Position within the group. */
  index: number;
  /** Position across every group, in render order. */
  flat: number;
}

/** Id-ordered view of grouped items: what both composables need from the groups. */
export interface DsListIndex<Id, G> {
  groups: ReadonlyArray<{ key: G; ids: readonly Id[] }>;
  byId: ReadonlyMap<Id, DsListIndexEntry<Id, G>>;
  flat: readonly Id[];
}

export function dsIndexGroups<T, Id, G extends string>(
  groups: MaybeRefOrGetter<readonly DsListGroup<T, G>[]>,
  itemKey: (item: T) => Id
): DsListIndex<Id, G> {
  const byId = new Map<Id, DsListIndexEntry<Id, G>>();
  const flat: Id[] = [];
  const idGroups = toValue(groups).map((g) => {
    const ids = g.items.map(itemKey);
    ids.forEach((id, index) => {
      byId.set(id, { id, group: g.key, index, flat: flat.length });
      flat.push(id);
    });
    return { key: g.key, ids };
  });
  return { groups: idGroups, byId, flat };
}
