/*
 * Framework-free reorder logic behind `useSortable`: turning "the pointer is in this
 * gap" into a reorder/move intent, and applying an intent to data. Kept pure so
 * consumers can reuse `dsApplySortIntent` for optimistic updates and test it alone.
 */
import type { DsListGroup, DsListIndex } from "./listGroups";

/**
 * A gap in a group's list as it's rendered right now, dragged items included:
 * `slot` 0 is above the first row, `slot` n is below the last. It's where the drop
 * indicator draws, and the commit is derived from it, so what you see is what lands.
 */
export interface DsSortSlot<G extends string = string> {
  group: G;
  slot: number;
}

interface IntentBase<Id> {
  /** Every item being moved, in list order (a multi-selection can span groups). */
  ids: Id[];
  /** Insertion index in the target group once the moved items are taken out of it. */
  index: number;
  /** The item the moved block lands in front of, or `null` for the end of the group. */
  beforeId: Id | null;
}

/**
 * What a drop asks for. The list never changes data itself: apply the intent
 * (optimistically, e.g. with `dsApplySortIntent`) and re-render.
 * - `reorder`: every moved item already lives in `group`.
 * - `move`: at least one item comes from another group (`from` lists the sources).
 */
export type DsSortIntent<Id extends string = string, G extends string = string> =
  | (IntentBase<Id> & { kind: "reorder"; group: G })
  | (IntentBase<Id> & { kind: "move"; from: G[]; to: G });

/** The group an intent lands in, whichever kind it is. */
export const dsIntentTarget = <Id extends string, G extends string>(intent: DsSortIntent<Id, G>): G =>
  intent.kind === "reorder" ? intent.group : intent.to;

/**
 * The gap under `clientY` among `rows` (the group's rendered rows, in order): the top
 * half of a row is the gap above it, the bottom half the gap below.
 */
export const dsSlotAt = (rows: readonly Element[], clientY: number) => {
  const at = rows.findIndex((row) => {
    const rect = row.getBoundingClientRect();
    return clientY <= rect.top + rect.height / 2;
  });
  return at === -1 ? rows.length : at;
};

/**
 * The intent a drop in `target` would commit, or `null` when it wouldn't change
 * anything (dropping a row back into its own gap) or the target group is unknown.
 */
export function dsResolveSortIntent<Id extends string, G extends string>(
  index: DsListIndex<Id, G>,
  ids: readonly Id[],
  target: DsSortSlot<G>
): DsSortIntent<Id, G> | null {
  const group = index.groups.find((g) => g.key === target.group);
  if (!group || ids.length === 0) return null;
  const moving = new Set(ids);
  const beforeId = group.ids.slice(target.slot).find((id) => !moving.has(id)) ?? null;
  const remaining = group.ids.filter((id) => !moving.has(id));
  const at = beforeId === null ? remaining.length : remaining.indexOf(beforeId);
  const ordered = [...ids].sort((a, b) => (index.byId.get(a)?.flat ?? 0) - (index.byId.get(b)?.flat ?? 0));
  const from = [...new Set(ordered.map((id) => index.byId.get(id)?.group).filter((g): g is G => g !== undefined))];

  if (from.length === 1 && from[0] === target.group) {
    const next = [...remaining.slice(0, at), ...ordered, ...remaining.slice(at)];
    if (next.every((id, i) => id === group.ids[i])) return null;
    return { kind: "reorder", ids: ordered, group: target.group, index: at, beforeId };
  }
  return { kind: "move", ids: ordered, from, to: target.group, index: at, beforeId };
}

/**
 * The gap one step up (`-1`) or down (`1`) from the moved block, crossing into the
 * neighbouring group at either end. Drives keyboard reordering (Alt+Arrow).
 */
export function dsStepSlot<Id extends string, G extends string>(
  index: DsListIndex<Id, G>,
  ids: readonly Id[],
  delta: -1 | 1
): DsSortSlot<G> | null {
  const entries = ids.map((id) => index.byId.get(id)).filter((e) => e !== undefined);
  if (!entries.length) return null;
  const edge = entries.reduce((a, b) => ((delta < 0 ? b.flat < a.flat : b.flat > a.flat) ? b : a));
  const groupAt = index.groups.findIndex((g) => g.key === edge.group);
  const group = index.groups[groupAt];
  if (!group) return null;
  if (delta < 0) {
    if (edge.index > 0) return { group: group.key, slot: edge.index - 1 };
    const prev = index.groups[groupAt - 1];
    return prev ? { group: prev.key, slot: prev.ids.length } : null;
  }
  if (edge.index < group.ids.length - 1) return { group: group.key, slot: edge.index + 2 };
  const next = index.groups[groupAt + 1];
  return next ? { group: next.key, slot: 0 } : null;
}

/**
 * Applies an intent to grouped data and returns new groups (the input is untouched):
 * the moved items leave wherever they were and land, in order, at `intent.index` of
 * the target group. Use it for the optimistic update, then send the intent to the API.
 */
export function dsApplySortIntent<T, Id extends string, G extends string>(
  groups: readonly DsListGroup<T, G>[],
  intent: DsSortIntent<Id, G>,
  itemKey: (item: T) => Id
): DsListGroup<T, G>[] {
  const moving = new Set<Id>(intent.ids);
  const found = new Map<Id, T>(
    groups.flatMap((g) => g.items.filter((item) => moving.has(itemKey(item))).map((item) => [itemKey(item), item] as const))
  );
  const carried = intent.ids.map((id) => found.get(id)).filter((item): item is T => item !== undefined);
  const to = dsIntentTarget(intent);
  return groups.map((g) => {
    const kept = g.items.filter((item) => !moving.has(itemKey(item)));
    if (g.key !== to) return kept.length === g.items.length ? g : { ...g, items: kept };
    return { ...g, items: [...kept.slice(0, intent.index), ...carried, ...kept.slice(intent.index)] };
  });
}
