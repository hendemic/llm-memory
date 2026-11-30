<script setup lang="ts">
/**
 * The insertion line between two rows during a reorder: where the dragged items
 * will land. Action color, because dropping is "doing". It takes no height, so rows
 * don't shift under the pointer while it moves (which would move the hit targets
 * too); the line straddles the gap it marks.
 *
 * `DsSortableList` places it for you. Render it yourself only in a custom list,
 * between the two rows whose gap is the drop target.
 */
</script>

<template>
  <div class="ds-drop-indicator" role="none" aria-hidden="true" />
</template>

<style>
@layer components {
  .ds-drop-indicator {
    --_thickness: var(--ds-ring-width);
    position: relative;
    height: 0;
    pointer-events: none;
  }
  .ds-drop-indicator::before {
    content: "";
    position: absolute;
    inset-inline: 0;
    top: calc(var(--_thickness) / -2);
    height: var(--_thickness);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-action);
  }
}
</style>
