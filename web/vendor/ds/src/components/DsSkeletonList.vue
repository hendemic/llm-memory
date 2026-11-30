<script setup lang="ts">
import DsSkeleton from "./DsSkeleton.vue";

/**
 * Loading placeholder for a list: `rows` rows of an optional leading shape, a title
 * line and (with `lines="2"`) a meta line. Line lengths vary row to row so the
 * placeholder doesn't read as a striped pattern.
 *
 * `aria-hidden`; put `aria-busy="true"` on the list's container while it loads.
 */
const {
  rows = 3,
  lines = 2,
  leading = "none",
  divided = true,
} = defineProps<{
  rows?: number;
  lines?: 1 | 2;
  leading?: "none" | "circle" | "block";
  /** Hairline dividers between rows, as in a divided list. */
  divided?: boolean;
}>();

// Deterministic, so the placeholder doesn't reshuffle on re-render.
const titleWidths = ["62%", "48%", "74%", "55%", "68%"];
const metaWidths = ["34%", "26%", "40%", "30%", "22%"];
const widthAt = (list: readonly string[], i: number) => list[i % list.length] ?? "50%";
</script>

<template>
  <div :class="['ds-skeleton-list', divided && 'ds-skeleton-list--divided']" aria-hidden="true">
    <div v-for="i in rows" :key="i" class="ds-skeleton-list__row">
      <DsSkeleton v-if="leading === 'circle'" shape="circle" />
      <DsSkeleton v-else-if="leading === 'block'" shape="block" class="ds-skeleton-list__thumb" />
      <div class="ds-skeleton-list__text">
        <DsSkeleton text="body" :width="widthAt(titleWidths, i - 1)" />
        <DsSkeleton v-if="lines === 2" :width="widthAt(metaWidths, i - 1)" />
      </div>
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-skeleton-list {
    display: flex;
    flex-direction: column;
  }
  .ds-skeleton-list__row {
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    min-height: var(--ds-control-height);
    padding: var(--ds-space-2) 0;
  }
  .ds-skeleton-list--divided .ds-skeleton-list__row + .ds-skeleton-list__row {
    border-top: 1px solid var(--ds-border);
  }
  .ds-skeleton-list__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  /* A square thumbnail the height of a small control. */
  .ds-skeleton-list__thumb.ds-skeleton--block {
    width: var(--ds-control-height);
    height: var(--ds-control-height);
  }
}
</style>
