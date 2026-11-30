import type { InjectionKey } from "vue";

/**
 * Provided by `DsWeekGrid` (a `role="grid"`): a `DsDropCell` inside is a `gridcell`;
 * on its own (a flex-pool column) it's a labelled `group` instead.
 */
export const dsGridKey: InjectionKey<boolean> = Symbol("ds-grid");
