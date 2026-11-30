<script setup lang="ts" generic="T, Id extends string, G extends string">
import { computed, mergeProps } from "vue";
import type { DsRunPosition } from "../composables/listGroups";
import type { DsListSelection } from "../composables/useListSelection";
import type { DsSortable } from "../composables/useSortable";
import DsDragPreview from "./DsDragPreview.vue";
import DsDropIndicator from "./DsDropIndicator.vue";

/**
 * One group of a sortable list (one store's items), wired to a shared `useSortable`
 * controller and, optionally, a `useListSelection`. Render one per group; they share
 * the controller, so items move between them.
 *
 * It renders the group's items through the `item` slot and places the
 * `DsDropIndicator` and the touch `DsDragPreview` itself. Bind the slot's `attrs`
 * onto each row's root (`DsChecklistRow` takes them as-is):
 *
 *   <DsSortableList :sortable :selection :group="store.id" :label="store.name">
 *     <template #item="{ item, attrs, selected, dragging, runPosition }">
 *       <DsChecklistRow v-bind="attrs" :label="item.name" :selected :dragging :run-position="runPosition" />
 *     </template>
 *   </DsSortableList>
 *
 * Semantics: a `role="grid"` per group (named by `label`), rows as `row`s with
 * `aria-selected`. Not a listbox: listbox options can't contain controls, and these
 * rows hold a checkbox and a delete button. Keyboard: arrows move between rows (and
 * groups), Space selects, Alt+Arrow moves the focused row (or the selection).
 *
 * `insertAt` opens the `insert` slot in one gap between rows (0 is above the first,
 * the row count is after the last), for content that isn't a row: a heading being
 * typed in at that spot (`DsTitleLine`), say. It's wrapped as a grid `row` with one
 * `gridcell`, so the grid's structure stays valid, and it isn't a sortable row.
 * Leave `insertAt` unset (or `null`) to render nothing.
 *
 * The whole list is the group's drop zone, including `empty` and `footer` content,
 * so dropping anywhere in it lands at the nearest gap. To make a larger wrapper (a
 * whole `DsSection` around the list, say) the drop zone instead, pass `zone={false}`
 * here and bind `v-bind="sortable.zoneAttrs(group)"` on that wrapper yourself; rows
 * are still found by their own attributes, so nothing else changes.
 */
const { sortable, group, selection, label, zone = true, insertAt = null } = defineProps<{
  sortable: DsSortable<T, Id, G>;
  group: G;
  selection?: DsListSelection<Id, G>;
  /** Accessible name for the group (its heading's text). */
  label?: string;
  /** Whether this list binds itself as the group's drop zone. Default `true`. */
  zone?: boolean;
  /** The gap the `insert` slot opens in: 0 above the first row, the row count after the last. */
  insertAt?: number | null;
}>();

defineSlots<{
  item: (props: {
    item: T;
    id: Id;
    index: number;
    attrs: Record<string, unknown>;
    selected: boolean;
    dragging: boolean;
    runPosition: DsRunPosition | undefined;
  }) => unknown;
  /** Shown when the group has no items. Still a drop zone. */
  empty?: () => unknown;
  /** After the rows, inside the drop zone (e.g. an "Add item" link). */
  footer?: () => unknown;
  /** Non-row content in the `insertAt` gap. */
  insert?: () => unknown;
}>();

const rows = computed(() =>
  sortable.itemsOf(group).map((item, index) => {
    const id = sortable.itemKey(item);
    return {
      item,
      id,
      index,
      attrs: mergeProps({ role: "row" }, sortable.itemAttrs(id), selection?.rowAttrs(id) ?? {}),
      selected: selection?.isSelected(id) ?? false,
      dragging: sortable.isDragging(id),
      runPosition: selection?.runPosition(id),
    };
  })
);
// Past the end clamps to the end, so a caller's slot can't vanish between renders.
const insertSlot = computed(() => (insertAt === null ? null : Math.max(0, Math.min(insertAt, rows.value.length))));
const preview = computed(() => (sortable.preview.value?.origin === group ? sortable.preview.value : null));
</script>

<template>
  <div
    class="ds-sortable-list"
    role="grid"
    :aria-label="label"
    :aria-multiselectable="selection ? 'true' : undefined"
    :data-empty="rows.length ? undefined : ''"
    v-bind="zone ? sortable.zoneAttrs(group) : undefined"
  >
    <template v-for="row in rows" :key="row.id">
      <div v-if="insertSlot === row.index && $slots.insert" class="ds-sortable-list__insert" role="row">
        <div role="gridcell"><slot name="insert" /></div>
      </div>
      <DsDropIndicator v-if="sortable.indicatorAt(group, row.index)" />
      <slot
        name="item"
        :item="row.item"
        :id="row.id"
        :index="row.index"
        :attrs="row.attrs"
        :selected="row.selected"
        :dragging="row.dragging"
        :run-position="row.runPosition"
      />
    </template>
    <div v-if="insertSlot === rows.length && $slots.insert" class="ds-sortable-list__insert" role="row">
      <div role="gridcell"><slot name="insert" /></div>
    </div>
    <DsDropIndicator v-if="sortable.indicatorAt(group, rows.length)" />
    <div v-if="!rows.length && $slots.empty" class="ds-sortable-list__empty" role="none"><slot name="empty" /></div>
    <slot name="footer" />
    <DsDragPreview
      v-if="preview"
      :label="preview.label"
      :count="preview.count"
      :x="preview.x"
      :y="preview.y"
      :scheme="preview.scheme"
    />
  </div>
</template>

<style>
@layer components {
  .ds-sortable-list {
    --_empty-min-height: var(--ds-control-height);
    display: flex;
    flex-direction: column;
  }
  .ds-sortable-list__empty {
    display: flex;
    align-items: center;
    min-height: var(--_empty-min-height);
    padding-inline: var(--ds-space-2);
    color: var(--ds-text-muted);
    font-size: var(--ds-type-secondary-size);
  }
}
</style>
