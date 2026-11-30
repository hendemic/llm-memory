import type { InjectionKey } from "vue";

/** Present inside a `DsStatGrid`, whose `<dl>` a tile's `<dt>`/`<dd>` belong to. */
export const dsStatGridKey: InjectionKey<boolean> = Symbol("ds-stat-grid");
