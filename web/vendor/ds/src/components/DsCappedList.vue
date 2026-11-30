<script setup lang="ts" generic="T">
import { computed } from "vue";

/**
 * A bulleted list that stays short: the templates or meals a delete would take with it.
 *
 * - `overflow="more"` (default): the first `max` items, then a muted "+N more" line.
 * - `overflow="scroll"`: every item, in a scroll box capped at `max-height`. The box is
 *   focusable and named (`label`) so keyboard users can scroll it.
 *
 * Items render as text by default; use the `item` slot for anything richer, and
 * `item-key` when items aren't unique strings.
 */
const {
  items,
  max = 5,
  overflow = "more",
  maxHeight,
  label,
  moreLabel = (n: number) => `+${n} more`,
  itemKey,
} = defineProps<{
  items: ReadonlyArray<T>;
  max?: number;
  overflow?: "more" | "scroll";
  /** Scroll mode: any CSS length. */
  maxHeight?: string;
  /** Accessible name for the list (and the scroll box). */
  label?: string;
  moreLabel?: (hidden: number) => string;
  itemKey?: (item: T, index: number) => string | number;
}>();

defineSlots<{ item?: (props: { item: T; index: number }) => unknown }>();

const visible = computed(() => (overflow === "more" ? items.slice(0, max) : items));
const hidden = computed(() => (overflow === "more" ? Math.max(0, items.length - max) : 0));
const keyOf = (item: T, index: number) => itemKey?.(item, index) ?? index;
</script>

<template>
  <div
    :class="['ds-capped-list', `ds-capped-list--${overflow}`]"
    :style="{ '--_max-height': maxHeight }"
    :role="overflow === 'scroll' ? 'region' : undefined"
    :aria-label="overflow === 'scroll' ? label : undefined"
    :tabindex="overflow === 'scroll' ? 0 : undefined"
  >
    <ul class="ds-capped-list__list" :aria-label="label">
      <li v-for="(item, index) in visible" :key="keyOf(item, index)" class="ds-capped-list__item">
        <slot name="item" :item="item" :index="index">{{ item }}</slot>
      </li>
    </ul>
    <p v-if="hidden > 0" class="ds-capped-list__more">{{ moreLabel(hidden) }}</p>
  </div>
</template>

<style>
@layer components {
  .ds-capped-list {
    --_max-height-default: 12rem;
    min-width: 0;
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-capped-list__list {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
    margin: 0;
    padding-left: var(--ds-space-5);
    list-style: disc;
  }
  .ds-capped-list__item {
    overflow-wrap: anywhere;
  }
  .ds-capped-list__item::marker {
    color: var(--ds-text-muted);
  }
  .ds-capped-list__more {
    margin: var(--ds-space-1) 0 0;
    padding-left: var(--ds-space-5);
    color: var(--ds-text-muted);
  }
  .ds-capped-list--scroll {
    max-height: var(--_max-height, var(--_max-height-default));
    overflow-y: auto;
    overscroll-behavior: contain;
    border-radius: var(--ds-radius-container);
  }
  .ds-capped-list--scroll:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
}
</style>
