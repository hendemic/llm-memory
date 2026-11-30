<script setup lang="ts" generic="T">
import { Plus, X } from "@lucide/vue";
import { computed, nextTick, useTemplateRef } from "vue";
import { useMediaQuery } from "../composables/useMediaQuery";
import DsButton from "./DsButton.vue";
import DsIconButton from "./DsIconButton.vue";
import DsSwipeToDelete from "./DsSwipeToDelete.vue";

/**
 * An editable list of like rows (a recipe's ingredients): the `row` slot renders each
 * one's fields and gets `{ row, index, remove }`. Rows are the model's items; bind
 * fields to `row.*` directly.
 *
 * - **Adding.** The add link appears only when there are no rows or `is-filled` says the
 *   last row is complete, so the list never grows a pile of blank rows. A new row comes
 *   from `create()` and its first field takes focus.
 * - **Removing.** A labelled × at each row's end on mouse-driven screens; on touch the
 *   row swipes left to delete instead (`DsSwipeToDelete`, which keeps a focusable
 *   delete button for keyboards and screen readers). `swipe` forces either. After a
 *   removal, focus moves to the next row's delete control, the previous row's, or the
 *   add link — never into a field, so removing a row can't pop a combobox open or raise
 *   the on-screen keyboard. `focus-after-remove` (default `true`) turns this off, for
 *   removals that aren't user-initiated (e.g. auto-cleaning an emptied row on blur); it
 *   still guards focus from falling to `<body>` if the removed control held it.
 * - **Empty.** The `empty` slot (or `empty-text`) shows while there are no rows.
 *
 * Object rows are tracked by identity, so reordering or removing doesn't reuse another
 * row's DOM; pass `row-key` for rows that are primitives or get replaced wholesale.
 */
const {
  create,
  isFilled = () => true,
  addLabel = "Add",
  removeLabel = (_row: T, index: number) => `Remove row ${index + 1}`,
  emptyText,
  swipe = "auto",
  max,
  rowKey,
  focusAfterRemove = true,
} = defineProps<{
  /** Makes a blank row. */
  create: () => T;
  /** Whether a row is complete enough to offer another. */
  isFilled?: (row: T) => boolean;
  addLabel?: string;
  /** Accessible name of a row's remove control ("Remove Chickpeas"). */
  removeLabel?: (row: T, index: number) => string;
  emptyText?: string;
  /** Swipe to delete: on touch screens (`auto`), always, or never. */
  swipe?: boolean | "auto";
  max?: number;
  rowKey?: (row: T, index: number) => PropertyKey;
  /**
   * Whether removing a row moves focus to the next row's delete control (or the
   * previous row's, or the add link). Default `true`. Set `false` for removals that
   * aren't a direct user action, so cleanup doesn't steal focus; the exposed `remove`
   * can also override this per call.
   */
  focusAfterRemove?: boolean;
}>();

const rows = defineModel<T[]>({ default: () => [] });

defineSlots<{
  row: (props: { row: T; index: number; remove: () => void }) => unknown;
  empty?: () => unknown;
}>();

const coarse = useMediaQuery("(pointer: coarse)");
const useSwipe = computed(() => (swipe === "auto" ? coarse.value : swipe));

const ids = new WeakMap<object, number>();
let nextId = 0;
function keyOf(row: T, index: number): PropertyKey {
  if (rowKey) return rowKey(row, index);
  if (typeof row !== "object" || row === null) return index;
  const known = ids.get(row);
  if (known !== undefined) return known;
  const id = nextId++;
  ids.set(row, id);
  return id;
}

const canAdd = computed(() => {
  if (max !== undefined && rows.value.length >= max) return false;
  const last = rows.value.at(-1);
  return last === undefined || isFilled(last);
});

const list = useTemplateRef<HTMLElement>("list");
const addButton = useTemplateRef<{ $el: HTMLElement }>("addButton");
const FIELD = "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)";
// The remove control, never a field: focusing it after a removal can't pop a combobox
// open or raise the on-screen keyboard.
const CONTROL = ".ds-rows__remove, .ds-swipe__delete";

function focusRow(index: number): boolean {
  const row = list.value?.children[index];
  const field = row?.querySelector<HTMLElement>(FIELD);
  field?.focus();
  return field !== undefined && field !== null;
}

function focusRowControl(index: number): boolean {
  const row = list.value?.children[index];
  const control = row?.querySelector<HTMLElement>(CONTROL);
  control?.focus();
  return control !== undefined && control !== null;
}

async function add() {
  rows.value = [...rows.value, create()];
  await nextTick();
  focusRow(rows.value.length - 1);
}

async function remove(index: number, options: { focus?: boolean } = {}) {
  const { focus = focusAfterRemove } = options;
  const row = list.value?.children[index];
  const hadFocus = !focus && (row?.contains(document.activeElement) ?? false);
  rows.value = rows.value.filter((_, i) => i !== index);
  if (!focus && !hadFocus) return;
  await nextTick();
  if (focusRowControl(index) || focusRowControl(index - 1)) return;
  addButton.value?.$el.focus();
}

defineExpose({ add, remove });
</script>

<template>
  <div class="ds-rows">
    <ul v-if="rows.length" ref="list" class="ds-rows__list">
      <li v-for="(row, index) in rows" :key="keyOf(row, index)" class="ds-rows__item">
        <DsSwipeToDelete v-if="useSwipe" :label="removeLabel(row, index)" @delete="remove(index)">
          <div class="ds-rows__row">
            <slot name="row" :row="row" :index="index" :remove="() => remove(index)" />
          </div>
        </DsSwipeToDelete>
        <div v-else class="ds-rows__row">
          <slot name="row" :row="row" :index="index" :remove="() => remove(index)" />
          <DsIconButton size="sm" class="ds-rows__remove" :label="removeLabel(row, index)" @click="remove(index)">
            <X :size="18" :stroke-width="1.75" />
          </DsIconButton>
        </div>
      </li>
    </ul>
    <p v-else-if="$slots.empty || emptyText" class="ds-rows__empty">
      <slot name="empty">{{ emptyText }}</slot>
    </p>
    <div v-if="canAdd" class="ds-rows__add">
      <DsButton ref="addButton" variant="link" @click="add">
        <template #icon><Plus :size="16" :stroke-width="2" /></template>
        {{ addLabel }}
      </DsButton>
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-rows {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
    min-width: 0;
  }
  .ds-rows__list {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .ds-rows__row {
    display: flex;
    align-items: center;
    gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-rows__remove {
    flex: none;
  }
  .ds-rows__empty {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-rows__add {
    display: flex;
  }
}
</style>
