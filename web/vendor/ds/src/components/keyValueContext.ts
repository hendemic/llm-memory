import type { InjectionKey } from "vue";

/** What `DsKeyValueList` tells its rows. */
export interface DsKeyValueContext {
  variant: () => "metadata" | "line-items";
  placeholder: () => string;
  emptyLabel: () => string;
}

export const dsKeyValueKey: InjectionKey<DsKeyValueContext> = Symbol("ds-key-value");
