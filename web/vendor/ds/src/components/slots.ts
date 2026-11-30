import { Comment, Fragment, Text, type VNode } from "vue";

/**
 * Whether a slot rendered anything visible. A `v-for` over an empty array yields an
 * empty fragment and a false `v-if` yields a comment, so `$slots.default` alone can't
 * tell a list with no rows from a list with rows. Call it during render only.
 */
export function hasRenderedContent(nodes: ReadonlyArray<VNode> | undefined): boolean {
  return (nodes ?? []).some((node) => {
    if (node.type === Comment) return false;
    if (node.type === Text) return String(node.children ?? "").trim() !== "";
    if (node.type === Fragment) return Array.isArray(node.children) && hasRenderedContent(node.children as VNode[]);
    return true;
  });
}
