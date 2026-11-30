import { computed, type MaybeRefOrGetter, toValue } from "vue";
import type { IsoDate } from "../components/DsWeekStrip.vue";

const EMPTY: readonly never[] = Object.freeze([]);

const sameItems = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Indexes a flat list into week-grid cells and returns the `cellItems(day, row)`
 * function `DsWeekGrid` wants. One pass per data change instead of a filter per cell
 * per render, and, more importantly, **stable arrays**: a cell whose items didn't
 * change gets back the very same array, so only the cells that changed re-render.
 * Every empty cell shares one frozen empty array.
 *
 *   const cellItems = useCellItems(entries, (e) => (e.day ? { day: e.day, row: e.meal } : null),
 *     (a, b) => a.position - b.position);
 *   <DsWeekGrid :cell-items="cellItems"> <template #cell="{ items }"> …
 *
 * Items for which `cellOf` returns `null` (e.g. unscheduled ones) are left out. The
 * returned function is itself stable, so pass it straight through; an inline arrow
 * in the template would change identity on every render.
 */
export function useCellItems<T, R extends string>(
  items: MaybeRefOrGetter<readonly T[]>,
  cellOf: (item: T) => { day: IsoDate; row: R } | null | undefined,
  compare?: (a: T, b: T) => number
): (day: IsoDate, row: R) => readonly T[] {
  const key = (day: IsoDate, row: R) => `${day}|${row}`;
  let previous = new Map<string, readonly T[]>();

  const index = computed(() => {
    const next = new Map<string, T[]>();
    for (const item of toValue(items)) {
      const cell = cellOf(item);
      if (!cell) continue;
      const k = key(cell.day, cell.row);
      const list = next.get(k);
      if (list) list.push(item);
      else next.set(k, [item]);
    }
    const stable = new Map<string, readonly T[]>(
      [...next].map(([k, list]) => {
        if (compare) list.sort(compare);
        const old = previous.get(k);
        return [k, old && sameItems(old, list) ? old : list];
      })
    );
    previous = stable;
    return stable;
  });

  return (day, row) => index.value.get(key(day, row)) ?? EMPTY;
}
