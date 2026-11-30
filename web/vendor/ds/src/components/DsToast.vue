<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, X } from "@lucide/vue";
import { ToastAction, ToastClose, ToastDescription, ToastRoot, ToastTitle } from "reka-ui";
import { type Component, useId } from "vue";
import { DS_TOAST_DEFAULT_DURATION, type DsToastAction, type DsToastTone } from "../composables/useToaster";
import DsButton from "./DsButton.vue";
import DsIconButton from "./DsIconButton.vue";

/**
 * One toast. Usually rendered for you by `DsToaster` from `useToaster().show()`; render
 * it directly inside a `DsToaster` for a toast driven by app state, e.g.
 * `<DsToast v-model:open="needRefresh" :duration="0" title="Update available" :actions="[…]" />`.
 *
 * Tones: `info` is a neutral report (neutral icon — a toast reports an event, it isn't
 * orientation, so it doesn't spend wayfinding), `success` a positive outcome, `danger`
 * an error. Danger is announced assertively; the others politely.
 *
 * Built on reka Toast: the timer pauses while the pointer is over or focus is inside
 * the toaster, Escape and swipe dismiss, and F8 jumps to the toaster.
 */
const {
  tone = "info",
  title,
  description,
  actions = [],
  duration = DS_TOAST_DEFAULT_DURATION,
  dismissible = true,
  dismissLabel = "Dismiss",
} = defineProps<{
  tone?: DsToastTone;
  title: string;
  description?: string;
  actions?: readonly DsToastAction[];
  /** Milliseconds. `0` keeps the toast until it's dismissed or an action is taken. */
  duration?: number;
  dismissible?: boolean;
  dismissLabel?: string;
}>();

const open = defineModel<boolean>("open", { default: true });

defineSlots<{
  /** Rich description content, in place of the `description` prop. */
  default?: () => unknown;
  icon?: () => unknown;
}>();

const icons: Record<DsToastTone, Component> = { info: Info, success: CircleCheck, danger: CircleAlert };

// Reka listens for Escape on the whole window, so without this any Escape (closing a
// dialog, cancelling an edit) would also close every toast, sticky prompts included.
// Only the toast that has focus closes.
//
// This must NOT call preventDefault on the event: it's the same KeyboardEvent every
// dismissable layer (menus, dialogs, popovers) sees, and a prevented Escape tells them
// not to close. Instead the toast notes that this Escape isn't for it and declines the
// close request reka makes right after.
const uid = useId();
let ignoreEscapeClose = false;
function onEscapeKeyDown() {
  const focused = document.activeElement?.closest("[data-ds-toast]");
  ignoreEscapeClose = focused?.getAttribute("data-ds-toast") !== uid;
  // Reka closes synchronously in the same handler; anything later isn't this Escape.
  queueMicrotask(() => (ignoreEscapeClose = false));
}
function onOpenChange(next: boolean) {
  if (!next && ignoreEscapeClose) return;
  open.value = next;
}
</script>

<template>
  <ToastRoot
    :open="open"
    @update:open="onOpenChange"
    :duration="duration"
    :type="tone === 'danger' ? 'foreground' : 'background'"
    :class="['ds-toast', `ds-toast--${tone}`]"
    :data-ds-toast="uid"
    @escape-key-down="onEscapeKeyDown"
  >
    <span class="ds-toast__icon" aria-hidden="true">
      <slot name="icon"><component :is="icons[tone]" :size="18" :stroke-width="1.75" /></slot>
    </span>
    <div class="ds-toast__content">
      <ToastTitle class="ds-toast__title">{{ title }}</ToastTitle>
      <ToastDescription v-if="description || $slots.default" class="ds-toast__description">
        <slot>{{ description }}</slot>
      </ToastDescription>
      <div v-if="actions.length" class="ds-toast__actions">
        <ToastAction v-for="a in actions" :key="a.label" :alt-text="a.altText ?? a.label" as-child>
          <DsButton size="sm" :variant="a.variant ?? 'secondary'" @click="a.onClick?.()">{{ a.label }}</DsButton>
        </ToastAction>
      </div>
    </div>
    <ToastClose v-if="dismissible" as-child>
      <DsIconButton class="ds-toast__close" :label="dismissLabel">
        <X :size="18" :stroke-width="1.75" />
      </DsIconButton>
    </ToastClose>
  </ToastRoot>
</template>

<style>
@layer components {
  .ds-toast {
    --_line: calc(var(--ds-type-body-size) * var(--ds-type-body-leading));
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-3);
    box-sizing: border-box;
    width: 100%;
    padding: var(--ds-space-3) var(--ds-space-1) var(--ds-space-3) var(--ds-space-4);
    /* Overlay level. The border is the dark-mode separation (shadows are light-only);
       it stays in light mode too, as on the pill-select panel. */
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    background: var(--ds-background);
    box-shadow: var(--ds-shadow-overlay);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    pointer-events: auto;
    list-style: none;
  }
  .ds-toast:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-toast__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    height: var(--_line);
    color: var(--ds-icons);
  }
  .ds-toast__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  .ds-toast__title {
    overflow-wrap: anywhere;
  }
  .ds-toast__description {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    overflow-wrap: anywhere;
  }
  .ds-toast__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ds-space-2);
    margin-top: var(--ds-space-2);
  }
  /* Full touch target, centered on the title line without making the toast taller. */
  .ds-toast__close {
    flex: none;
    margin-block: calc((var(--_line) - var(--ds-control-height)) / 2);
  }
  .ds-toast--success .ds-toast__icon {
    color: var(--ds-success);
  }
  .ds-toast--danger .ds-toast__icon {
    color: var(--ds-danger);
  }

  /* ── Motion ─────────────────────────────────────────────────────────────────
     Slides in from the toaster's edge (set by DsToaster as --_enter-y); swipe follows
     the finger via reka's --reka-toast-swipe-* properties. */
  .ds-toast[data-state="open"] {
    animation: ds-toast-in var(--ds-duration-base) var(--ds-ease);
  }
  .ds-toast[data-state="closed"] {
    animation: ds-toast-out var(--ds-duration-fast) var(--ds-ease) forwards;
  }
  .ds-toast[data-swipe="move"] {
    translate: var(--reka-toast-swipe-move-x, 0) var(--reka-toast-swipe-move-y, 0);
  }
  .ds-toast[data-swipe="cancel"] {
    translate: 0 0;
    transition: translate var(--ds-duration-base) var(--ds-ease);
  }
  .ds-toast[data-swipe="end"] {
    animation: ds-toast-swipe-out var(--ds-duration-fast) var(--ds-ease) forwards;
  }
  @keyframes ds-toast-in {
    from {
      opacity: 0;
      translate: 0 var(--_enter-y, 0.5rem);
    }
  }
  @keyframes ds-toast-out {
    to {
      opacity: 0;
    }
  }
  @keyframes ds-toast-swipe-out {
    from {
      translate: var(--reka-toast-swipe-end-x, 0) var(--reka-toast-swipe-end-y, 0);
    }
    to {
      opacity: 0;
      translate: calc(var(--reka-toast-swipe-end-x, 0px) * 3) calc(var(--reka-toast-swipe-end-y, 0px) * 3);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-toast[data-state],
    .ds-toast[data-swipe] {
      animation: none;
      transition: none;
    }
  }
}
</style>
