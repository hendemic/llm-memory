<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from "vue";
import { prefersReducedMotion, useProgrammaticScroll } from "../composables/useSnapScroll";
import type { IsoDate } from "./DsWeekStrip.vue";

/**
 * Horizontal snap pager with one page per day: the mobile planner's day view. Bind the
 * same `v-model` as a `DsWeekStrip` and the two stay in sync: tapping a day scrolls the
 * pager there, and swiping the pager selects the day it settles on.
 *
 * Pulling past the first or last day flips the week. The pager emits `prev-week` /
 * `next-week` and never owns the week itself. A forward flip should land on the new
 * week's first day and a backward flip on its last, so the motion reads as continuous.
 * The consumer order is: **change the week, then set the day on `nextTick`**. If the
 * app resets the selected day whenever the week changes (e.g. to today), setting it in
 * the same tick would be overwritten by that reset.
 *
 *     function onNextWeek() {
 *       weekStart.value = addDays(weekStart.value, 7);
 *       nextTick(() => (day.value = weekStart.value));
 *     }
 *
 * When `days` change the pager jumps to the selected day without animating, so a week
 * flip never scrolls across the whole week. LTR only.
 *
 * Slot: default `{ day, index, selected }`, rendered once per page.
 */
const {
  days,
  locale = "en-US",
  weekFlip = true,
  label = "Days",
} = defineProps<{
  days: ReadonlyArray<IsoDate>;
  /** Formats each page's accessible name. */
  locale?: string;
  /** Pulling past either end flips the week. Turn off for a fixed range of days. */
  weekFlip?: boolean;
  label?: string;
}>();

const emit = defineEmits<{ "prev-week": []; "next-week": [] }>();
defineSlots<{ default?: (props: { day: IsoDate; index: number; selected: boolean }) => unknown }>();

const model = defineModel<IsoDate>({ required: true });

const pagerRef = useTemplateRef<HTMLElement>("pager");
const programmatic = useProgrammaticScroll(() => pagerRef.value);

const pageLabelFmt = computed(
  () => new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
);
const pageLabel = (iso: IsoDate) => pageLabelFmt.value.format(new Date(`${iso}T00:00:00Z`));

// ── Model ↔ scroll position ─────────────────────────────────────────────────

function scrollToDay(day: IsoDate, smooth: boolean) {
  const el = pagerRef.value;
  const index = days.indexOf(day);
  if (!el || index < 0) return;
  programmatic.scrollTo(index * el.clientWidth, smooth);
}

// True for one frame after the pager's own scroll sets the model, so the model watcher
// doesn't issue a redundant scrollTo that fights the browser's snap settle (it shows up
// as a small jump at the end of a swipe).
let modelFromScroll = false;
// True for one frame after `days` change: the next positioning is a jump, not a scroll
// across the whole week (the consumer sets the landing day on nextTick after a flip).
let daysJustChanged = false;

function onScroll() {
  const el = pagerRef.value;
  if (!el || programmatic.isProgrammatic(el)) return;
  const day = days[Math.round(el.scrollLeft / el.clientWidth)];
  if (!day || day === model.value) return;
  modelFromScroll = true;
  model.value = day;
  requestAnimationFrame(() => (modelFromScroll = false));
}

watch(
  () => days.join(),
  () => {
    daysJustChanged = true;
    requestAnimationFrame(() => (daysJustChanged = false));
    scrollToDay(model.value, false);
  },
  { flush: "post" }
);

watch(
  model,
  (day) => {
    if (modelFromScroll) return;
    scrollToDay(day, !daysJustChanged);
  },
  { flush: "post" }
);

// Open on the selected day rather than scrolling to it, and re-align after a resize
// (rotation, a sidebar collapsing), where the old scrollLeft no longer lands on a page.
let resizeObserver: ResizeObserver | undefined;
onMounted(() => {
  nextTick(() => scrollToDay(model.value, false));
  const el = pagerRef.value;
  if (!el) return;
  let width = el.clientWidth;
  resizeObserver = new ResizeObserver(() => {
    if (el.clientWidth === width) return;
    width = el.clientWidth;
    scrollToDay(model.value, false);
  });
  resizeObserver.observe(el);
});
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  clearTimeout(settleTimer);
});

// ── Edge overscroll → week flip ─────────────────────────────────────────────
//
// The native snap pager handles day-to-day swipes. This only engages when the pager is
// already at its first or last page and the finger keeps pulling past that edge.
//
// Passive *touch* events, not pointer events: iOS Safari hands a horizontal pan to the
// compositor and JS then gets pointercancel instead of pointermove. Touch events keep
// firing in passive mode alongside the native pan, so the gesture is observed in
// parallel with the snap scroll. Nothing calls preventDefault (passive forbids it, and
// it isn't needed): `overscroll-behavior-x: contain` stops the browser's own edge
// stretch, so the translate below is the only "pulling past the end" feedback.

/** Finger travel past the edge that commits a flip, as a fraction of the pager width. */
const COMMIT_RATIO = 0.1;
/** Release speed (px/ms) that commits a flip regardless of distance: a quick flick. */
const FLICK_PX_PER_MS = 0.4;
/** Movement before the gesture is classified, so taps and jitter never engage it. */
const ENGAGE_PX = 8;
/** The content moves at half the finger's speed, which makes the stretch feel weighty. */
const RESISTANCE = 0.5;
/** A release this long after the last move is a hold, not a flick. */
const FLICK_MAX_AGE_MS = 100;
/** Fallback if `transitionend` never arrives (tab hidden mid-animation, style changes). */
const SETTLE_FALLBACK_MS = 400;

type Direction = "prev" | "next";

let startX = 0;
let startY = 0;
let tracking = false;
let direction: Direction | null = null;
let offset = 0;
let settling = false;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
let lastX = 0;
let lastTime = 0;
let velocity = 0;

// The translate is written straight to the element instead of bound in the template:
// it changes on every touchmove sample (~60/s), and as reactive state it would re-render
// every page of the pager per sample. The element is its only consumer.
function setOffset(px: number) {
  offset = px;
  const el = pagerRef.value;
  if (el) el.style.translate = px ? `${px}px 0` : "";
}

function settle() {
  const el = pagerRef.value;
  if (!el || offset === 0 || prefersReducedMotion()) {
    setOffset(0);
    return;
  }
  // Re-entry guard: a new touch during the snap-back is ignored (see onTouchStart).
  settling = true;
  el.dataset.settling = "";
  setOffset(0);
  const done = (e?: TransitionEvent) => {
    // transitionend bubbles; a card's own transition inside a page isn't ours.
    if (e && e.target !== el) return;
    settling = false;
    delete el.dataset.settling;
    clearTimeout(settleTimer);
    el.removeEventListener("transitionend", done);
  };
  el.addEventListener("transitionend", done);
  settleTimer = setTimeout(() => done(), SETTLE_FALLBACK_MS);
}

/** Snap settles a few pixels short of the edge at fractional scaling. */
const EDGE_SLOP_PX = 4;
const atStart = (el: HTMLElement) => el.scrollLeft <= EDGE_SLOP_PX;
const atEnd = (el: HTMLElement) => el.scrollLeft + el.clientWidth >= el.scrollWidth - EDGE_SLOP_PX;

function onTouchStart(e: TouchEvent) {
  // A touch hands scrolling back to the user, even mid programmatic scroll.
  programmatic.end();
  const touch = e.touches[0];
  if (!weekFlip || e.touches.length !== 1 || !touch || settling) {
    tracking = false;
    return;
  }
  startX = lastX = touch.clientX;
  startY = touch.clientY;
  lastTime = performance.now();
  velocity = 0;
  direction = null;
  tracking = true;
}

function onTouchMove(e: TouchEvent) {
  const touch = e.touches[0];
  const el = pagerRef.value;
  if (!tracking || !touch || !el) return;
  const dx = touch.clientX - startX;

  if (!direction) {
    if (Math.abs(dx) < ENGAGE_PX) return;
    const verticalDominant = Math.abs(dx) <= Math.abs(touch.clientY - startY);
    if (!verticalDominant && dx > 0 && atStart(el)) direction = "prev";
    else if (!verticalDominant && dx < 0 && atEnd(el)) direction = "next";
    else {
      // A vertical scroll, or a mid-pager swipe the native snap handles: let it go.
      tracking = false;
      return;
    }
  }

  const pull = direction === "prev" ? Math.max(0, dx) : Math.min(0, dx);
  if (!prefersReducedMotion()) setOffset(pull * RESISTANCE);
  else offset = pull * RESISTANCE;

  // Only the latest sample matters: the release velocity decides a flick, not the average.
  const now = performance.now();
  if (now > lastTime) velocity = (touch.clientX - lastX) / (now - lastTime);
  lastX = touch.clientX;
  lastTime = now;
}

function onTouchEnd() {
  if (!tracking) return;
  tracking = false;
  const dir = direction;
  direction = null;
  if (!dir) return;

  const el = pagerRef.value;
  const width = el?.clientWidth ?? window.innerWidth;
  // `offset` has the resistance applied; compare in finger pixels.
  const pulled = Math.abs(offset) / RESISTANCE >= width * COMMIT_RATIO;
  const fresh = performance.now() - lastTime <= FLICK_MAX_AGE_MS;
  const flicked = fresh && (dir === "next" ? velocity <= -FLICK_PX_PER_MS : velocity >= FLICK_PX_PER_MS);

  settle();
  if (!pulled && !flicked) return;
  if (dir === "next") emit("next-week");
  else emit("prev-week");
}

function onTouchCancel() {
  if (!tracking) return;
  tracking = false;
  direction = null;
  settle();
}
</script>

<template>
  <div
    ref="pager"
    class="ds-day-pager"
    role="group"
    :aria-label="label"
    @scroll.passive="onScroll"
    @touchstart.passive="onTouchStart"
    @touchmove.passive="onTouchMove"
    @touchend.passive="onTouchEnd"
    @touchcancel.passive="onTouchCancel"
  >
    <section
      v-for="(day, index) in days"
      :key="day"
      class="ds-day-pager__page"
      :aria-label="pageLabel(day)"
      :data-selected="day === model ? '' : undefined"
    >
      <slot :day="day" :index="index" :selected="day === model" />
    </section>
  </div>
</template>

<style>
@layer components {
  .ds-day-pager {
    --_gutter: var(--ds-space-5);
    display: flex;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    /* The edge pull is our own translate; the browser's stretch (or chaining to a parent
       scroller, or the history swipe) would compete with it. */
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .ds-day-pager::-webkit-scrollbar {
    display: none;
  }
  /* Set by script for the snap-back only; while the finger is down it tracks 1:1. */
  .ds-day-pager[data-settling] {
    transition: translate var(--ds-duration-base) var(--ds-ease);
  }
  .ds-day-pager__page {
    flex: 0 0 100%;
    box-sizing: border-box;
    min-width: 0;
    padding-inline: var(--_gutter);
    scroll-snap-align: center;
    /* One day per swipe, however hard the flick. */
    scroll-snap-stop: always;
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-day-pager[data-settling] {
      transition: none;
    }
  }
}
</style>
