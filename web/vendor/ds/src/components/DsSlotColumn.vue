<script setup lang="ts">
import DsDropCell, { type DsDropEffect } from "./DsDropCell.vue";

/**
 * A labelled drop cell standing on its own: an H3-style label over one `DsDropCell`, styled
 * like `DsWeekGrid`'s day column labels so a planner's columns read as one system.
 * It's the building block for slots that aren't tied to a day, like a planner's
 * "flex pool" (meals planned for the week but not yet for a day). Lay several out
 * in a row with plain CSS grid:
 *
 *   <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: …">
 *     <DsSlotColumn v-for="m in meals" :key="m.value" :label="m.label" @drop="…">
 *       <DsTile v-for="e in poolItems(m.value)" … />
 *     </DsSlotColumn>
 *   </div>
 *
 * Everything else is `DsDropCell`'s: hover invitation, ghost add, drag-over arming,
 * `selected`, and `dropEffect` for copy vs move.
 */
const {
  label,
  cellLabel,
  addLabel = "Add to",
  selected = false,
  addable = true,
  dropEffect,
} = defineProps<{
  /** Header text, e.g. "Dinner". */
  label: string;
  /** Accessible name of the cell. Defaults to `label`. */
  cellLabel?: string;
  addLabel?: string;
  selected?: boolean;
  addable?: boolean;
  dropEffect?: DsDropEffect | ((event: DragEvent) => DsDropEffect);
}>();

const emit = defineEmits<{
  select: [event: MouseEvent];
  add: [event: MouseEvent];
  drop: [event: DragEvent, effect: Exclude<DsDropEffect, "none">];
}>();

defineSlots<{ default?: () => unknown }>();
</script>

<template>
  <div class="ds-slot-column">
    <!-- The cell carries the name; the header is its visible duplicate. -->
    <div class="ds-slot-column__header" aria-hidden="true">{{ label }}</div>
    <DsDropCell
      :label="cellLabel ?? label"
      :add-label="addLabel"
      :selected="selected"
      :addable="addable"
      :drop-effect="dropEffect"
      @select="(event) => emit('select', event)"
      @add="(event) => emit('add', event)"
      @drop="(event, effect) => emit('drop', event, effect)"
    >
      <slot />
    </DsDropCell>
  </div>
</template>

<style>
@layer components {
  .ds-slot-column {
    --_header-height: var(--ds-control-height-sm);
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-slot-column > .ds-drop-cell {
    flex: 1;
  }
  .ds-slot-column__header {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: var(--_header-height);
    padding-inline: var(--ds-space-2);
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
    color: var(--ds-text);
    text-align: center;
  }
}
</style>
