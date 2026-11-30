/*
 * Insertion points for `DsInsertGutter`. A gutter offers "insert here" above every
 * element inside it that carries its marker. Markers are scoped so gutters can nest (a
 * list of groups with its own gutter, each group with one too) without one picking up
 * the other's points. The key is opaque to the gutter: it's handed back on insert.
 */
import type { InjectionKey } from "vue";

export const DS_INSERT_SCOPE_ATTR = "data-ds-insert";
export const DS_INSERT_KEY_ATTR = "data-ds-insert-key";

/** Attributes that make an element an insertion point (above it) for the `scope` gutter. */
export function dsInsertMarker(scope: string, key: string): Record<string, string> {
  return { [DS_INSERT_SCOPE_ATTR]: scope, [DS_INSERT_KEY_ATTR]: key };
}

/** How deeply gutters are nested here, so an inner gutter's strip stacks above its parent's. */
export const insertGutterDepthKey: InjectionKey<number> = Symbol("ds-insert-gutter-depth");
