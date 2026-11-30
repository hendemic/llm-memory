<script setup lang="ts">
import { nextTick, useTemplateRef } from "vue";

/**
 * Page indicator for a `DsCarousel` (bind the same `v-model` index). One dot per page;
 * the current one stretches into a pill in wayfinding, because "which page you're on" is
 * orientation, like the active tab or the dock's current item, not a choice you made.
 *
 * Every dot is a button named "Show {label}", and the current one carries
 * `aria-current`. The group is one tab stop: arrow keys, Home and End move between
 * dots and show that page as they go, like tabs.
 */
const { labels, label = "Pages" } = defineProps<{
  /** One per page, e.g. the slide titles. */
  labels: ReadonlyArray<string>;
  /** Accessible name for the group. */
  label?: string;
}>();

const model = defineModel<number>({ default: 0 });

const dots = useTemplateRef<HTMLButtonElement[]>("dots");

function onKeydown(e: KeyboardEvent) {
  const last = labels.length - 1;
  const to = { ArrowLeft: model.value - 1, ArrowRight: model.value + 1, Home: 0, End: last }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  model.value = Math.max(0, Math.min(to, last));
  nextTick(() => dots.value?.[model.value]?.focus());
}
</script>

<template>
  <div class="ds-pagination-dots" role="group" :aria-label="label" @keydown="onKeydown">
    <button
      v-for="(name, index) in labels"
      ref="dots"
      :key="index"
      type="button"
      class="ds-pagination-dots__dot"
      :aria-label="`Show ${name}`"
      :aria-current="index === model ? 'true' : undefined"
      :tabindex="index === model ? 0 : -1"
      @click="model = index"
    />
  </div>
</template>

<style>
@layer components {
  .ds-pagination-dots {
    /* Visual dot vs hit area: the dots read as one small group, while each button is a
       full control-height tall so it's still a comfortable thumb target. */
    --_dot: var(--ds-space-2);
    --_dot-active: var(--ds-space-5);
    /* Each side of a dot; two of them make the space between neighbours. */
    --_spacing: var(--ds-space-2);
    display: flex;
    justify-content: center;
  }
  .ds-pagination-dots__dot {
    display: grid;
    place-items: center;
    height: var(--ds-control-height);
    padding: 0 var(--_spacing);
    border: 0;
    background: transparent;
    cursor: pointer;
  }
  .ds-pagination-dots__dot::before {
    content: "";
    width: var(--_dot);
    height: var(--_dot);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-border-strong);
    transition:
      width var(--ds-duration-base) var(--ds-ease),
      background-color var(--ds-duration-base) var(--ds-ease);
  }
  .ds-pagination-dots__dot[aria-current]::before {
    width: var(--_dot-active);
    background: var(--ds-wayfinding);
  }
  .ds-pagination-dots__dot:focus-visible {
    outline: none;
  }
  .ds-pagination-dots__dot:focus-visible::before {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-pagination-dots__dot::before {
      transition: none;
    }
  }
}
</style>
