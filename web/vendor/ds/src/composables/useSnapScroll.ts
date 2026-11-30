/**
 * Shared plumbing for the horizontal snap scrollers (DsDayPager, DsCarousel): scrolling
 * them from code without the scroll handler mistaking that for the user's own swipe.
 *
 * While a programmatic scroll is in flight, its intermediate scroll events would round
 * to the pages it passes over and write those back to the model, so the model (and
 * anything bound to it, like a week strip) would flicker through every page on the way.
 * The window ends when the scroller reaches its target, fires `scrollend`, the user
 * touches it, or a fallback timeout passes, whichever comes first.
 */

/** Longest a smooth scroll is trusted to run before scroll events count as the user's again. */
const SMOOTH_WINDOW_MS = 1000;
/** Instant scrolls still fire one scroll event, a frame or two later. */
const INSTANT_WINDOW_MS = 50;
/** Sub-pixel scroll positions at fractional scaling never land exactly on target. */
const SETTLE_TOLERANCE_PX = 2;

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useProgrammaticScroll(target: () => HTMLElement | null | undefined) {
  let active = false;
  let goal = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function end() {
    active = false;
    clearTimeout(timer);
  }

  /** Scroll to `left` (clamped). Smooth unless asked not to or the user prefers reduced motion. */
  function scrollTo(left: number, smooth: boolean) {
    const el = target();
    if (!el) return;
    goal = Math.max(0, Math.min(left, el.scrollWidth - el.clientWidth));
    if (Math.abs(el.scrollLeft - goal) < SETTLE_TOLERANCE_PX) return;
    const animate = smooth && !prefersReducedMotion();
    active = true;
    clearTimeout(timer);
    timer = setTimeout(end, animate ? SMOOTH_WINDOW_MS : INSTANT_WINDOW_MS);
    el.scrollTo({ left: goal, behavior: animate ? "smooth" : "instant" });
  }

  /**
   * Call first thing in the scroll handler. True while the scroll is ours, in which case
   * the handler should ignore it. Arriving at the goal closes the window.
   */
  function isProgrammatic(el: HTMLElement) {
    if (!active) return false;
    if (Math.abs(el.scrollLeft - goal) < SETTLE_TOLERANCE_PX) end();
    return true;
  }

  return { scrollTo, isProgrammatic, end };
}
