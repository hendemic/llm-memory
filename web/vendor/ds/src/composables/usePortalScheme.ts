import { onMounted, type Ref, ref, watch } from "vue";

/**
 * Portaled overlays escape any `data-theme` island their owner lives in. This reads
 * the resolved `color-scheme` at the overlay's source (`anchor`) whenever it opens, so
 * the overlay can put it back on an element it owns inside the portal.
 *
 * Returns `undefined` for the unforced "light dark" scheme: `<body>` resolves that the
 * same way, so nothing needs carrying across.
 */
export function usePortalScheme(anchor: Ref<Element | null | undefined>, open: Ref<boolean>) {
  const scheme = ref<"light" | "dark">();

  function read() {
    const el = anchor.value;
    if (!el) return;
    const cs = getComputedStyle(el).colorScheme;
    scheme.value = cs === "light" || cs === "dark" ? cs : undefined;
  }

  // flush: "sync" so the scheme is in place before the portal renders its first frame.
  watch(open, (next) => next && read(), { flush: "sync" });
  onMounted(() => open.value && read());

  return scheme;
}
