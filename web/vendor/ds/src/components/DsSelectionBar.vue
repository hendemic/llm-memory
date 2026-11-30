<script setup lang="ts">
import { VisuallyHidden } from "reka-ui";
import { computed } from "vue";
import DsButton from "./DsButton.vue";

/**
 * The bar for a multi-selection: "N selected", bulk actions, and Clear.
 *
 * Its space is reserved from the start: the component always renders a band one bar
 * tall, and the bar appears inside it. Place it directly above the list's scroll area
 * (not inside it). Starting a selection never moves the row you're about to click
 * next, and the bar never covers a row or a drop target, even mid-drag. Attributes
 * (`class`, `style`) go on the reserved band.
 *
 * Flat level: a surface band with a hairline under it; nothing scrolls beneath it, so
 * it needs no shadow. The bar is marked `data-ds-selection-keep`, so clicking it
 * doesn't count as a background click that clears the selection. The count is
 * announced politely as it changes.
 *
 * Shows while `count` ≥ `minCount` (default 1). Keep it at 1 when the bar carries an
 * action that makes sense for a single row (e.g. "New heading" from the selection);
 * raise it to 2 when its actions are only bulk ones, so one selected row needs no bar.
 */
const {
  count,
  minCount = 1,
  label,
  clearLabel = "Clear",
} = defineProps<{
  count: number;
  minCount?: number;
  /** Replaces "N selected". */
  label?: string;
  clearLabel?: string;
}>();

defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ clear: [] }>();
defineSlots<{ actions?: () => unknown }>();

const text = computed(() => label ?? `${count} selected`);
const open = computed(() => count >= minCount);
</script>

<template>
  <div v-bind="$attrs" class="ds-selection-bar-space">
    <VisuallyHidden aria-live="polite">{{ open ? text : "" }}</VisuallyHidden>
    <Transition name="ds-selection-bar">
      <div v-if="open" class="ds-selection-bar" role="toolbar" :aria-label="text" data-ds-selection-keep>
        <span class="ds-selection-bar__count" aria-hidden="true">{{ text }}</span>
        <div v-if="$slots.actions" class="ds-selection-bar__actions"><slot name="actions" /></div>
        <DsButton class="ds-selection-bar__clear" variant="ghost" size="sm" @click="emit('clear')">
          {{ clearLabel }}
        </DsButton>
      </div>
    </Transition>
  </div>
</template>

<style>
@layer components {
  /* The reserved band: always one bar tall, whether or not the bar is showing. */
  .ds-selection-bar-space {
    /* A sm button plus the bar's padding and hairline. */
    --_height: calc(var(--ds-control-height-sm) + 2 * var(--ds-space-1) + 1px);
    position: relative;
    flex: none;
    display: flex;
    flex-direction: column;
    min-height: var(--_height);
  }
  .ds-selection-bar {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    min-height: var(--_height);
    padding: var(--ds-space-1) var(--ds-space-2) var(--ds-space-1) var(--ds-space-4);
    border-bottom: 1px solid var(--ds-border);
    background: var(--ds-surface);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
  }
  .ds-selection-bar__count {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
    font-variant-numeric: tabular-nums;
    color: var(--ds-text-muted);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* One line, so the bar never outgrows its reserved band. */
  .ds-selection-bar__actions {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-1);
    margin-inline-start: auto;
  }
  .ds-selection-bar__clear {
    flex: none;
  }
  .ds-selection-bar__count + .ds-selection-bar__clear {
    margin-inline-start: auto;
  }

  /* It fades in place: the band doesn't move, so there's no shape to explain. */
  .ds-selection-bar-enter-active,
  .ds-selection-bar-leave-active {
    transition: opacity var(--ds-duration-fast) var(--ds-ease);
  }
  /* A bar fading out while a new one fades in overlaps it instead of stacking. */
  .ds-selection-bar-leave-active {
    position: absolute;
    inset: 0;
  }
  .ds-selection-bar-enter-from,
  .ds-selection-bar-leave-to {
    opacity: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-selection-bar-enter-active,
    .ds-selection-bar-leave-active {
      transition: none;
    }
  }
}
</style>
