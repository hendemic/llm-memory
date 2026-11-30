<script setup lang="ts">
import { computed } from "vue";
import DsSkeleton from "./DsSkeleton.vue";

/**
 * Loading placeholder for a table: a header row and `rows` body rows of `columns`
 * cells. The first column is the widest (it's usually the name); the last is short and
 * right-aligned, like a quantity or a trailing action.
 *
 * `aria-hidden`; put `aria-busy="true"` on the table's container while it loads.
 */
const { rows = 4, columns = 3, header = true } = defineProps<{
  rows?: number;
  columns?: number;
  /** Render a header row of short label-height bars. */
  header?: boolean;
}>();

const cellWidths = ["72%", "58%", "80%", "64%"];
const isTrailing = (col: number) => columns > 1 && col === columns - 1;
const cellWidth = (row: number, col: number) =>
  isTrailing(col) ? "var(--_trailing-width)" : (cellWidths[(row + col) % cellWidths.length] ?? "60%");
const template = computed(() => ["2fr", ...Array.from({ length: columns - 1 }, () => "minmax(0, 1fr)")].join(" "));
</script>

<template>
  <div class="ds-skeleton-table" :style="{ '--_template': template }" aria-hidden="true">
    <div v-if="header" class="ds-skeleton-table__row ds-skeleton-table__row--header">
      <div v-for="c in columns" :key="c" class="ds-skeleton-table__cell">
        <DsSkeleton text="secondary" :width="isTrailing(c - 1) ? 'var(--_trailing-width)' : '40%'" />
      </div>
    </div>
    <div v-for="r in rows" :key="r" class="ds-skeleton-table__row">
      <div v-for="c in columns" :key="c" class="ds-skeleton-table__cell">
        <DsSkeleton :width="cellWidth(r - 1, c - 1)" />
      </div>
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-skeleton-table {
    /* Width of the short trailing cell (a quantity or an action). */
    --_trailing-width: 2.5rem;
    display: flex;
    flex-direction: column;
  }
  .ds-skeleton-table__row {
    display: grid;
    grid-template-columns: var(--_template);
    align-items: center;
    gap: var(--ds-space-4);
    min-height: var(--ds-control-height);
    padding: 0 var(--ds-space-3);
  }
  .ds-skeleton-table__row + .ds-skeleton-table__row {
    border-top: 1px solid var(--ds-border);
  }
  .ds-skeleton-table__row--header {
    min-height: var(--ds-control-height-sm);
  }
  .ds-skeleton-table__cell {
    display: flex;
    min-width: 0;
  }
  .ds-skeleton-table__row > .ds-skeleton-table__cell:last-child:not(:first-child) {
    justify-content: flex-end;
  }
}
</style>
