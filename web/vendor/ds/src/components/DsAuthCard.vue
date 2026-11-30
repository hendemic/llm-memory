<script setup lang="ts">
import { provide } from "vue";
import { dsAuthCardKey } from "./authCardContext";
import DsText from "./DsText.vue";

/**
 * Centred card for pages with no app chrome: sign in, sign up, password reset, invite
 * accept. The page is the surface tone; the card is a flat container on it (background
 * fill, hairline edge, container radius; no shadow, it isn't floating over anything).
 *
 * Slots, top to bottom: `brand` (a logo), the title (`DsText` title) and subtitle,
 * the default slot (the form fields), `actions` (full-width buttons stacked in order,
 * primary first), and `footer` (a prompt such as "New here? Create an account").
 *
 * `as="form"` makes the card itself the form, so the `actions` buttons can submit it;
 * listeners such as `@submit.prevent` land on the card element.
 *
 * `width`: `sm` (24rem) for sign-in forms, `md` (28rem) for longer ones. Under that
 * width the card fills the screen minus the page gutter. `inline` drops the
 * full-viewport page around it (docs, or a card placed inside another layout).
 */
defineOptions({ inheritAttrs: false });

const {
  title,
  subtitle,
  width = "sm",
  as = "div",
  inline = false,
} = defineProps<{
  title?: string;
  subtitle?: string;
  width?: "sm" | "md";
  as?: "div" | "form" | "section";
  inline?: boolean;
}>();

defineSlots<{
  brand?: () => unknown;
  title?: () => unknown;
  default?: () => unknown;
  actions?: () => unknown;
  footer?: () => unknown;
}>();

provide(dsAuthCardKey, true);
</script>

<template>
  <div :class="['ds-auth', inline && 'ds-auth--inline']">
    <component :is="as" v-bind="$attrs" :class="['ds-auth__card', `ds-auth__card--${width}`]">
      <div v-if="$slots.brand" class="ds-auth__brand"><slot name="brand" /></div>
      <header v-if="title || subtitle || $slots.title" class="ds-auth__header">
        <DsText as="h1" variant="title" class="ds-auth__title">
          <slot name="title">{{ title }}</slot>
        </DsText>
        <p v-if="subtitle" class="ds-auth__subtitle">{{ subtitle }}</p>
      </header>
      <div v-if="$slots.default" class="ds-auth__body"><slot /></div>
      <div v-if="$slots.actions" class="ds-auth__actions"><slot name="actions" /></div>
      <footer v-if="$slots.footer" class="ds-auth__footer"><slot name="footer" /></footer>
    </component>
  </div>
</template>

<style>
@layer components {
  .ds-auth {
    --_gutter: var(--ds-space-4);
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-height: 100dvh;
    padding: max(var(--_gutter), env(safe-area-inset-top)) var(--_gutter)
      max(var(--_gutter), env(safe-area-inset-bottom));
    background: var(--ds-surface);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
  }
  .ds-auth--inline {
    min-height: 0;
  }
  .ds-auth__card {
    --_width: 24rem;
    --_pad: var(--ds-space-8);
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-6);
    box-sizing: border-box;
    width: min(100%, var(--_width));
    margin: 0;
    padding: var(--_pad);
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    background: var(--ds-background);
  }
  .ds-auth__card--md {
    --_width: 28rem;
  }
  .ds-auth__brand {
    display: flex;
    justify-content: center;
    color: var(--ds-icons);
  }
  .ds-auth__header {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    text-align: center;
  }
  .ds-auth__title {
    text-wrap: balance;
  }
  .ds-auth__subtitle {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    text-wrap: pretty;
  }
  .ds-auth__body {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-4);
  }
  .ds-auth__actions {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
  }
  /* Full width regardless of what the consumer passes: stacked CTAs are the pattern. */
  .ds-auth__actions > * {
    width: 100%;
  }
  .ds-auth__footer {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    gap: var(--ds-space-1);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    text-align: center;
  }
  .ds-auth__footer .ds-button--link {
    color: var(--ds-text);
  }

  /* Mobile (48rem = DS_BREAKPOINT_MD): tighter padding so fields keep their width. */
  @media (width < 48rem) {
    .ds-auth__card {
      --_pad: var(--ds-space-5);
    }
  }
}
</style>
