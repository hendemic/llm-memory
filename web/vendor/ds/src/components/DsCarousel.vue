<script setup lang="ts" generic="T">
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import { useProgrammaticScroll } from "../composables/useSnapScroll";

/**
 * Peek carousel: slides narrower than the track, so the neighbours show at the edges
 * (the affordance that says "there's more this way"). Each swipe moves exactly one
 * slide and settles it in the centre.
 *
 * `v-model` is the active slide's index. Pair it with `DsPaginationDots` on the same
 * model; setting the model from anywhere scrolls the carousel there.
 *
 * - `slide-width`: any CSS length or percentage of the track (default `88%`).
 * - `bleed`: the parent's inline padding (e.g. `var(--ds-space-5)`). The track extends
 *   through it to the screen edge, so peeking slides aren't cut off at the padding,
 *   while the first and last slides still line up with the page content.
 * - `item-label`: names each slide for assistive tech ("2 of 4: Lunches").
 *
 * Slot: default `{ item, index, active }`.
 */
const {
  items,
  slideWidth = "88%",
  bleed,
  label,
  itemLabel,
} = defineProps<{
  items: ReadonlyArray<T>;
  slideWidth?: string;
  bleed?: string;
  /** Accessible name for the carousel. */
  label: string;
  itemLabel?: (item: T, index: number) => string;
}>();

defineSlots<{ default?: (props: { item: T; index: number; active: boolean }) => unknown }>();

const model = defineModel<number>({ default: 0 });

const trackRef = useTemplateRef<HTMLElement>("track");
const programmatic = useProgrammaticScroll(() => trackRef.value);

const trackStyle = computed(() => ({ "--_slide-width": slideWidth, "--_bleed": bleed }));

const slideName = (item: T, index: number) => {
  const position = `${index + 1} of ${items.length}`;
  return itemLabel ? `${position}: ${itemLabel(item, index)}` : position;
};

function slideEls(el: HTMLElement) {
  return Array.from(el.children) as HTMLElement[];
}

/** scrollLeft that centres slide `index`, before clamping to the scroll range. */
function centreOf(el: HTMLElement, slide: HTMLElement) {
  return slide.offsetLeft + slide.offsetWidth / 2 - el.clientWidth / 2;
}

function scrollToIndex(index: number, smooth: boolean) {
  const el = trackRef.value;
  const slide = el && slideEls(el)[index];
  if (!el || !slide) return;
  programmatic.scrollTo(centreOf(el, slide), smooth);
}

// The nearest slide to the viewport's centre. Fires on every scroll sample, but the
// result is an integer, and a ref only notifies on an actual change, so this renders
// once per slide crossing rather than once per sample.
const active = ref(model.value);
let modelFromScroll = false;

function onScroll() {
  const el = trackRef.value;
  if (!el || programmatic.isProgrammatic(el)) return;
  const slides = slideEls(el);
  const max = el.scrollWidth - el.clientWidth;
  // Clamp each slide's centring position, so the first and last (which can't be centred
  // against the padding) still win at their ends of the range.
  const distances = slides.map((s) => Math.abs(Math.max(0, Math.min(centreOf(el, s), max)) - el.scrollLeft));
  const nearest = distances.indexOf(Math.min(...distances));
  if (nearest < 0 || nearest === active.value) return;
  active.value = nearest;
  modelFromScroll = true;
  model.value = nearest;
  requestAnimationFrame(() => (modelFromScroll = false));
}

watch(model, (index) => {
  active.value = index;
  if (!modelFromScroll) scrollToIndex(index, true);
});

onMounted(() => scrollToIndex(model.value, false));

function go(index: number) {
  model.value = Math.max(0, Math.min(index, items.length - 1));
}

function onKeydown(e: KeyboardEvent) {
  const to = { ArrowLeft: active.value - 1, ArrowRight: active.value + 1, Home: 0, End: items.length - 1 }[e.key];
  if (to === undefined) return;
  // Native keyboard scrolling would also move the track; drive it from the model instead.
  e.preventDefault();
  go(to);
}
</script>

<template>
  <div
    ref="track"
    class="ds-carousel"
    :data-bleed="bleed ? '' : undefined"
    :style="trackStyle"
    role="region"
    aria-roledescription="carousel"
    :aria-label="label"
    tabindex="0"
    @scroll.passive="onScroll"
    @touchstart.passive="programmatic.end()"
    @keydown="onKeydown"
  >
    <div
      v-for="(item, index) in items"
      :key="index"
      class="ds-carousel__slide"
      role="group"
      aria-roledescription="slide"
      :aria-label="slideName(item, index)"
      :data-active="index === active ? '' : undefined"
    >
      <slot :item="item" :index="index" :active="index === active" />
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-carousel {
    --_gap: var(--ds-space-3);
    --_bleed: 0px;
    display: flex;
    gap: var(--_gap);
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    border-radius: var(--ds-radius-container);
  }
  .ds-carousel::-webkit-scrollbar {
    display: none;
  }
  .ds-carousel[data-bleed] {
    margin-inline: calc(-1 * var(--_bleed));
    padding-inline: var(--_bleed);
    scroll-padding-inline: var(--_bleed);
    /* Full-bleed reaches the screen edge; a radius there would clip slides mid-peek. */
    border-radius: 0;
  }
  .ds-carousel:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  /* Focus inside a full-bleed track has no room outside it; ring the inside instead. */
  .ds-carousel[data-bleed]:focus-visible {
    outline-offset: calc(-1 * var(--ds-ring-width));
  }
  .ds-carousel__slide {
    flex: 0 0 var(--_slide-width);
    box-sizing: border-box;
    min-width: 0;
    scroll-snap-align: center;
    /* One slide per swipe, however hard the flick. */
    scroll-snap-stop: always;
  }
}
</style>
