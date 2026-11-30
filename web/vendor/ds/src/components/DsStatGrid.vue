<script setup lang="ts">
import { provide } from "vue";
import { dsStatGridKey } from "./statContext";

/**
 * A row of 2–4 `DsStatTile`s (a week overview: meals planned, in the flex pool). It's
 * the `<dl>` the tiles' label/value pairs belong to. `columns` is a maximum: in a narrow
 * container the tiles wrap to fewer columns rather than squeeze below a readable width.
 */
const { columns = 2 } = defineProps<{ columns?: 2 | 3 | 4 }>();

provide(dsStatGridKey, true);
</script>

<template>
  <dl class="ds-stat-grid" :style="{ '--_columns': columns }"><slot /></dl>
</template>

<style>
@layer components {
  .ds-stat-grid {
    /* Tiles never get narrower than this; below it the grid drops a column. */
    --_min-tile: 7rem;
    --_gap: var(--ds-space-2);
    /* Each column's minimum is its exact share of `columns`, so the grid never shows more
       than that many; when the share falls under --_min-tile, fewer fit and it wraps. */
    --_share: calc((100% - (var(--_columns) - 1) * var(--_gap)) / var(--_columns));
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(var(--_min-tile), var(--_share)), 1fr));
    gap: var(--_gap);
    margin: 0;
  }
}
</style>
