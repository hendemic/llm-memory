<script setup lang="ts">
import { CircleAlert, CircleCheck, Info } from "@lucide/vue";
import { type Component, computed, inject } from "vue";
import { dsAuthCardKey } from "./authCardContext";
import DsSpinner from "./DsSpinner.vue";

export type DsStatusTone = "loading" | "success" | "error" | "neutral";

/**
 * The state of a multi-step flow, one at a time: "Checking your invite…" → "You're in"
 * or "This invite is no longer valid"; "Check your inbox"; "Password updated". Swap the
 * props as the flow moves and the card stays put.
 *
 * Tones follow the color roles. Only the icon takes the tone; the title and text stay
 * neutral, since green and red text fail contrast at these sizes.
 * - `loading`: a spinner, and `aria-busy` on the card. No actions, usually.
 * - `success`: a success icon on its subtle tint.
 * - `error`: a danger icon on its subtle tint, announced assertively (`role="alert"`).
 * - `neutral`: an informational result ("Check your inbox"). Replace the icon with the
 *   `icon` slot (a mail icon, say).
 *
 * The card is a live region, so each state change is announced. Inside `DsAuthCard` it
 * drops its own container and becomes the card's content; standalone it draws one.
 * Actions stack full width, primary first.
 */
const {
  tone = "neutral",
  title,
  description,
  titleAs = "h1",
} = defineProps<{
  tone?: DsStatusTone;
  title: string;
  description?: string;
  titleAs?: "h1" | "h2" | "h3";
}>();

defineSlots<{
  icon?: () => unknown;
  /** Rich description, in place of the prop. */
  default?: () => unknown;
  actions?: () => unknown;
}>();

const insideAuthCard = inject(dsAuthCardKey, false);

const icons: Record<Exclude<DsStatusTone, "loading">, Component> = {
  success: CircleCheck,
  error: CircleAlert,
  neutral: Info,
};
const icon = computed(() => (tone === "loading" ? undefined : icons[tone]));
</script>

<template>
  <div
    :class="['ds-status-card', `ds-status-card--${tone}`, !insideAuthCard && 'ds-status-card--framed']"
    :role="tone === 'error' ? 'alert' : 'status'"
    :aria-busy="tone === 'loading' ? 'true' : undefined"
  >
    <span class="ds-status-card__icon" aria-hidden="true">
      <DsSpinner v-if="tone === 'loading'" size="lg" />
      <slot v-else name="icon"><component :is="icon" :size="24" :stroke-width="1.75" /></slot>
    </span>
    <div class="ds-status-card__text">
      <component :is="titleAs" class="ds-status-card__title">{{ title }}</component>
      <p v-if="description || $slots.default" class="ds-status-card__description">
        <slot>{{ description }}</slot>
      </p>
    </div>
    <div v-if="$slots.actions" class="ds-status-card__actions"><slot name="actions" /></div>
  </div>
</template>

<style>
@layer components {
  .ds-status-card {
    --_badge: 3rem;
    --_measure: 22rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--ds-space-4);
    box-sizing: border-box;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    text-align: center;
  }
  .ds-status-card--framed {
    --_width: 24rem;
    width: min(100%, var(--_width));
    padding: var(--ds-space-8) var(--ds-space-6);
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    background: var(--ds-background);
  }
  .ds-status-card__icon {
    display: inline-grid;
    place-items: center;
    width: var(--_badge);
    height: var(--_badge);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-surface);
    color: var(--ds-icons);
  }
  .ds-status-card--success .ds-status-card__icon {
    background: var(--ds-success-subtle);
    color: var(--ds-success);
  }
  .ds-status-card--error .ds-status-card__icon {
    background: var(--ds-danger-subtle);
    color: var(--ds-danger);
  }
  .ds-status-card__text {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    max-width: var(--_measure);
  }
  .ds-status-card__title {
    margin: 0;
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
    text-wrap: balance;
  }
  .ds-status-card__description {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    text-wrap: pretty;
  }
  .ds-status-card__actions {
    display: flex;
    flex-direction: column;
    align-self: stretch;
    gap: var(--ds-space-2);
    margin-top: var(--ds-space-2);
  }
  .ds-status-card__actions > * {
    width: 100%;
  }
}
</style>
