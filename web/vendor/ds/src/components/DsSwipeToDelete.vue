<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

/**
 * Swipe a row left to delete it (touch only). The row follows the finger up to `max`
 * px, revealing a danger layer with a trash icon; letting go past `threshold` emits
 * `delete`, anything less springs back. The gesture locks to an axis after 5px, so a
 * mostly vertical drag scrolls the page as usual: only horizontal moves are captured.
 *
 * Swiping isn't discoverable and can't be done with a keyboard or screen reader, so
 * there's always a real delete button too. It's visually hidden until it takes
 * keyboard focus, when it appears at the row's end. Name it with `label`
 * ("Delete Chickpeas").
 *
 * The component only reports intent; remove the row (or confirm first) in `@delete`.
 */
const {
  label,
  disabled = false,
  threshold = 80,
  max = 150,
} = defineProps<{
  /** Accessible name of the delete button. */
  label: string;
  disabled?: boolean;
  /** Distance in px past which releasing deletes. */
  threshold?: number;
  /** Furthest the row travels, in px. */
  max?: number;
}>();

const emit = defineEmits<{ delete: [] }>();

// Movement before the gesture commits to an axis, in px.
const AXIS_LOCK = 5;

const offset = ref(0);
const springing = ref(false);
// The reveal layer only exists mid-gesture, so nothing can bleed at rest.
const revealed = computed(() => offset.value < 0 || springing.value);
const armed = computed(() => offset.value <= -threshold);

const content = useTemplateRef<HTMLElement>("content");
let startX = 0;
let startY = 0;
let axis: "x" | "y" | null = null;
let tracking = false;

function onTouchStart(event: TouchEvent) {
  const touch = event.touches[0];
  if (disabled || !touch || event.touches.length > 1) return;
  tracking = true;
  startX = touch.clientX;
  startY = touch.clientY;
  axis = null;
  springing.value = false;
}

function onTouchMove(event: TouchEvent) {
  const touch = event.touches[0];
  if (!tracking || !touch) return;
  const dx = touch.clientX - startX;
  const dy = touch.clientY - startY;
  if (!axis && (Math.abs(dx) > AXIS_LOCK || Math.abs(dy) > AXIS_LOCK)) {
    axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
  }
  if (axis !== "x") return;
  // The horizontal gesture owns this touch now; keep the page from scrolling under it.
  event.preventDefault();
  offset.value = Math.min(0, Math.max(-max, dx));
}

function onTouchEnd() {
  if (!tracking) return;
  tracking = false;
  if (armed.value) emit("delete");
  springBack();
}

function springBack() {
  if (offset.value === 0) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  springing.value = !reduced;
  offset.value = 0;
}

function onTransitionEnd(event: TransitionEvent) {
  if (event.target === content.value) springing.value = false;
}

// touchstart is passive (it never blocks scrolling); touchmove can't be, because it
// has to cancel scrolling once the swipe is horizontal.
onMounted(() => {
  const el = content.value;
  if (!el) return;
  el.addEventListener("touchstart", onTouchStart, { passive: true });
  el.addEventListener("touchmove", onTouchMove, { passive: false });
  el.addEventListener("touchend", onTouchEnd);
  el.addEventListener("touchcancel", onTouchEnd);
});
onBeforeUnmount(() => {
  const el = content.value;
  if (!el) return;
  el.removeEventListener("touchstart", onTouchStart);
  el.removeEventListener("touchmove", onTouchMove);
  el.removeEventListener("touchend", onTouchEnd);
  el.removeEventListener("touchcancel", onTouchEnd);
});
</script>

<template>
  <div class="ds-swipe" :data-swiping="revealed || undefined" :data-springing="springing || undefined">
    <div
      v-if="revealed"
      class="ds-swipe__reveal"
      :style="{ '--_travel': `${-offset}px` }"
      :data-armed="armed || undefined"
      aria-hidden="true"
    >
      <Trash2 :size="20" :stroke-width="1.75" />
    </div>
    <div
      ref="content"
      class="ds-swipe__content"
      :data-springing="springing || undefined"
      :style="offset !== 0 ? { transform: `translateX(${offset}px)` } : undefined"
      @transitionend="onTransitionEnd"
      @transitioncancel="onTransitionEnd"
    >
      <slot />
    </div>
    <button v-if="!disabled" type="button" class="ds-swipe__delete" :aria-label="label" @click="emit('delete')">
      <Trash2 :size="18" :stroke-width="1.75" aria-hidden="true" />
    </button>
  </div>
</template>

<style>
@layer components {
  .ds-swipe {
    --_delete-size: var(--ds-control-height-sm);
    position: relative;
    border-radius: var(--ds-radius-container);
  }
  /* Clip only mid-gesture: at rest, focus rings inside the row must not be cut off. */
  .ds-swipe[data-swiping] {
    overflow: hidden;
  }
  /* Only as wide as the gap the row has opened (plus a radius tucked under the row),
     so no danger shows through the row's rounded far corners. */
  .ds-swipe__reveal {
    position: absolute;
    inset: 0 0 0 auto;
    width: calc(var(--_travel, 0px) + var(--ds-radius-container));
    border-radius: var(--ds-radius-container);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-inline-end: var(--ds-space-5);
    background: var(--ds-danger);
    color: var(--ds-text-on-danger);
  }
  .ds-swipe__content {
    position: relative;
    /* Opaque, so the danger layer only shows where the row has moved away. */
    background: var(--ds-background);
    touch-action: pan-y;
  }
  /* The reveal narrows in step with the row sliding home. */
  .ds-swipe__content[data-springing] {
    transition: transform var(--ds-duration-base) var(--ds-ease);
  }
  .ds-swipe[data-springing] > .ds-swipe__reveal {
    transition: width var(--ds-duration-base) var(--ds-ease);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-swipe__content[data-springing],
    .ds-swipe[data-springing] > .ds-swipe__reveal {
      transition: none;
    }
  }

  /* The keyboard and screen-reader path: hidden until focused, then a quiet danger
     button at the row's end (destructive, outline form). */
  .ds-swipe__delete {
    position: absolute;
    top: 50%;
    right: var(--ds-space-1);
    display: inline-grid;
    place-items: center;
    width: var(--_delete-size);
    height: var(--_delete-size);
    padding: 0;
    border: 1px solid var(--ds-danger);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-background);
    color: var(--ds-danger);
    translate: 0 -50%;
    cursor: pointer;
    clip-path: inset(50%);
    opacity: 0;
  }
  .ds-swipe__delete:focus-visible {
    clip-path: none;
    opacity: 1;
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: calc(-1 * var(--ds-ring-width) - 1px);
  }
}
</style>
