import type { InjectionKey } from "vue";

/**
 * Lets a DsMenuItem hand its action to the DsMenu root, which runs it only after the
 * menu has closed and returned focus. The item can't emit then: it has unmounted with
 * the menu content, and Vue drops emits from unmounted components.
 */
export interface DsMenuContext {
  runAfterClose: (action: () => void) => void;
}

export const dsMenuKey: InjectionKey<DsMenuContext> = Symbol("DsMenu");
