<script setup lang="ts">
/**
 * Small, non-interactive status pill ("Active", "Owner", "Current").
 *
 * Pick the tone by meaning, not looks (see the color rules):
 * - `neutral` — a plain attribute (a role, "Personal").
 * - `success` — a positive outcome ("Active", "Saved").
 * - `danger` — an error or blocked state ("Failed").
 * - `wayfinding` — orientation ("Current" household). Not success: being here isn't an outcome.
 * - `action` — something new that asks for attention ("New"). Counts it once toward the
 *   screen's resting coral.
 *
 * `subtle` (default) is a tint with regular text; the icon carries the tone color.
 * `solid` fills with the tone and uses its `-on-` text color.
 */
const { tone = "neutral", appearance = "subtle" } = defineProps<{
  tone?: "neutral" | "success" | "danger" | "wayfinding" | "action";
  appearance?: "subtle" | "solid";
}>();

defineSlots<{ default: () => unknown; icon?: () => unknown }>();
</script>

<template>
  <span :class="['ds-badge', `ds-badge--${tone}`, `ds-badge--${appearance}`]">
    <span v-if="$slots.icon" class="ds-badge__icon"><slot name="icon" /></span>
    <slot />
  </span>
</template>

<style>
@layer components {
  .ds-badge {
    --_height: 1.5rem;
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-1);
    box-sizing: border-box;
    height: var(--_height);
    padding: 0 var(--ds-space-2);
    border-radius: var(--ds-radius-pill);
    background: var(--_fill);
    color: var(--_ink);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    line-height: 1;
    white-space: nowrap;
    vertical-align: middle;
  }
  .ds-badge__icon {
    display: inline-flex;
    margin-left: calc(-1 * var(--ds-space-1) / 2);
    color: var(--_accent);
  }

  .ds-badge--subtle {
    --_ink: var(--ds-text);
  }
  .ds-badge--subtle.ds-badge--neutral {
    --_fill: var(--ds-track);
    --_accent: var(--ds-icons);
  }
  .ds-badge--subtle.ds-badge--success {
    --_fill: var(--ds-success-subtle);
    --_accent: var(--ds-success);
  }
  .ds-badge--subtle.ds-badge--danger {
    --_fill: var(--ds-danger-subtle);
    --_accent: var(--ds-danger);
  }
  .ds-badge--subtle.ds-badge--wayfinding {
    --_fill: var(--ds-wayfinding-subtle);
    --_accent: var(--ds-wayfinding);
  }
  .ds-badge--subtle.ds-badge--action {
    --_fill: var(--ds-action-subtle);
    --_accent: var(--ds-action);
  }

  .ds-badge--solid {
    --_accent: currentColor;
  }
  .ds-badge--solid.ds-badge--neutral {
    --_fill: var(--ds-surface-inverse);
    --_ink: var(--ds-text-on-inverse);
  }
  .ds-badge--solid.ds-badge--success {
    --_fill: var(--ds-success);
    --_ink: var(--ds-text-on-success);
  }
  .ds-badge--solid.ds-badge--danger {
    --_fill: var(--ds-danger);
    --_ink: var(--ds-text-on-danger);
  }
  .ds-badge--solid.ds-badge--wayfinding {
    --_fill: var(--ds-wayfinding);
    --_ink: var(--ds-text-on-wayfinding);
  }
  .ds-badge--solid.ds-badge--action {
    --_fill: var(--ds-action);
    --_ink: var(--ds-text-on-action);
  }
}
</style>
