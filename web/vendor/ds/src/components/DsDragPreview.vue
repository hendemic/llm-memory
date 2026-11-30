<script setup lang="ts">
import "../styles/drag-preview.css";

/**
 * The pill that shows what a drag is carrying: an item's name, or a count plus
 * "items" for a multi-item drag. Neutral inverse fill at the overlay level.
 *
 * - With `x`/`y` (viewport coordinates) it floats: teleported to `<body>`, fixed,
 *   centred above that point and `pointer-events: none`, so `elementFromPoint` hit
 *   tests see straight through it. This is the touch-drag preview `useSortable`
 *   renders through `DsSortableList`; any custom touch drag (a `DsTile`, a grid
 *   cell) can render one the same way.
 * - Without them it renders inline, e.g. to document the look.
 * - For an HTML5 (mouse) drag use `dsSetDragImage` from `dragstart`, which builds the
 *   same pill as the native drag image.
 *
 * `scheme` carries a theme island's resolved color-scheme across the teleport (see
 * `dsResolvedScheme`).
 */
const { label, count = 1, x, y, scheme } = defineProps<{
  label: string;
  count?: number;
  x?: number;
  y?: number;
  scheme?: "light" | "dark";
}>();
</script>

<template>
  <Teleport v-if="x !== undefined && y !== undefined" to="body">
    <div
      class="ds-drag-preview ds-drag-preview--floating"
      :data-theme="scheme"
      :style="{ '--_x': `${x}px`, '--_y': `${y}px` }"
      aria-hidden="true"
    >
      <span v-if="count > 1" class="ds-drag-preview__count">{{ count }}</span>
      <span class="ds-drag-preview__label">{{ label }}</span>
    </div>
  </Teleport>
  <div v-else class="ds-drag-preview" :data-theme="scheme">
    <span v-if="count > 1" class="ds-drag-preview__count">{{ count }}</span>
    <span class="ds-drag-preview__label">{{ label }}</span>
  </div>
</template>
