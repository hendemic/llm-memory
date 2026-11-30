<script lang="ts">
/**
 * A column of `DsDataTable`. `key` names the row field it shows (or a derived value
 * via `value`) and the `#cell-<key>` slot that can render it instead.
 */
export interface DsDataTableColumn<R = unknown> {
  key: string;
  label: string;
  align?: "start" | "center" | "end";
  /** Tabular figures, end-aligned (cook time, counts, quantities). */
  numeric?: boolean;
  /** One line with an ellipsis; the full text is in the cell's `title`. Truncating columns share the leftover width. */
  truncate?: boolean;
  /** Let the cell wrap onto several lines. Cells stay on one line by default. */
  wrap?: boolean;
  /** Muted text, for secondary columns (descriptions, tags). */
  muted?: boolean;
  /** A CSS grid track size (`"8rem"`, `"minmax(10rem, 2fr)"`). Defaults to fit content. */
  width?: string;
  /** Reserved for sorting, which isn't built yet. Setting it has no effect today. */
  sortable?: boolean;
  /** Derives the cell's value from the row, in place of `row[key]`. */
  value?: (row: R) => string | number | null | undefined;
}

/** Valid `row-key`: a field whose value identifies the row, or a function. */
export type DsDataTableRowKey<R> = { [K in keyof R]: R[K] extends string | number ? K : never }[keyof R] | ((row: R) => string);
</script>

<script setup lang="ts" generic="R extends object">
import { VisuallyHidden } from "reka-ui";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import DsEmptyState from "./DsEmptyState.vue";
import DsSkeletonTable from "./DsSkeletonTable.vue";

/**
 * A plain table of records (a recipe library, an ingredient catalog) with one
 * selected row, for desktop. Its mobile counterpart is `DsResourceList`, with the same
 * selection model; switch between them on the breakpoint (`useMediaQuery`).
 *
 * **Selection** is plain selection, the neutral inverse fill (the same as a selected
 * `DsCard`): picking a row is a choice, not orientation, so it's never wayfinding.
 * Hover is a quiet surface tint. Rows are pills, since they sit inside the pane's
 * container; the hairlines next to a filled row step aside so the pill reads cleanly.
 *
 * **Keyboard**: the table is one tab stop (roving tabindex on rows). Arrow keys,
 * Home and End move between rows; Enter or Space selects. Rows are `role="row"` in a
 * `role="grid"` with `aria-selected`.
 *
 * `select` fires with the row and the event, so a caller that clears selection on
 * background clicks can `stopPropagation()`.
 *
 * Empty values render as "—" (announced as "None"). `loading` shows a skeleton and
 * sets `aria-busy`; no rows shows the `empty` slot, or a plain `DsEmptyState`.
 * `sticky-header` pins the header row inside the nearest scroll container.
 *
 * Columns size to their content; truncating columns share what's left and shrink to
 * 8rem. When even that doesn't fit, the table scrolls sideways inside itself. (Not with
 * `sticky-header`: a sideways scroller would also capture the header's stickiness, so
 * there the pane scrolls instead.)
 */
const {
  columns,
  rows,
  rowKey,
  label,
  loading = false,
  stickyHeader = false,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  skeletonRows = 5,
  placeholder = "—",
  placeholderLabel = "None",
} = defineProps<{
  columns: ReadonlyArray<DsDataTableColumn<R>>;
  rows: ReadonlyArray<R>;
  rowKey: DsDataTableRowKey<R>;
  /** Accessible name for the table. */
  label: string;
  loading?: boolean;
  stickyHeader?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  skeletonRows?: number;
  placeholder?: string;
  /** What screen readers hear for an empty cell. */
  placeholderLabel?: string;
}>();

const emit = defineEmits<{ select: [row: R, event: MouseEvent | KeyboardEvent] }>();

defineSlots<
  { empty?: () => unknown } & {
    [slot: `cell-${string}`]: ((props: { row: R; value: unknown; selected: boolean }) => unknown) | undefined;
  }
>();

const selectedKey = defineModel<string | null>("selectedKey", { default: null });

const keyOf = (row: R): string =>
  typeof rowKey === "function" ? rowKey(row) : String((row as Record<PropertyKey, unknown>)[rowKey]);
const valueOf = (row: R, col: DsDataTableColumn<R>): unknown =>
  col.value ? col.value(row) : (row as Record<string, unknown>)[col.key];
const isEmpty = (v: unknown) => v === null || v === undefined || v === "";
const titleOf = (row: R, col: DsDataTableColumn<R>) => {
  if (!col.truncate) return undefined;
  const v = valueOf(row, col);
  return typeof v === "string" || typeof v === "number" ? String(v) : undefined;
};
const alignOf = (col: DsDataTableColumn<R>) => col.align ?? (col.numeric ? "end" : "start");

const template = computed(() =>
  columns.map((c) => c.width ?? (c.truncate ? "minmax(var(--_truncate-min), 1fr)" : "auto")).join(" "),
);

// ── Roving focus ────────────────────────────────────────────────────────
const focusIndex = ref<number | null>(null);
const selectedIndex = computed(() => rows.findIndex((r) => keyOf(r) === selectedKey.value));
const tabStop = computed(() => {
  const i = focusIndex.value ?? (selectedIndex.value >= 0 ? selectedIndex.value : 0);
  return Math.min(i, rows.length - 1);
});
watch(
  () => rows.length,
  (n) => {
    if (focusIndex.value !== null && focusIndex.value >= n) focusIndex.value = n > 0 ? n - 1 : null;
  },
);

const body = useTemplateRef<HTMLElement>("body");
async function focusRow(i: number) {
  focusIndex.value = i;
  await nextTick();
  body.value?.querySelectorAll<HTMLElement>(":scope > [role='row']")[i]?.focus();
}

function select(row: R, event: MouseEvent | KeyboardEvent) {
  selectedKey.value = keyOf(row);
  emit("select", row, event);
}

function onKeydown(event: KeyboardEvent, i: number) {
  const last = rows.length - 1;
  const target: Record<string, number | undefined> = {
    ArrowDown: Math.min(i + 1, last),
    ArrowUp: Math.max(i - 1, 0),
    Home: 0,
    End: last,
  };
  const next = target[event.key];
  if (next !== undefined) {
    event.preventDefault();
    void focusRow(next);
    return;
  }
  const row = rows[i];
  if ((event.key === "Enter" || event.key === " ") && row) {
    event.preventDefault();
    select(row, event);
  }
}
</script>

<template>
  <div
    :class="['ds-data-table', stickyHeader && 'ds-data-table--sticky']"
    :aria-busy="loading ? 'true' : undefined"
    :aria-label="loading ? label : undefined"
    :role="loading ? 'region' : undefined"
  >
    <DsSkeletonTable v-if="loading" :columns="columns.length" :rows="skeletonRows" />
    <slot v-else-if="rows.length === 0" name="empty">
      <DsEmptyState :title="emptyTitle" :description="emptyDescription" title-as="p" />
    </slot>
    <div v-else role="grid" :aria-label="label" class="ds-data-table__grid" :style="{ '--_columns': template }">
      <div role="rowgroup" class="ds-data-table__head">
        <div role="row" class="ds-data-table__row ds-data-table__row--head">
          <div
            v-for="col in columns"
            :key="col.key"
            role="columnheader"
            class="ds-data-table__cell ds-data-table__cell--head"
            :data-align="alignOf(col)"
          >
            {{ col.label }}
          </div>
        </div>
      </div>
      <div ref="body" role="rowgroup" class="ds-data-table__body">
        <div
          v-for="(row, i) in rows"
          :key="keyOf(row)"
          role="row"
          class="ds-data-table__row"
          :tabindex="i === tabStop ? 0 : -1"
          :aria-selected="keyOf(row) === selectedKey"
          :data-selected="keyOf(row) === selectedKey ? '' : undefined"
          @click="select(row, $event)"
          @focus="focusIndex = i"
          @keydown="onKeydown($event, i)"
        >
          <div
            v-for="col in columns"
            :key="col.key"
            role="gridcell"
            class="ds-data-table__cell"
            :data-align="alignOf(col)"
            :data-numeric="col.numeric ? '' : undefined"
            :data-truncate="col.truncate ? '' : undefined"
            :data-wrap="col.wrap ? '' : undefined"
            :data-muted="col.muted ? '' : undefined"
            :title="titleOf(row, col)"
          >
            <slot
              :name="`cell-${col.key}`"
              :row="row"
              :value="valueOf(row, col)"
              :selected="keyOf(row) === selectedKey"
            >
              <template v-if="isEmpty(valueOf(row, col))">
                <span class="ds-data-table__placeholder" aria-hidden="true">{{ placeholder }}</span>
                <VisuallyHidden>{{ placeholderLabel }}</VisuallyHidden>
              </template>
              <template v-else>{{ valueOf(row, col) }}</template>
            </slot>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-data-table:not(.ds-data-table--sticky) {
    overflow-x: auto;
  }
  .ds-data-table {
    /* The narrowest a truncating column gets before the table overflows its pane. */
    --_truncate-min: 8rem;
    --_cell-pad-x: var(--ds-space-3);
    /* Room for the pill's round ends before the first and last cell's text. */
    --_edge-pad-x: var(--ds-space-4);
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-data-table__grid {
    display: grid;
    grid-template-columns: var(--_columns);
    min-width: min-content;
    outline: none;
  }
  .ds-data-table__head,
  .ds-data-table__body,
  .ds-data-table__row {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
  }
  .ds-data-table__head {
    border-bottom: 1px solid var(--ds-border);
    background: var(--ds-background);
  }
  .ds-data-table--sticky .ds-data-table__head {
    position: sticky;
    top: 0;
    z-index: var(--ds-z-raised);
  }

  /* ── Rows ───────────────────────────────────────────────────────────────── */
  .ds-data-table__row {
    position: relative;
    align-items: center;
    min-height: var(--ds-control-height);
    border-radius: var(--ds-radius-pill);
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-data-table__row--head {
    min-height: var(--ds-control-height-sm);
    border-radius: 0;
  }
  .ds-data-table__body > .ds-data-table__row {
    cursor: pointer;
    outline: none;
  }
  /* Hairline between rows, inset from the pill's ends. A pseudo-element rather than a
     border, so it isn't bent by the row's radius. */
  .ds-data-table__body > .ds-data-table__row + .ds-data-table__row::before {
    content: "";
    position: absolute;
    top: 0;
    left: var(--_edge-pad-x);
    right: var(--_edge-pad-x);
    height: 1px;
    background: var(--ds-border);
    pointer-events: none;
  }
  /* A filled row owns its edges: the hairlines above and below it step aside. */
  .ds-data-table__body > .ds-data-table__row:is([data-selected])::before,
  .ds-data-table__body > .ds-data-table__row:is([data-selected]) + .ds-data-table__row::before {
    opacity: 0;
  }
  @media (hover: hover) {
    .ds-data-table__body > .ds-data-table__row:hover:not([data-selected]) {
      background: var(--ds-surface-hover);
    }
    .ds-data-table__body > .ds-data-table__row:hover::before,
    .ds-data-table__body > .ds-data-table__row:hover + .ds-data-table__row::before {
      opacity: 0;
    }
  }
  /* Plain selection: the neutral inverse fill, as on a selected card. */
  .ds-data-table__body > .ds-data-table__row[data-selected] {
    background: var(--ds-surface-inverse);
    color: var(--ds-text-on-inverse);
  }
  /* Inset: rows touch their neighbours, so an outset ring would be overdrawn. */
  .ds-data-table__body > .ds-data-table__row:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: calc(-1 * var(--ds-ring-width));
  }

  /* ── Cells ──────────────────────────────────────────────────────────────── */
  /* One line by default; a column's min-content is then its widest value, so fitted
     columns never squeeze below their text. */
  .ds-data-table__cell {
    padding: var(--ds-space-2) var(--_cell-pad-x);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    text-align: start;
    white-space: nowrap;
  }
  .ds-data-table__cell[data-wrap] {
    white-space: normal;
  }
  .ds-data-table__cell:first-child {
    padding-left: var(--_edge-pad-x);
  }
  .ds-data-table__cell:last-child {
    padding-right: var(--_edge-pad-x);
  }
  .ds-data-table__cell--head {
    padding-block: var(--ds-space-1);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text-muted);
    white-space: nowrap;
  }
  .ds-data-table__cell[data-align="end"] {
    text-align: end;
  }
  .ds-data-table__cell[data-align="center"] {
    text-align: center;
  }
  .ds-data-table__cell[data-numeric] {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .ds-data-table__cell[data-truncate] {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ds-data-table__cell[data-muted],
  .ds-data-table__placeholder {
    color: var(--ds-text-muted);
  }
  /* On the inverse fill, secondary text dims the fill's own text color, as on a card. */
  .ds-data-table__row[data-selected] :is(.ds-data-table__cell[data-muted], .ds-data-table__placeholder) {
    color: inherit;
    opacity: 0.72;
  }
}
</style>
