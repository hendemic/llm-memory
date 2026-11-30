<script lang="ts">
/** What a drop would do, as the browser's `dropEffect`. `none` refuses the drag. */
export type DsDropEffect = "move" | "copy" | "link" | "none";
</script>

<script setup lang="ts">
import { Plus } from "@lucide/vue";
import { inject } from "vue";
import { useDragHover } from "../composables/useDragHover";
import { dsGridKey } from "./listContext";

/**
 * A drop-zone cell for desktop planners: the unit `DsWeekGrid` is made of, usable on
 * its own (the flex pool's per-meal columns, see `DsSlotColumn`).
 *
 * - Hover invites: an action outline and a ghost "add" tile. Hovering a `DsTile`
 *   inside suppresses the outline, so the two hovers never compete.
 * - Dragging over arms it (outline + `--ds-action-subtle`), and so does `selected`.
 * - Hover and drag-over are pointer-tracked and depth-counted, and reset on every
 *   drop/dragend on the page (`useDragHover`): WebKit strands `:hover` after a drag,
 *   and optimistic re-renders strand naive drag-over state.
 *
 * `dropEffect` says what a drop here does, per drag: a fixed effect, or a function of
 * the `DragEvent` (read `dataTransfer.types`; the data itself is hidden until drop).
 * E.g. `(e) => e.dataTransfer?.types.includes("text/recipe-id") ? "copy" : "move"`
 * shows the copy cursor for a recipe and the move cursor for a planned meal.
 * `"none"` refuses the drag: no arming, no drop. The source's `effectAllowed` must
 * permit the effect, or the browser refuses the drop. Unset, every drag is accepted
 * and the browser picks the cursor.
 *
 * Emits intent only: `select` (click), `add` (the ghost tile) and `drop`, with the
 * effect it resolved to. `select` and `add` carry the originating `MouseEvent`, so a
 * consumer that clears selection on a background click (e.g. on `<main>`) can call
 * `event.stopPropagation()` and keep this cell's selection from being immediately
 * undone.
 */
const {
  label,
  addLabel = "Add to",
  selected = false,
  addable = true,
  dropEffect,
} = defineProps<{
  /** Accessible name of the cell, e.g. "Dinner, Tuesday, May 12". */
  label: string;
  /** Prefix for the ghost add button's name: "Add to" + `label`. */
  addLabel?: string;
  selected?: boolean;
  /** Show the ghost "add" tile. */
  addable?: boolean;
  dropEffect?: DsDropEffect | ((event: DragEvent) => DsDropEffect);
}>();

const emit = defineEmits<{
  select: [event: MouseEvent];
  add: [event: MouseEvent];
  drop: [event: DragEvent, effect: Exclude<DsDropEffect, "none">];
}>();

defineSlots<{ default?: () => unknown }>();

const effectFor = (e: DragEvent) => (typeof dropEffect === "function" ? dropEffect(e) : dropEffect);
const hover = useDragHover((e) => effectFor(e) !== "none");
const role = inject(dsGridKey, false) ? "gridcell" : "group";

function onDragover(e: DragEvent) {
  const effect = effectFor(e);
  if (effect === "none") return;
  e.preventDefault();
  if (effect && e.dataTransfer) e.dataTransfer.dropEffect = effect;
}
function onDrop(e: DragEvent) {
  const effect = effectFor(e);
  if (effect === "none") return;
  e.preventDefault();
  emit("drop", e, effect ?? "move");
}
const flag = (on: boolean) => (on ? "" : undefined);
</script>

<template>
  <div
    class="ds-drop-cell"
    :role="role"
    :aria-label="label"
    :data-hover="flag(hover.hovered.value)"
    :data-drag-over="flag(hover.dragOver.value)"
    :data-selected="flag(selected)"
    @click="emit('select', $event)"
    @pointerenter="hover.onPointerenter"
    @pointerleave="hover.onPointerleave"
    @dragenter="hover.onDragenter"
    @dragover="onDragover"
    @dragleave="hover.onDragleave"
    @drop="onDrop"
  >
    <slot />
    <button
      v-if="addable"
      type="button"
      class="ds-drop-cell__add"
      :aria-label="`${addLabel} ${label}`"
      @click.stop="emit('add', $event)"
    >
      <Plus :size="18" :stroke-width="2" aria-hidden="true" />
    </button>
  </div>
</template>

<style>
@layer components {
  .ds-drop-cell {
    --_min-height: 10rem;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-height: var(--_min-height);
    box-sizing: border-box;
    padding: var(--ds-space-2);
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    cursor: pointer;
    transition:
      border-color var(--ds-duration-fast) var(--ds-ease),
      background-color var(--ds-duration-fast) var(--ds-ease);
  }
  /* One state at a time: drag-over / selected (armed) > hover (inviting). */
  .ds-drop-cell[data-hover]:not(:has(.ds-tile:hover)) {
    border-color: var(--ds-action);
  }
  .ds-drop-cell[data-drag-over],
  .ds-drop-cell[data-selected] {
    border-color: var(--ds-action);
    background: var(--ds-action-subtle);
  }

  /* Ghost add: the dashed outline of the tile that would land here, in the
     tile's exact shape and height. Hidden at rest, invited by hover, armed by
     drag-over. Always focusable, so keyboard users reveal it by tabbing. */
  .ds-drop-cell__add {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 100%;
    height: var(--ds-tile-min-height);
    box-sizing: border-box;
    border: 1px dashed var(--ds-action);
    border-radius: var(--ds-radius-container);
    background: transparent;
    color: var(--ds-action);
    cursor: pointer;
    opacity: 0;
    transition: opacity var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-drop-cell[data-hover] .ds-drop-cell__add,
  .ds-drop-cell[data-drag-over] .ds-drop-cell__add,
  .ds-drop-cell[data-selected] .ds-drop-cell__add,
  .ds-drop-cell__add:focus-visible {
    opacity: 1;
  }
  .ds-drop-cell__add:hover {
    background: var(--ds-action-subtle);
  }
  .ds-drop-cell__add:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-drop-cell,
    .ds-drop-cell__add {
      transition: none;
    }
  }
}
</style>
