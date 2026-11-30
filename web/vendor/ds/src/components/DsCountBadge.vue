<script setup lang="ts">
import { computed, useSlots } from "vue";
import { VisuallyHidden } from "reka-ui";
import { dsFormatCount } from "../count";

/**
 * A count or dot that marks something needing attention.
 *
 * - Wrap a control to overlay its top-right corner:
 *   `<DsCountBadge :count="n"><DsIconButton :label="dsCountLabel('Settings', n)" /></DsCountBadge>`.
 *   Over an icon button the badge sits at the icon's corner, not the hit area's.
 * - With no slot it renders inline, e.g. after a list label.
 *
 * The badge itself is `aria-hidden`: it must never be the only carrier of the count.
 * When it overlays a control, put the count in that control's label (`dsCountLabel`).
 * Standalone, pass `srLabel` ("3 pending invites") for screen-reader text.
 *
 * Tones: `action` (default) is "needs attention"; `danger` is an error count;
 * `neutral` is a plain tally that asks for nothing.
 */
const {
  count = 0,
  dot = false,
  max = 9,
  tone = "action",
  srLabel,
} = defineProps<{
  count?: number;
  /** Show a dot instead of a number, e.g. "filters applied". Wins over `count`. */
  dot?: boolean;
  /** Counts above this read as `max+`. */
  max?: number;
  tone?: "action" | "neutral" | "danger";
  /** Visually hidden text announced in place of the badge. */
  srLabel?: string;
}>();

defineSlots<{ default?: () => unknown }>();
const slots = useSlots();

const visible = computed(() => dot || count > 0);
const classes = computed(() => ["ds-count-badge", `ds-count-badge--${tone}`, dot && "ds-count-badge--dot"]);
</script>

<template>
  <span v-if="slots.default" class="ds-count-anchor">
    <slot />
    <span v-if="visible" :class="classes" aria-hidden="true">{{ dot ? "" : dsFormatCount(count, max) }}</span>
    <VisuallyHidden v-if="visible && srLabel">{{ srLabel }}</VisuallyHidden>
  </span>
  <template v-else-if="visible">
    <span :class="classes" aria-hidden="true">{{ dot ? "" : dsFormatCount(count, max) }}</span>
    <VisuallyHidden v-if="srLabel">{{ srLabel }}</VisuallyHidden>
  </template>
</template>

<style>
@layer components {
  .ds-count-badge {
    --_size: 1.25rem;
    display: inline-block;
    box-sizing: border-box;
    min-width: var(--_size);
    height: var(--_size);
    padding: 0 var(--ds-space-1);
    border-radius: var(--ds-radius-pill);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    font-variant-numeric: tabular-nums;
    line-height: var(--_size);
    text-align: center;
    vertical-align: middle;
    white-space: nowrap;
  }
  .ds-count-badge--dot {
    --_size: 0.5rem;
    padding: 0;
  }
  .ds-count-badge--action {
    background: var(--ds-action);
    color: var(--ds-text-on-action);
  }
  .ds-count-badge--neutral {
    background: var(--ds-surface-inverse);
    color: var(--ds-text-on-inverse);
  }
  .ds-count-badge--danger {
    background: var(--ds-danger);
    color: var(--ds-text-on-danger);
  }

  /* Anchored: the badge's centre sits on the point (--_inset-x, --_inset-y) in from the
     anchor's top-right corner. The right edge is pinned, so "9+" grows inward. */
  .ds-count-anchor {
    --_inset-x: 0px;
    --_inset-y: 0px;
    position: relative;
    display: inline-flex;
    vertical-align: middle;
  }
  .ds-count-anchor > .ds-count-badge {
    position: absolute;
    top: calc(var(--_inset-y) - var(--_size) / 2);
    right: calc(var(--_inset-x) - var(--_size) / 2);
    pointer-events: none;
  }
  /* Over an icon button, aim at the icon's corner rather than the hit area's.
     Assumes the recommended icon sizes (md 24–28px, sm 20px, xs 16px). */
  .ds-count-anchor:has(> .ds-icon-button--md),
  .ds-count-anchor:has(> .ds-icon-button--sm) {
    --_inset-x: var(--ds-space-2);
    --_inset-y: var(--ds-space-2);
  }
  .ds-count-anchor:has(> .ds-icon-button--xs) {
    --_inset-x: var(--ds-space-1);
    --_inset-y: var(--ds-space-1);
  }
}
</style>
