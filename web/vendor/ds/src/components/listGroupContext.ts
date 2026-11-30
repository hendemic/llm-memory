import type { InjectionKey } from "vue";

/** What `DsListGroup` tells its `DsListRow`s about the list they're in. */
export interface DsListContext {
  variant: () => "divided" | "separated";
  density: () => "comfortable" | "dense";
  /** True when the group is a reka Listbox, so rows render as its options. */
  selectable: () => boolean;
}

export const dsListKey: InjectionKey<DsListContext> = Symbol("ds-list");
