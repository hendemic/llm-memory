<script setup lang="ts">
import { computed, useAttrs } from "vue";
import type { DsRunPosition } from "../composables/listGroups";
import { useDragHover } from "../composables/useDragHover";
import DsCheckbox from "./DsCheckbox.vue";
import DsText from "./DsText.vue";

/**
 * One line of a checklist (a shopping list): checkbox, label, an optional status
 * icon, a quantity, and an optional trailing action such as delete.
 *
 * Two independent states, kept visually apart:
 * - **checked** (`v-model:checked`) is "done": the label strikes through and mutes.
 *   The checkbox's own fill is the only inverse element.
 * - **selected** is the multi-selection for bulk actions and multi-drag. It's plain
 *   selection, so the whole row takes the neutral inverse fill (as a selected tile
 *   or card does). Inside it the row re-points the neutral tokens to their inverse,
 *   so a checked checkbox, muted text and the action icon all read on the fill.
 *   Adjacent selected rows merge into one block: pass `runPosition` (from
 *   `useListSelection().runPosition`) and only the run's ends round, with no
 *   dividers inside it.
 *
 * `dragging` dims the row while it's in flight.
 *
 * The label always wraps; it never truncates. The quantity never wraps.
 *
 * The checkbox and the action slot are row controls: clicking them never selects
 * the row, and pressing them never starts a drag (see `useListSelection`,
 * `useSortable`). Put a `DsIconButton size="xs"` in `action`; it's always visible,
 * because hover-only controls don't exist on touch. `action-tone="danger"` makes it
 * read as destructive.
 *
 * Root attributes fall through, so `useSortable().itemAttrs` and
 * `useListSelection().rowAttrs` bind straight onto it (`DsSortableList` does this).
 */
const {
  label,
  checkLabel,
  quantity,
  selected = false,
  dragging = false,
  runPosition = "single",
  actionTone = "neutral",
} = defineProps<{
  /** The item's name. Visible text (unless the default slot replaces it) and the checkbox's name. */
  label: string;
  /** Accessible name for the checkbox. Defaults to `label`. */
  checkLabel?: string;
  quantity?: string;
  selected?: boolean;
  dragging?: boolean;
  runPosition?: DsRunPosition;
  actionTone?: "neutral" | "danger";
}>();

const checked = defineModel<boolean>("checked", { default: false });

defineSlots<{
  /** Replaces the label text (rich content). */
  default?: () => unknown;
  /** Inline icon after the label, e.g. "only in a partner's private plan". */
  status?: () => unknown;
  action?: () => unknown;
}>();

// Bound as a grid row (`rowAttrs`, `DsSortableList`), its parts are the row's cells.
const attrs = useAttrs();
const cell = computed(() => (attrs.role === "row" ? "gridcell" : undefined));
const hover = useDragHover();
</script>

<template>
  <div
    class="ds-checklist-row"
    :data-checked="checked ? '' : undefined"
    :data-selected="selected ? '' : undefined"
    :data-run="selected ? runPosition : undefined"
    :data-dragging="dragging ? '' : undefined"
    :data-hover="hover.hovered.value ? '' : undefined"
    @pointerenter="hover.onPointerenter"
    @pointerleave="hover.onPointerleave"
  >
    <span class="ds-checklist-row__check" :role="cell" data-ds-row-control>
      <DsCheckbox v-model="checked" :label="checkLabel ?? label" />
    </span>
    <span class="ds-checklist-row__label" :role="cell">
      <slot>{{ label }}</slot>
      <span v-if="$slots.status" class="ds-checklist-row__status"><slot name="status" /></span>
    </span>
    <DsText v-if="quantity" variant="secondary" numeric class="ds-checklist-row__quantity" :role="cell">{{ quantity }}</DsText>
    <span
      v-if="$slots.action"
      class="ds-checklist-row__action"
      :data-tone="actionTone"
      :role="cell"
      data-ds-row-control
    >
      <slot name="action" />
    </span>
  </div>
</template>

<style>
@layer components {
  .ds-checklist-row {
    --_inset: var(--ds-space-2);
    --_divider: 1px;
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-2);
    min-height: var(--ds-control-height);
    box-sizing: border-box;
    padding-inline: var(--_inset);
    border-radius: var(--ds-radius-container);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    outline: none;
    /* Long-press is a drag here: no iOS callout, no text selection loupe. */
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      opacity var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-checklist-row[draggable="true"] {
    cursor: grab;
  }

  /* Hairline between rows, inset to the content so it never meets a rounded end. */
  .ds-checklist-row ~ .ds-checklist-row::before {
    content: "";
    position: absolute;
    top: 0;
    inset-inline: var(--_inset);
    border-top: var(--_divider) solid var(--ds-border);
    pointer-events: none;
  }
  .ds-checklist-row[data-selected]::before,
  .ds-checklist-row[data-selected] + .ds-checklist-row::before,
  .ds-checklist-row[data-hover]::before,
  .ds-checklist-row[data-hover] + .ds-checklist-row::before {
    visibility: hidden;
  }

  /* Centre a text line against the 44px control row, so the checkbox lines up with
     the first line of a label that wraps. Declared on each text part, since it
     depends on that part's own font size and leading. */
  .ds-checklist-row__label,
  .ds-checklist-row__quantity {
    padding-block: calc((var(--ds-control-height) - 1em * var(--_leading)) / 2);
  }
  .ds-checklist-row__check {
    display: inline-flex;
    flex: none;
  }
  .ds-checklist-row__label {
    --_leading: var(--ds-type-body-leading);
    flex: 1;
    min-width: 0;
    font-size: var(--ds-type-body-size);
    line-height: var(--_leading);
    overflow-wrap: anywhere;
  }
  .ds-checklist-row__status {
    display: inline-flex;
    margin-inline-start: var(--ds-space-1);
    vertical-align: text-bottom;
    color: var(--ds-text-muted);
  }
  .ds-checklist-row__quantity {
    --_leading: var(--ds-type-secondary-leading);
    flex: none;
  }
  .ds-checklist-row__action {
    display: inline-flex;
    flex: none;
    align-self: center;
  }
  .ds-checklist-row__action[data-tone="danger"] .ds-icon-button {
    color: var(--ds-danger);
  }
  @media (hover: hover) {
    .ds-checklist-row__action[data-tone="danger"] .ds-icon-button:hover {
      background: var(--ds-danger-subtle);
    }
  }

  /* Touch: the 20px box keeps a 44px target without growing visually. */
  @media (pointer: coarse) {
    .ds-checklist-row__check .ds-checkbox__box {
      position: relative;
    }
    .ds-checklist-row__check .ds-checkbox__box::before {
      content: "";
      position: absolute;
      inset: calc(50% - var(--ds-control-height) / 2);
    }
  }

  /* ── States ─────────────────────────────────────────────────────────── */
  .ds-checklist-row[data-checked] .ds-checklist-row__label {
    color: var(--ds-text-muted);
    text-decoration: line-through;
  }
  .ds-checklist-row[data-hover]:not([data-selected], [data-dragging]) {
    background: var(--ds-surface-hover);
  }
  .ds-checklist-row:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: calc(-1 * var(--ds-ring-width));
  }
  .ds-checklist-row[data-dragging] {
    opacity: 0.4;
  }

  /* Selected: plain selection, the neutral inverse fill. The neutral roles are
     re-pointed at their inverse inside the row so nested controls (the checkbox's
     fill and check, muted text, icons) keep reading on it. */
  .ds-checklist-row[data-selected] {
    --ds-text: var(--ds-text-on-inverse);
    --ds-background: var(--ds-surface-inverse);
    --ds-text-muted: color-mix(in srgb, var(--ds-text-on-inverse) 64%, transparent);
    --ds-icons: var(--ds-text-on-inverse);
    --ds-border-strong: color-mix(in srgb, var(--ds-text-on-inverse) 64%, transparent);
    --ds-surface-hover: color-mix(in srgb, var(--ds-text-on-inverse) 14%, transparent);
    background: var(--ds-surface-inverse);
    color: var(--ds-text);
  }
  /* A run of adjacent selected rows is one block: only its ends round. */
  .ds-checklist-row[data-run="first"] {
    border-end-start-radius: 0;
    border-end-end-radius: 0;
  }
  .ds-checklist-row[data-run="middle"] {
    border-radius: 0;
  }
  .ds-checklist-row[data-run="last"] {
    border-start-start-radius: 0;
    border-start-end-radius: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .ds-checklist-row {
      transition: none;
    }
  }
}
</style>
