<script setup lang="ts" generic="R extends object">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import type { DsDataTableRowKey } from "./DsDataTable.vue";
import DsCard from "./DsCard.vue";
import DsEmptyState from "./DsEmptyState.vue";
import DsSkeleton from "./DsSkeleton.vue";

/**
 * The phone counterpart of `DsDataTable`: the same records as a full-width stack of
 * cards, each with a title, a description and a meta line ("Dinner · 30 min ·
 * weeknight"). Same selection model and props where they overlap (`rows`, `row-key`,
 * `v-model:selected-key`, `select`, `loading`, empty), so a page can swap one for the
 * other on the breakpoint without touching its state.
 *
 * A selected card takes the neutral inverse fill (plain selection, as in the table).
 * The list is a `role="listbox"` of `role="option"` cards, one tab stop with arrow-key
 * movement; tap, Enter or Space selects.
 *
 * Per card, `item-title` / `item-description` / `item-meta` pick the text, or the
 * `#item` slot renders the card's content yourself.
 */
const {
  rows,
  rowKey,
  label,
  itemTitle,
  itemDescription,
  itemMeta,
  loading = false,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  skeletonRows = 4,
} = defineProps<{
  rows: ReadonlyArray<R>;
  rowKey: DsDataTableRowKey<R>;
  /** Accessible name for the list. */
  label: string;
  itemTitle: (row: R) => string;
  itemDescription?: (row: R) => string | undefined;
  itemMeta?: (row: R) => string | undefined;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  skeletonRows?: number;
}>();

const emit = defineEmits<{ select: [row: R, event: MouseEvent | KeyboardEvent] }>();
defineSlots<{
  empty?: () => unknown;
  item?: (props: { row: R; selected: boolean }) => unknown;
}>();

const selectedKey = defineModel<string | null>("selectedKey", { default: null });

const keyOf = (row: R): string =>
  typeof rowKey === "function" ? rowKey(row) : String((row as Record<PropertyKey, unknown>)[rowKey]);

const focusIndex = ref<number | null>(null);
const selectedIndex = computed(() => rows.findIndex((r) => keyOf(r) === selectedKey.value));
const tabStop = computed(() =>
  Math.min(focusIndex.value ?? (selectedIndex.value >= 0 ? selectedIndex.value : 0), rows.length - 1),
);
watch(
  () => rows.length,
  (n) => {
    if (focusIndex.value !== null && focusIndex.value >= n) focusIndex.value = n > 0 ? n - 1 : null;
  },
);

const list = useTemplateRef<HTMLElement>("list");
async function focusItem(i: number) {
  focusIndex.value = i;
  await nextTick();
  list.value?.querySelectorAll<HTMLElement>(":scope > [role='option']")[i]?.focus();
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
    void focusItem(next);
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
  <div v-if="loading" class="ds-resource-list" role="region" :aria-label="label" aria-busy="true">
    <DsSkeleton v-for="i in skeletonRows" :key="i" shape="block" class="ds-resource-list__skeleton" />
  </div>
  <slot v-else-if="rows.length === 0" name="empty">
    <DsEmptyState :title="emptyTitle" :description="emptyDescription" title-as="p" />
  </slot>
  <div v-else ref="list" class="ds-resource-list" role="listbox" :aria-label="label">
    <DsCard
      v-for="(row, i) in rows"
      :key="keyOf(row)"
      role="option"
      class="ds-resource-list__item"
      :selected="keyOf(row) === selectedKey"
      :title="$slots.item ? undefined : itemTitle(row)"
      :description="$slots.item ? undefined : itemDescription?.(row)"
      :aria-current="undefined"
      :aria-selected="keyOf(row) === selectedKey"
      :tabindex="i === tabStop ? 0 : -1"
      @click="select(row, $event)"
      @focus="focusIndex = i"
      @keydown="onKeydown($event, i)"
    >
      <slot name="item" :row="row" :selected="keyOf(row) === selectedKey">
        <span v-if="itemMeta?.(row)" class="ds-resource-list__meta">{{ itemMeta(row) }}</span>
      </slot>
    </DsCard>
  </div>
</template>

<style>
@layer components {
  .ds-resource-list {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    outline: none;
  }
  .ds-resource-list__item {
    cursor: pointer;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }
  @media (hover: hover) {
    .ds-resource-list__item:hover:not([data-selected]) {
      filter: brightness(0.97);
    }
  }
  .ds-resource-list__item:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  /* Two lines at most, so one long description doesn't make a tall card in a scan list. */
  .ds-resource-list__item .ds-card__description {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .ds-resource-list__meta {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    opacity: 0.72;
  }
  .ds-resource-list__skeleton.ds-skeleton--block {
    height: var(--ds-tile-min-height);
  }
}
</style>
