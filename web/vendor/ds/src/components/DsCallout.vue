<script setup lang="ts">
import { ChevronRight, CircleAlert, CircleCheck, Info, StickyNote } from "@lucide/vue";
import { Primitive } from "reka-ui";
import { type Component, computed } from "vue";

export type DsCalloutTone = "neutral" | "info" | "success" | "danger";

/**
 * Inline notice inside a page, form or panel.
 *
 * Tones map to color roles:
 * - `neutral` — a note or aside. Dashed edge, muted text, no fill. Also the
 *   "derived" relationship link (a leftover pointing back at its original).
 * - `info` — orientation: context about where you are or what you're looking at.
 *   Surface fill with a wayfinding icon. Not for actions (that's coral).
 * - `success` — a positive outcome. Success tint and icon.
 * - `danger` — an error. Danger tint and icon, and `role="alert"` so it's announced
 *   immediately. The other static tones are `role="status"`.
 *
 * Pass `as="button"` or a link component (`RouterLink`, `NuxtLink`) to make the whole
 * callout interactive; it then gets a trailing chevron and drops the live-region role.
 * Replace the default icon with the `icon` slot, or hide it with `hide-icon`.
 */
const {
  tone = "neutral",
  title,
  as = "div",
  hideIcon = false,
} = defineProps<{
  tone?: DsCalloutTone;
  title?: string;
  as?: string | object;
  hideIcon?: boolean;
}>();

defineSlots<{
  default?: () => unknown;
  icon?: () => unknown;
  actions?: () => unknown;
}>();

const defaultIcons: Record<DsCalloutTone, Component> = {
  neutral: StickyNote,
  info: Info,
  success: CircleCheck,
  danger: CircleAlert,
};

// Anything that isn't a plain element (a button, a link, a router-link component) is interactive.
const interactive = computed(() => as === "button" || as === "a" || typeof as === "object");
const role = computed(() => {
  if (interactive.value) return undefined;
  return tone === "danger" ? "alert" : "status";
});
</script>

<template>
  <Primitive
    :as="as"
    :type="as === 'button' ? 'button' : undefined"
    :role="role"
    :class="['ds-callout', `ds-callout--${tone}`, interactive && 'ds-callout--interactive']"
  >
    <span v-if="!hideIcon" class="ds-callout__icon" aria-hidden="true">
      <slot name="icon"><component :is="defaultIcons[tone]" :size="18" :stroke-width="1.75" /></slot>
    </span>
    <span class="ds-callout__content">
      <span v-if="title" class="ds-callout__title">{{ title }}</span>
      <span v-if="$slots.default" class="ds-callout__body"><slot /></span>
      <span v-if="$slots.actions" class="ds-callout__actions"><slot name="actions" /></span>
    </span>
    <ChevronRight
      v-if="interactive"
      class="ds-callout__chevron"
      :size="18"
      :stroke-width="1.75"
      aria-hidden="true"
    />
  </Primitive>
</template>

<style>
@layer components {
  .ds-callout {
    /* The icon box is one body line tall, so the icon centers on the first line. */
    --_line: calc(var(--ds-type-body-size) * var(--ds-type-body-leading));
    --_icon-size: 1.125rem;
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-3);
    box-sizing: border-box;
    width: 100%;
    padding: var(--ds-space-3) var(--ds-space-4);
    border: 1px solid transparent;
    border-radius: var(--ds-radius-container);
    background: transparent;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    text-align: left;
    text-decoration: none;
  }
  .ds-callout__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    height: max(var(--_line), var(--_icon-size));
    color: var(--ds-icons);
  }
  .ds-callout__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  /* Under a title, the body is secondary text; on its own it's the callout's content. */
  .ds-callout__title + .ds-callout__body {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-callout__body {
    overflow-wrap: anywhere;
  }
  .ds-callout__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ds-space-2);
    margin-top: var(--ds-space-2);
  }
  .ds-callout__chevron {
    flex: none;
    align-self: center;
    color: var(--ds-icons);
  }

  /* ── Tones ──────────────────────────────────────────────────────────────── */
  .ds-callout--neutral {
    border-style: dashed;
    border-color: var(--ds-border-strong);
    color: var(--ds-text-muted);
  }
  .ds-callout--neutral .ds-callout__title {
    color: var(--ds-text);
  }
  .ds-callout--info {
    background: var(--ds-surface);
  }
  .ds-callout--info .ds-callout__icon {
    color: var(--ds-wayfinding);
  }
  .ds-callout--success {
    background: var(--ds-success-subtle);
  }
  .ds-callout--success .ds-callout__icon {
    color: var(--ds-success);
  }
  .ds-callout--danger {
    background: var(--ds-danger-subtle);
  }
  .ds-callout--danger .ds-callout__icon {
    color: var(--ds-danger);
  }

  /* ── Interactive ────────────────────────────────────────────────────────── */
  .ds-callout--interactive {
    cursor: pointer;
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-callout--interactive:hover {
    background: var(--ds-surface-hover);
  }
  .ds-callout--interactive:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  /* A link reads as one line: title and body flow together, centered on the chevron. */
  .ds-callout--interactive .ds-callout__icon {
    align-self: center;
  }
}
</style>
