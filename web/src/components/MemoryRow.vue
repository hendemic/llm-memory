<script setup lang="ts">
import type { DsRunPosition } from "@hendemic/ds";
import { Pin } from "@lucide/vue";
import type { TextEdit } from "../textEdits";
import type { Memory } from "../types";
import MemoryText from "./MemoryText.vue";

/**
 * One memory in the list: just its text, and a pin when it's core. Selection attributes
 * and handlers (`useListSelection().rowAttrs`) fall through onto the root.
 */
const { memory, selected, runPosition, edit, editHint, focusCaret } = defineProps<{
  memory: Memory;
  selected: boolean;
  runPosition?: DsRunPosition;
  edit?: TextEdit;
  editHint: boolean;
  focusCaret?: number | null;
}>();
const emit = defineEmits<{
  /** Enter or F2 on the focused row. */
  edit: [];
  "text-click": [event: MouseEvent, caret: number | undefined];
  "text-dblclick": [event: MouseEvent, caret: number | undefined];
  draft: [value: string];
  save: [];
  discard: [];
  focused: [];
}>();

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
    class="memory-row"
    :data-selected="selected || undefined"
    :data-run="selected ? (runPosition ?? 'single') : undefined"
    :data-editing="edit ? '' : undefined"
    @click="onClick"
    @keydown="onKeydown"
  >
    <div class="memory-row__cell" role="gridcell">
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
  .memory-row {
    transition: none;
  }
}
</style>
