<script setup lang="ts">
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "@lucide/vue";
import { inject } from "vue";
import DsSkeleton from "./DsSkeleton.vue";
import { dsStatGridKey } from "./statContext";

/**
 * A label over a big number, with an optional `caption` or `delta` line. Place tiles in a
 * `DsStatGrid`; a lone tile renders its own `<dl>`.
 *
 * The delta is **neutral**, with a trend arrow for direction. More or fewer isn't an
 * outcome (three more meals than last week is neither success nor danger), and green
 * or red text fails contrast at this size anyway.
 *
 * `loading` swaps the number for a placeholder and marks the tile `aria-busy`.
 */
const { label, value, caption, delta, trend, loading = false } = defineProps<{
  label: string;
  value?: string | number;
  caption?: string;
  /** Change since a comparison point, pre-formatted ("+3 vs last week"). */
  delta?: string;
  trend?: "up" | "down" | "flat";
  loading?: boolean;
}>();

const inGrid = inject(dsStatGridKey, false);
const trendIcons = { up: ArrowUpRight, down: ArrowDownRight, flat: ArrowRight } as const;
</script>

<template>
  <component :is="inGrid ? 'div' : 'dl'" class="ds-stat-tile" :aria-busy="loading ? 'true' : undefined">
    <dt class="ds-stat-tile__label">{{ label }}</dt>
    <dd class="ds-stat-tile__value">
      <DsSkeleton v-if="loading" class="ds-stat-tile__skeleton" />
      <template v-else>{{ value }}</template>
    </dd>
    <dd v-if="delta || caption" class="ds-stat-tile__caption">
      <component :is="trendIcons[trend]" v-if="delta && trend" :size="14" :stroke-width="2" aria-hidden="true" />
      <span>{{ delta ?? caption }}</span>
    </dd>
  </component>
</template>

<style>
@layer components {
  .ds-stat-tile {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
    margin: 0;
    padding: var(--ds-space-3) var(--ds-space-4);
    border-radius: var(--ds-radius-container);
    background: var(--ds-surface);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
  }
  .ds-stat-tile__label {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-stat-tile__value {
    margin: 0;
    font-size: var(--ds-type-title-size);
    line-height: var(--ds-type-title-leading);
    font-weight: var(--ds-type-title-weight);
    letter-spacing: var(--ds-type-title-tracking);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  /* One title line tall, so the tile doesn't jump when the number arrives. */
  .ds-stat-tile__skeleton.ds-skeleton--line {
    --_font: var(--ds-type-title-size);
    --_leading: var(--ds-type-title-leading);
    width: 40%;
  }
  .ds-stat-tile__caption {
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-1);
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-stat-tile__caption svg {
    flex: none;
    color: var(--ds-icons);
  }
}
</style>
