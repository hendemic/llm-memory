import type { DsToggleChipItem } from "./components/DsToggleChipGroup.vue";

/**
 * One section of a filter panel. Every filter is keyed by an id the consumer owns, and
 * its value lives under that id in {@link DsFilterValues}:
 *
 * - `chips`: a multi-select chip set (meal types, tags). `values[id]` is a string array.
 * - `toggles`: one or more checkboxes. Each option's own `id` holds a boolean.
 */
export type DsFilterGroup =
  | {
      kind: "chips";
      id: string;
      title: string;
      options: ReadonlyArray<DsToggleChipItem>;
    }
  | {
      kind: "toggles";
      /** Section heading. Optional: a lone "Only mine" toggle needs none. */
      title?: string;
      options: ReadonlyArray<{ id: string; label: string; disabled?: boolean }>;
    };

/** Filter state keyed by filter id. Missing keys mean "not applied". */
export type DsFilterValues = Readonly<Record<string, ReadonlyArray<string> | boolean | undefined>>;

/** How many filters are applied: each chosen chip and each checked toggle counts one. */
export function dsFilterCount(values: DsFilterValues): number {
  return Object.values(values).reduce<number>(
    (n, v) => n + (Array.isArray(v) ? v.length : v === true ? 1 : 0),
    0,
  );
}

