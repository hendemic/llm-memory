<script setup lang="ts" generic="R extends string, T = unknown">
import { computed, provide } from "vue";
import type { DsDropEffect } from "./DsDropCell.vue";
import type { IsoDate } from "./DsWeekStrip.vue";
import { dsGridKey } from "./listContext";
import WeekGridCellHost from "./WeekGridCellHost";

export interface DsWeekGridCell<V extends string = string> {
  day: IsoDate;
  row: V;
}

/**
 * Desktop week planner: a days × rows grid of drop-zone cells (e.g. 7 days ×
 * breakfast/lunch/dinner). The mobile counterpart is `DsWeekStrip` + `DsSection`
 * one day at a time; this shows the whole week for planning at a glance.
 *
 * Each cell is a `DsDropCell`, which owns the interaction affordances so every app
 * gets them right: pointer-tracked hover (WebKit strands `:hover` after a drag) with
 * an action outline and a ghost "add" tile, depth-counted drag-over that resets on
 * any drop or dragend on the page, and hover suppression while a tile inside is
 * hovered. `DsDropCell` and `DsSlotColumn` give the same cell outside the grid (the
 * flex pool).
 *
 * **Data contract.** Pass `cellItems(day, row)` and render the `items` the `cell`
 * slot hands you, rather than filtering inside the slot. Cells are their own
 * components, so a cell re-renders only when its array changes identity (or its own
 * hover/drag state does), provided `cellItems` returns the *same* array for a cell
 * whose contents didn't change. `useCellItems` builds such a function from a flat
 * list. Filtering in the slot instead (`entries.filter(...)`) makes every cell
 * depend on the whole list, so any change re-renders all of them.
 *
 * **Copy vs move.** `dropEffect` sets each cell's drop effect, fixed or per drag
 * (see `DsDropCell`): e.g. copy when a recipe is dragged in from a library, move
 * when a planned meal is dragged between cells. `drop` reports the effect.
 *
 * The grid emits intent — `select`, `add`, `drop` — and never owns the data. `select`
 * and `add` carry the originating `MouseEvent` (see `DsDropCell`), so a consumer that
 * clears selection on a background click can `event.stopPropagation()` to keep a cell
 * selected.
 *
 * The `day-header` slot replaces a column's default weekday/date content (e.g. to add
 * a per-day indicator); it gets `{ day, weekday, date, long, today }`.
 */
const {
  days,
  rows,
  today,
  selectedCell = null,
  locale = "en-US",
  addLabel = "Add to",
  cellItems,
  dropEffect,
} = defineProps<{
  days: ReadonlyArray<IsoDate>;
  rows: ReadonlyArray<{ value: R; label: string }>;
  today?: IsoDate;
  selectedCell?: DsWeekGridCell<R> | null;
  locale?: string;
  addLabel?: string;
  /** The items in each cell. Return a stable array per cell (see `useCellItems`). */
  cellItems?: (day: IsoDate, row: R) => readonly T[];
  dropEffect?: DsDropEffect | ((event: DragEvent) => DsDropEffect);
}>();

const emit = defineEmits<{
  select: [cell: DsWeekGridCell<R>, event: MouseEvent];
  add: [cell: DsWeekGridCell<R>, event: MouseEvent];
  drop: [cell: DsWeekGridCell<R>, event: DragEvent, effect: Exclude<DsDropEffect, "none">];
}>();

defineSlots<{
  cell?: (props: DsWeekGridCell<R> & { items: readonly T[] }) => unknown;
  /** Replaces a day header's default weekday/date content. */
  "day-header"?: (props: { day: IsoDate; weekday: string; date: number; long: string; today: boolean }) => unknown;
}>();

provide(dsGridKey, true);

const parse = (iso: IsoDate) => new Date(`${iso}T00:00:00Z`);
const weekdayFmt = computed(() => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }));
const longFmt = computed(
  () => new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
);
const columns = computed(() =>
  days.map((iso) => ({
    iso,
    weekday: weekdayFmt.value.format(parse(iso)),
    day: parse(iso).getUTCDate(),
    long: longFmt.value.format(parse(iso)),
  }))
);

// Shared by every empty cell so an empty cell's prop never changes identity.
const EMPTY: readonly T[] = Object.freeze([]);
const itemsFor = (day: IsoDate, row: R) => cellItems?.(day, row) ?? EMPTY;
const isSelected = (day: IsoDate, row: R) => selectedCell?.day === day && selectedCell.row === row;

// The host emits plain strings; they're the day and row we rendered it with.
const asCell = (cell: { day: string; row: string }) => cell as DsWeekGridCell<R>;
const onSelect = (cell: { day: string; row: string }, event: MouseEvent) => emit("select", asCell(cell), event);
const onAdd = (cell: { day: string; row: string }, event: MouseEvent) => emit("add", asCell(cell), event);
const onDrop = (cell: { day: string; row: string }, event: DragEvent, effect: Exclude<DsDropEffect, "none">) =>
  emit("drop", asCell(cell), event, effect);
const flag = (on: boolean) => (on ? "" : undefined);
</script>

<template>
  <div class="ds-week-grid" :style="{ '--_days': days.length }" role="grid" :aria-rowcount="rows.length + 1">
    <div class="ds-week-grid__head" role="row">
      <div
        v-for="c in columns"
        :key="c.iso"
        class="ds-week-grid__day"
        role="columnheader"
        :aria-label="c.long"
        :data-today="flag(c.iso === today)"
      >
        <slot name="day-header" :day="c.iso" :weekday="c.weekday" :date="c.day" :long="c.long" :today="c.iso === today">
          <span class="ds-week-grid__weekday">{{ c.weekday }}</span>
          <span class="ds-week-grid__date">{{ c.day }}</span>
        </slot>
      </div>
    </div>

    <div v-for="r in rows" :key="r.value" class="ds-week-grid__row" role="row">
      <div class="ds-week-grid__row-label" role="rowheader">{{ r.label }}</div>
      <WeekGridCellHost
        v-for="c in columns"
        :key="c.iso"
        :day="c.iso"
        :row="r.value"
        :items="itemsFor(c.iso, r.value)"
        :label="`${r.label}, ${c.long}`"
        :add-label="addLabel"
        :selected="isSelected(c.iso, r.value)"
        :drop-effect="dropEffect"
        :render-cell="$slots.cell"
        @select="onSelect"
        @add="onAdd"
        @drop="onDrop"
      />
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-week-grid {
    --_cell-min-height: 10rem;
    --_gap: var(--ds-space-2);
    display: grid;
    grid-template-columns: repeat(var(--_days), minmax(0, 1fr));
    column-gap: var(--_gap);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  /* Head and rows are subgrid-free wrappers: `display: contents` puts their
     children on the one shared column track so every column lines up. */
  .ds-week-grid__head,
  .ds-week-grid__row {
    display: contents;
  }

  /* ── Day header ─────────────────────────────────────────────────────── */
  .ds-week-grid__day {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--ds-space-2);
    padding: var(--ds-space-3) 0;
    background: var(--ds-background);
  }
  /* "Mon 21" is one H3-style column label: weekday and date share the subheading
     role and full text color, so the planner's columns stand out; today switches to
     wayfinding. */
  .ds-week-grid__weekday,
  .ds-week-grid__date {
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
    color: var(--ds-text);
  }
  .ds-week-grid__date {
    font-variant-numeric: tabular-nums;
  }
  /* Today is orientation — same treatment as the mobile week strip. */
  .ds-week-grid__day[data-today] .ds-week-grid__weekday,
  .ds-week-grid__day[data-today] .ds-week-grid__date {
    color: var(--ds-wayfinding);
  }

  /* ── Row label: the section-legend motif, laid across the row ───────── */
  .ds-week-grid__row-label {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    padding: var(--ds-space-4) 0 var(--ds-space-2) var(--ds-space-2);
    color: var(--ds-text-faint);
    font-size: var(--ds-type-legend-size);
    line-height: var(--ds-type-legend-leading);
    font-weight: var(--ds-type-legend-weight);
  }
  .ds-week-grid__row-label::after {
    content: "";
    flex: 1;
    border-top: 1px solid var(--ds-border);
  }

  /* ── Cells (DsDropCell) ────────────────────────────────────────────── */
  .ds-week-grid .ds-drop-cell {
    --_min-height: var(--_cell-min-height);
  }
}
</style>
