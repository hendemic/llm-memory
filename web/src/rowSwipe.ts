import { computed, onBeforeUnmount, onMounted, ref, type Ref } from "vue";

export type SwipeAction = "delete" | "review" | "core";

// A drag this far down or up is a scroll, and stays one.
const SCROLL_LOCK = 8;
// A swipe starts only after this much sideways travel, clearly more sideways than vertical, so a
// thumb drifting during a tap or a scroll doesn't move the row. The row then starts from rest.
const SWIPE_START = 28;
/** Distance past which letting go acts. */
const SHORT = 80;
/** Furthest a row travels to the left. */
const MAX_LEFT = 150;

/**
 * Touch swipes on a list row, after DsSwipeToDelete (which only goes left): left deletes, a short
 * swipe right marks reviewed and a long one toggles core. The row follows the finger; letting go
 * past a threshold reports the action, anything less springs back. A mostly vertical drag scrolls
 * the page as usual. Every action also has a button in the details, so nothing is swipe-only.
 */
export function useRowSwipe(row: Readonly<Ref<HTMLElement | null>>, enabled: () => boolean, onAction: (action: SwipeAction) => void) {
  const offset = ref(0);
  const springing = ref(false);
  const long = ref(0);
  // What letting go now would do, and what the reveal shows while the row is on its way back.
  const shown = ref<SwipeAction>("delete");
  const armed = computed(() => Math.abs(offset.value) >= SHORT);
  const revealed = computed(() => offset.value !== 0 || springing.value);

  let startX = 0;
  let startY = 0;
  let axis: "x" | "y" | null = null;
  let originX = 0;
  let tracking = false;

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    if (!enabled() || !touch || event.touches.length > 1 || !row.value) return;
    tracking = true;
    startX = touch.clientX;
    startY = touch.clientY;
    axis = null;
    springing.value = false;
    const width = row.value.clientWidth;
    long.value = Math.max(2 * SHORT, width * 0.5);
  }

  function onTouchMove(event: TouchEvent) {
    const touch = event.touches[0];
    if (!tracking || !touch) return;
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (!axis) {
      if (Math.abs(dx) >= SWIPE_START && Math.abs(dx) > 2 * Math.abs(dy)) {
        axis = "x";
        originX = touch.clientX;
      } else if (Math.abs(dy) > SCROLL_LOCK) axis = "y";
    }
    if (axis !== "x") return;
    // The horizontal gesture owns this touch now; keep the page from scrolling under it.
    event.preventDefault();
    const next = Math.max(-MAX_LEFT, Math.min(long.value * 1.3, touch.clientX - originX));
    const action: SwipeAction = next < 0 ? "delete" : next >= long.value ? "core" : "review";
    const wasArmed = armed.value;
    offset.value = next;
    // A tick when letting go starts to mean something, and again when it changes meaning.
    if (armed.value && (!wasArmed || action !== shown.value)) navigator.vibrate?.(10);
    shown.value = action;
  }

  function onTouchEnd(event: TouchEvent) {
    if (!tracking) return;
    tracking = false;
    if (armed.value && event.type === "touchend") onAction(shown.value);
    if (offset.value === 0) return;
    springing.value = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    offset.value = 0;
  }

  // touchstart is passive; touchmove can't be, because it cancels scrolling once the swipe is horizontal.
  onMounted(() => {
    const el = row.value;
    if (!el) return;
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
  });
  onBeforeUnmount(() => {
    const el = row.value;
    if (!el) return;
    el.removeEventListener("touchstart", onTouchStart);
    el.removeEventListener("touchmove", onTouchMove);
    el.removeEventListener("touchend", onTouchEnd);
    el.removeEventListener("touchcancel", onTouchEnd);
  });

  return { offset, springing, revealed, armed, shown, settle: () => (springing.value = false) };
}
