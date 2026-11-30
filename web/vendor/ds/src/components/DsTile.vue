<script setup lang="ts">
import { ref } from "vue";

/**
 * Dense, draggable item for desktop grids (e.g. a meal in `DsWeekGrid`). The tile layout
 * uses compact text (title at the secondary size, full text color); `layout="row"` uses body.
 *
 * States, in the system's color language:
 * - `selected` — plain selection: neutral inverse fill (like `DsCard`).
 * - `related` — orientation: a wayfinding ring marking items connected to the
 *   one you're pointing at (e.g. an original and its leftovers).
 * - `derived` — a copy of another item (a leftover): striped, with `note`.
 * - `count` > 1 — identical items stacked into one, drawn as offset layers.
 *
 * Keyboard focus is the coral ring, detached from the tile by the ring offset, so it
 * reads apart from the selected fill (and replaces the related ring while focused).
 *
 * The body is up to three lines: `title`, `note` (e.g. "Leftover of Mon
 * dinner") and `meta`. The `status` slot holds one or more small icons (private,
 * leftover); they sit in their own column beside the title, so any number of them
 * never overlaps it.
 *
 * `layout="row"` is the full-width list form for picker lists (a recipe picker, a
 * leftover picker): the text stacks at the start and the status icons centre at the end.
 *
 * Native drag events fall through to the root, so consumers attach
 * `@dragstart` and write their own `dataTransfer` payload. A source that *copies*
 * (dragging a recipe from a picker onto the plan adds a meal; the recipe stays) sets
 * `event.dataTransfer.effectAllowed = "copy"` and a typed payload such as
 * `setData("text/x-recipe-id", id)`, so the drop target can show a copy cursor and
 * tell a new meal apart from a moved one.
 */
const {
  title,
  meta,
  note,
  count = 1,
  selected = false,
  related = false,
  derived = false,
  draggable = false,
  layout = "tile",
} = defineProps<{
  title: string;
  meta?: string;
  note?: string;
  count?: number;
  selected?: boolean;
  related?: boolean;
  derived?: boolean;
  draggable?: boolean;
  layout?: "tile" | "row";
}>();

defineSlots<{ status?: () => unknown }>();

const dragging = ref(false);
</script>

<template>
  <button
    type="button"
    :class="['ds-tile', `ds-tile--${layout}`]"
    :draggable="draggable"
    :data-selected="selected ? '' : undefined"
    :data-related="related && !selected ? '' : undefined"
    :data-derived="derived ? '' : undefined"
    :data-stacked="count > 1 ? '' : undefined"
    :data-dragging="dragging ? '' : undefined"
    :aria-pressed="selected"
    @dragstart="dragging = true"
    @dragend="dragging = false"
  >
    <span v-if="$slots.status" class="ds-tile__status"><slot name="status" /></span>
    <span class="ds-tile__title">{{ title }}</span>
    <span v-if="note" class="ds-tile__note">{{ note }}</span>
    <span v-if="meta || count > 1" class="ds-tile__meta">
      <span v-if="count > 1" class="ds-tile__count">×{{ count }}</span>
      <span v-if="meta" class="ds-tile__meta-text">{{ meta }}</span>
    </span>
  </button>
</template>

<style>
@layer components {
  .ds-tile {
    /* Offset of each stacked layer; the tile reserves room for two. */
    --_stack-step: var(--ds-space-1);
    --_title-lines: 3;
    /* Tiles live in dense desktop grids (a 7-column week), so the title uses the
       compact secondary size in full text color; the row layout restores body. */
    /* One title line: status icons centre on it. */
    --_line: calc(var(--ds-type-secondary-size) * var(--ds-type-secondary-leading));
    position: relative;
    /* Title and status share the first row; note and meta span the full width below. */
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-content: start;
    column-gap: var(--ds-space-1);
    width: 100%;
    min-height: var(--ds-tile-min-height);
    box-sizing: border-box;
    padding: var(--ds-space-2) var(--ds-space-3);
    border: 0;
    border-radius: var(--ds-radius-container);
    background: var(--ds-surface);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    text-align: left;
    cursor: pointer;
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      opacity var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-tile[draggable="true"] {
    cursor: grab;
  }
  .ds-tile:hover:not([data-selected]) {
    background-color: var(--ds-surface-hover);
  }
  .ds-tile:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-tile[data-selected] {
    background: var(--ds-surface-inverse);
    color: var(--ds-text-on-inverse);
  }
  .ds-tile[data-related]:not(:focus-visible) {
    outline: 1px solid var(--ds-wayfinding);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-tile[data-dragging] {
    opacity: 0.4;
  }
  .ds-tile[data-derived]:not([data-selected]) {
    background-image: repeating-linear-gradient(
      135deg,
      transparent 0 8px,
      color-mix(in srgb, var(--ds-text) 5%, transparent) 8px 16px
    );
  }
  /* Stacked copies: solid offset layers (canvas-colored with a hairline edge),
     not shadows, so they read the same in both themes. */
  .ds-tile[data-stacked] {
    width: calc(100% - 2 * var(--_stack-step));
    margin: 0 calc(2 * var(--_stack-step)) calc(2 * var(--_stack-step)) 0;
    box-shadow:
      var(--_stack-step) var(--_stack-step) 0 -1px var(--ds-background),
      var(--_stack-step) var(--_stack-step) 0 0 var(--ds-border),
      calc(2 * var(--_stack-step)) calc(2 * var(--_stack-step)) 0 -1px var(--ds-background),
      calc(2 * var(--_stack-step)) calc(2 * var(--_stack-step)) 0 0 var(--ds-border);
  }
  .ds-tile__title {
    grid-column: 1;
    grid-row: 1;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--_title-lines);
    overflow: hidden;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-body-weight);
    /* Text in a narrow grid column: break a long word rather than clip it. */
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  .ds-tile__note,
  .ds-tile__meta {
    grid-column: 1 / -1;
  }
  .ds-tile__count {
    display: inline-block;
    margin-top: var(--ds-space-1);
    padding: 0 var(--ds-space-2);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-background);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    line-height: 1.5;
  }
  .ds-tile__status {
    grid-column: 2;
    grid-row: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-1);
    height: var(--_line);
    opacity: 0.6;
  }
  .ds-tile__note {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    opacity: 0.72;
  }
  /* The count and the meta wrap as whole units: a narrow tile shows "×2" above
     "2 servings" rather than breaking between a number and its unit. */
  .ds-tile__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--ds-space-1);
    min-width: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: color-mix(in srgb, currentColor 60%, transparent);
  }
  .ds-tile__meta-text {
    white-space: nowrap;
  }
  .ds-tile__count {
    color: var(--ds-text);
  }

  /* ── Row: full-width picker form ────────────────────────────────────────── */
  .ds-tile--row {
    --_title-lines: 2;
    align-content: center;
    column-gap: var(--ds-space-3);
    min-height: var(--ds-control-height);
    padding: var(--ds-space-2) var(--ds-space-4);
  }
  /* A full-width picker row has room: body-size title. */
  .ds-tile--row .ds-tile__title {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
  }
  .ds-tile--row .ds-tile__note,
  .ds-tile--row .ds-tile__meta {
    grid-column: 1;
  }
  .ds-tile--row .ds-tile__status {
    grid-row: 1 / span 3;
    align-self: center;
    height: auto;
  }
}
</style>
