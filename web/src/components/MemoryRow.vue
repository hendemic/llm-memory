<script setup lang="ts">
import type { DsRunPosition } from "@hendemic/ds";
import { Check, Pin, PinOff, Trash2 } from "@lucide/vue";
import { computed, useTemplateRef } from "vue";
import { useRowSwipe, type SwipeAction } from "../rowSwipe";
import type { TextEdit } from "../textEdits";
import type { Memory } from "../types";
import MemoryText from "./MemoryText.vue";

/**
 * One memory in the list: just its text, and a pin when it's core. Selection attributes
 * and handlers (`useListSelection().rowAttrs`) fall through onto the root.
 */
const { memory, selected, runPosition, edit, editHint, focusCaret, swipeable = false } = defineProps<{
  memory: Memory;
  selected: boolean;
  runPosition?: DsRunPosition;
  edit?: TextEdit;
  editHint: boolean;
  focusCaret?: number | null;
  /** Touch swipes act on the row: left deletes, right marks reviewed, further right toggles core. */
  swipeable?: boolean;
}>();
const emit = defineEmits<{
  /** Enter or F2 on the focused row. */
  edit: [];
  swipe: [action: SwipeAction];
  "text-click": [event: MouseEvent, caret: number | undefined];
  "text-dblclick": [event: MouseEvent, caret: number | undefined];
  draft: [value: string];
  save: [];
  discard: [];
  focused: [];
}>();

const root = useTemplateRef<HTMLElement>("root");
const swipe = useRowSwipe(
  root,
  () => swipeable && !edit,
  (action) => emit("swipe", action),
);
const reveal = computed(() => {
  switch (swipe.shown.value) {
    case "delete":
      return { icon: Trash2, label: "Delete" };
    case "review":
      return { icon: Check, label: "Reviewed" };
    default:
      return memory.core ? { icon: PinOff, label: "Remove from core" } : { icon: Pin, label: "Make core" };
  }
});

// Opening or closing the editor replaces what was clicked before the click reaches the list, which
// would then take it for a click on its background and clear the selection.
function onClick(event: MouseEvent) {
  if (event.target instanceof Node && !event.target.isConnected) event.stopPropagation();
}

function onKeydown(event: KeyboardEvent) {
  if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === "Enter" || event.key === "F2") {
    event.preventDefault();
    emit("edit");
  }
}
</script>

<template>
  <div
    ref="root"
    class="memory-row"
    :data-swipeable="swipeable || undefined"
    :data-swiping="swipe.revealed.value || undefined"
    :data-selected="selected || undefined"
    :data-run="selected ? (runPosition ?? 'single') : undefined"
    :data-editing="edit ? '' : undefined"
    @click="onClick"
    @keydown="onKeydown"
  >
    <div
      v-if="swipe.revealed.value"
      class="memory-row__reveal"
      :data-action="swipe.shown.value"
      :data-springing="swipe.springing.value || undefined"
      :style="{ '--_travel': `${Math.abs(swipe.offset.value)}px` }"
      aria-hidden="true"
    >
      <component :is="reveal.icon" :size="20" :stroke-width="1.75" />
      <span>{{ reveal.label }}</span>
    </div>
    <div
      class="memory-row__cell"
      role="gridcell"
      :data-springing="swipe.springing.value || undefined"
      :style="swipe.offset.value !== 0 ? { transform: `translateX(${swipe.offset.value}px)` } : undefined"
      @transitionend.self="swipe.settle()"
      @transitioncancel.self="swipe.settle()"
    >
      <span v-if="memory.core" class="memory-row__core" role="img" aria-label="Core memory" title="Core memory">
        <Pin :size="16" :stroke-width="1.75" aria-hidden="true" />
      </span>
      <MemoryText
        class="memory-row__text"
        :memory="memory"
        :edit="edit"
        :edit-hint="editHint"
        :focus-caret="focusCaret"
        @text-click="(event, caret) => emit('text-click', event, caret)"
        @text-dblclick="(event, caret) => emit('text-dblclick', event, caret)"
        @draft="emit('draft', $event)"
        @save="emit('save')"
        @discard="emit('discard')"
        @focused="emit('focused')"
      />
    </div>
  </div>
</template>

<style>
.memory-row {
  position: relative;
  padding: var(--ds-space-3);
  border-bottom: 1px solid var(--ds-border);
  border-radius: 0;
  outline: none;
  cursor: default;
  transition: background-color var(--ds-duration-fast) var(--ds-ease);
}

/* A pin column on the left keeps every row's text on one edge; the text keeps a readable measure. */
.memory-row__cell {
  display: grid;
  grid-template-columns: 1rem minmax(0, 75ch);
  gap: var(--ds-space-2);
  align-items: start;
}

/* Swipes: the text slides with the finger and a coloured band fills the gap it opens. */
.memory-row[data-swipeable] {
  touch-action: pan-y;
}

.memory-row[data-swiping] {
  overflow: hidden;
}

.memory-row__reveal {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: var(--_travel, 0);
  display: flex;
  align-items: center;
  gap: var(--ds-space-2);
  overflow: hidden;
  white-space: nowrap;
  font-size: var(--ds-type-secondary-size);
  background: var(--ds-success);
  color: var(--ds-text-on-success);
}

/* The inset is on the icon, not the band, so the band is never wider than the gap. */
.memory-row__reveal > svg {
  flex: none;
  margin-inline-start: var(--ds-space-4);
}

.memory-row__reveal[data-action="delete"] > svg {
  margin-inline: 0 var(--ds-space-4);
}

.memory-row__reveal[data-action="core"] {
  background: var(--ds-surface-inverse);
  color: var(--ds-text-on-inverse);
}

.memory-row__reveal[data-action="delete"] {
  inset-inline: auto 0;
  flex-direction: row-reverse;
  background: var(--ds-danger);
  color: var(--ds-text-on-danger);
}

.memory-row__cell[data-springing] {
  transition: transform var(--ds-duration-base) var(--ds-ease);
}

.memory-row__reveal[data-springing] {
  transition: width var(--ds-duration-base) var(--ds-ease);
}

.memory-row__core {
  display: inline-flex;
  /* Centres the pin on the first line of text. */
  margin-top: calc((1em * var(--ds-type-body-leading) - 1rem) / 2);
  color: var(--ds-text-muted);
}

.memory-row__text {
  grid-column: 2;
}

@media (hover: hover) {
  .memory-row:not([data-selected]):hover {
    background: var(--ds-surface-hover);
  }
}

.memory-row:focus-visible {
  outline: var(--ds-ring-width) solid var(--ds-focus-ring);
  outline-offset: calc(-1 * var(--ds-ring-width));
}

/* Selected: the system's plain selection, the neutral inverse fill (as DsChecklistRow), with the
   neutral roles re-pointed so text, links, icons and an open editor keep reading on it. */
.memory-row[data-selected] {
  --ds-text: var(--ds-text-on-inverse);
  --ds-background: var(--ds-surface-inverse);
  --ds-text-muted: color-mix(in srgb, var(--ds-text-on-inverse) 64%, transparent);
  --ds-icons: var(--ds-text-on-inverse);
  --ds-border-strong: color-mix(in srgb, var(--ds-text-on-inverse) 64%, transparent);
  --ds-surface-hover: color-mix(in srgb, var(--ds-text-on-inverse) 14%, transparent);
  /* For the editor: its focused edge, caret and saving fill. */
  --ds-border-focus: var(--ds-text-on-inverse);
  --ds-surface: color-mix(in srgb, var(--ds-text-on-inverse) 10%, transparent);
  border-radius: var(--ds-radius-container);
  border-bottom-color: transparent;
  background: var(--ds-surface-inverse);
  color: var(--ds-text);
}

/* The hairline above a selected row would cut into its rounded top. */
.memory-row:has(+ .memory-row[data-selected]) {
  border-bottom-color: transparent;
}

/* A run of adjacent selected rows is one block: only its ends round. */
.memory-row[data-run="first"] {
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}

.memory-row[data-run="middle"] {
  border-radius: 0;
}

.memory-row[data-run="last"] {
  border-start-start-radius: 0;
  border-start-end-radius: 0;
}

@media (prefers-reduced-motion: reduce) {
  .memory-row,
  .memory-row__cell[data-springing],
  .memory-row__reveal[data-springing] {
    transition: none;
  }
}
</style>
