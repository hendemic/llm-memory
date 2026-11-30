<script setup lang="ts">
import { provide, useSlots } from "vue";
import DsEmptyState from "./DsEmptyState.vue";
import DsSkeleton from "./DsSkeleton.vue";
import { dsKeyValueKey } from "./keyValueContext";
import { hasRenderedContent } from "./slots";

/**
 * Label/value pairs as a `<dl>`: recipe, ingredient and meal metadata. Rows are
 * `DsKeyValueRow`s; leave one out with `v-if`, or mark it `optional` to drop it when its
 * value is empty. Values sit at the end of the row and wrap; an empty value shows
 * `placeholder` ("—", announced as `empty-label`).
 *
 * **Line items** (ingredient × quantity) are the same component with
 * `variant="line-items"`: the label is the item and reads at full strength, and the
 * value takes the `quantity` text role (tabular figures, muted, never breaking
 * "1 1/2 cups"). There's no separate LineItemList.
 *
 * - `density`: `dense` for panels (tight rows), `comfortable` for more air (settings,
 *   touch). `divided` adds hairlines between rows.
 * - `loading` shows `loading-rows` skeleton rows and marks the list `aria-busy`.
 * - `empty-text` shows when no row renders ("No ingredients yet").
 */
const {
  variant = "metadata",
  density = "dense",
  divided = false,
  placeholder = "—",
  emptyLabel = "None",
  emptyText,
  loading = false,
  loadingRows = 4,
} = defineProps<{
  variant?: "metadata" | "line-items";
  density?: "dense" | "comfortable";
  divided?: boolean;
  placeholder?: string;
  /** What assistive tech reads for the placeholder. */
  emptyLabel?: string;
  emptyText?: string;
  loading?: boolean;
  loadingRows?: number;
}>();

defineSlots<{ default?: () => unknown; empty?: () => unknown }>();

provide(dsKeyValueKey, {
  variant: () => variant,
  placeholder: () => placeholder,
  emptyLabel: () => emptyLabel,
});

const slots = useSlots();
const isEmpty = () => !hasRenderedContent(slots.default?.() as never);

// Deterministic widths, so the placeholder doesn't reshuffle on re-render.
const labelWidths = ["38%", "30%", "44%", "26%"];
const valueWidths = ["18%", "26%", "14%", "22%"];
const widthAt = (list: readonly string[], i: number) => list[i % list.length] ?? "20%";
</script>

<template>
  <div v-if="loading" :class="['ds-kv', `ds-kv--${density}`, divided && 'ds-kv--divided']" aria-busy="true">
    <div v-for="i in loadingRows" :key="i" class="ds-kv__row" aria-hidden="true">
      <DsSkeleton :width="widthAt(labelWidths, i - 1)" />
      <DsSkeleton :width="widthAt(valueWidths, i - 1)" />
    </div>
  </div>
  <div v-else-if="isEmpty()" class="ds-kv ds-kv--empty">
    <slot name="empty"><DsEmptyState variant="inline" :title="emptyText" /></slot>
  </div>
  <dl v-else :class="['ds-kv', `ds-kv--${variant}`, `ds-kv--${density}`, divided && 'ds-kv--divided']">
    <slot />
  </dl>
</template>

<style>
@layer components {
  .ds-kv {
    --_row-pad: 0;
    --_row-gap: var(--ds-space-1);
    display: flex;
    flex-direction: column;
    gap: var(--_row-gap);
    margin: 0;
    min-width: 0;
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    color: var(--ds-text);
  }
  .ds-kv--comfortable {
    --_row-pad: var(--ds-space-2);
    --_row-gap: 0;
  }
  .ds-kv--divided {
    --_row-pad: var(--ds-space-2);
    --_row-gap: 0;
  }
  .ds-kv__row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--ds-space-4);
    padding-block: var(--_row-pad);
  }
  .ds-kv--divided .ds-kv__row + .ds-kv__row {
    border-top: 1px solid var(--ds-border);
  }
}
</style>
