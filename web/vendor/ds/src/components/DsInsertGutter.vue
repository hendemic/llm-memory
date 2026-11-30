<script setup lang="ts">
import { Plus } from "@lucide/vue";
import { inject, provide, ref, useTemplateRef, watch } from "vue";
import { DS_INSERT_KEY_ATTR, DS_INSERT_SCOPE_ATTR, insertGutterDepthKey } from "./insertGutter";

/**
 * The desktop "insert between" gutter, for document-like lists. Hovering a strip just
 * left of the content shows an outlined "+" at the strip's outer edge and a rule from
 * it across the content at the nearest insertion point; a click emits `insert` with
 * that point's key. What an insert does is the caller's business (typically: open a
 * `DsTitleLine` at that spot).
 *
 * Insertion points are the elements inside that carry this gutter's marker
 * (`dsInsertMarker(scope, key)`). The point sits midway in the gap above a marker, so
 * between two spaced blocks the rule runs through the gap rather than along the next
 * block's top; touching markers (list rows) have no gap, so it sits on their edge.
 *
 * Pointer only, on purpose: it's a shortcut on top of an accessible path the page
 * offers elsewhere (a selection-bar action, a `DsAddLine`). The strip is hidden from
 * assistive tech, takes no focus and ignores touch, and it's marked
 * `data-ds-selection-keep` so a click on it doesn't clear a list selection.
 *
 * The strip sits outside the content box, to its left, and is
 * `--ds-insert-gutter-width` wide (2rem), so the content needs that much free space
 * beside it: a pane's padding or a column gap. Gutters nest (a list of groups, each
 * with its own gutter); where their strips overlap, the inner one wins.
 */
const { scope, label, disabled = false } = defineProps<{
  /** Which markers inside belong to this gutter (see `dsInsertMarker`). */
  scope: string;
  /** Tooltip for the "+" ("Add heading"). */
  label: string;
  /** Hide the gutter (e.g. while dragging, or while an insert is already open). */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The key of the marker whose insertion point was picked. */
  insert: [key: string];
}>();

defineSlots<{ default?: () => unknown }>();

const depth = inject(insertGutterDepthKey, 0) + 1;
provide(insertGutterDepthKey, depth);

const root = useTemplateRef<HTMLElement>("root");
/** The insertion point under the pointer: its key and its offset from the top of the content. */
const active = ref<{ key: string; y: number } | null>(null);

function nearestPoint(clientY: number): { key: string; y: number } | null {
  const el = root.value;
  if (!el) return null;
  const top = el.getBoundingClientRect().top;
  const y = clientY - top;
  const markers = el.querySelectorAll<HTMLElement>(`[${DS_INSERT_SCOPE_ATTR}="${CSS.escape(scope)}"]`);
  return [...markers]
    .flatMap((marker) => {
      const key = marker.getAttribute(DS_INSERT_KEY_ATTR);
      const rect = marker.getBoundingClientRect();
      return key === null ? [] : [{ key, top: rect.top - top, bottom: rect.bottom - top }];
    })
    .map((point, i, all) => {
      const prev = all[i - 1];
      return { key: point.key, y: prev ? (Math.min(prev.bottom, point.top) + point.top) / 2 : point.top };
    })
    .reduce<{ key: string; y: number } | null>(
      (best, point) => (best && Math.abs(best.y - y) <= Math.abs(point.y - y) ? best : point),
      null,
    );
}

function track(event: PointerEvent) {
  active.value = disabled || event.pointerType === "touch" ? null : nearestPoint(event.clientY);
}

function clear() {
  active.value = null;
}

watch(
  () => disabled,
  (off) => {
    if (off) clear();
  },
);

function insert(event: MouseEvent) {
  if (disabled) return;
  const point = active.value ?? nearestPoint(event.clientY);
  if (!point) return;
  clear();
  emit("insert", point.key);
}
</script>

<template>
  <div ref="root" class="ds-insert-gutter">
    <slot />
    <div
      v-if="!disabled"
      class="ds-insert-gutter__strip"
      :style="{ zIndex: depth }"
      aria-hidden="true"
      :title="label"
      data-ds-selection-keep
      @pointermove="track"
      @pointerleave="clear"
      @click="insert"
    >
      <span v-if="active" class="ds-insert-gutter__mark" :style="{ top: `${active.y}px` }">
        <Plus :size="14" :stroke-width="1.5" />
      </span>
    </div>
    <div v-if="active" class="ds-insert-gutter__rule" :style="{ top: `${active.y}px` }" aria-hidden="true" />
  </div>
</template>

<style>
@layer components {
  .ds-insert-gutter {
    /* The "+" circle, the rule's thickness, and the space between the two, so the mark
       has room from the rows without floating loose. */
    --_mark: 1.25rem;
    --_rule: 2px;
    --_gap: 2px;
    position: relative;
  }
  .ds-insert-gutter__strip {
    position: absolute;
    inset-block: 0;
    right: 100%;
    width: var(--ds-insert-gutter-width);
    cursor: pointer;
  }
  /* Outlined, not filled: an invitation (hover), not an action. */
  .ds-insert-gutter__mark {
    position: absolute;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: var(--_mark);
    height: var(--_mark);
    border: 1px solid var(--ds-border-strong);
    border-radius: var(--ds-radius-pill);
    color: var(--ds-icons);
    transform: translateY(-50%);
    pointer-events: none;
  }
  /* Starts just past the circle and runs across the content. */
  .ds-insert-gutter__rule {
    position: absolute;
    left: calc(var(--_mark) + var(--_gap) - var(--ds-insert-gutter-width));
    right: 0;
    height: var(--_rule);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-border-strong);
    transform: translateY(-50%);
    pointer-events: none;
  }
}
</style>
