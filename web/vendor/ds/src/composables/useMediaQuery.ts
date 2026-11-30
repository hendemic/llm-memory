import { onBeforeUnmount, onMounted, ref } from "vue";

/**
 * The md breakpoint (Tailwind's `md`), where components switch between their mobile
 * and desktop forms (e.g. `DsFilterButton`'s sheet vs. popover, `DsToaster`'s
 * placement). CSS media queries can't read custom properties, so stylesheets repeat
 * the literal `48rem`; keep them in step with this. Both are exported so a consuming
 * app's own responsive logic (an app shell's own breakpoint, say) can stay in sync
 * with the library's rather than hardcoding `48rem` again.
 */
export const DS_BREAKPOINT_MD = "48rem";
export const DS_MEDIA_MD_UP = `(min-width: ${DS_BREAKPOINT_MD})`;

/** Reactive `matchMedia`. SSR-safe: reports `false` until mounted on the server path. */
export function useMediaQuery(query: string) {
  const mql = typeof window !== "undefined" ? window.matchMedia(query) : undefined;
  const matches = ref(mql?.matches ?? false);
  const onChange = (e: MediaQueryListEvent) => (matches.value = e.matches);

  onMounted(() => {
    if (!mql) return;
    matches.value = mql.matches;
    mql.addEventListener("change", onChange);
  });
  onBeforeUnmount(() => mql?.removeEventListener("change", onChange));

  return matches;
}
