import type { InjectionKey } from "vue";

/**
 * Marks content as sitting inside a `DsAuthCard`, so a `DsStatusCard` in it drops its
 * own container instead of drawing a card inside a card.
 */
export const dsAuthCardKey: InjectionKey<true> = Symbol("DsAuthCard");
