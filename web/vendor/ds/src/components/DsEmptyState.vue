<script setup lang="ts">
/**
 * What a collection shows when it has nothing in it. Three levels:
 *
 * - `illustrated` — a page-level empty collection. Artwork from the `image` slot, or
 *   `light-src` / `dark-src`, swapped by the resolved color scheme (theme islands
 *   included). The art is decorative (`alt=""`): the title says what's empty.
 * - `plain` — a section or pane with nothing in it: an optional icon (`icon` slot),
 *   title, description and actions.
 * - `inline` — a single caption line inside a list or panel, with an optional
 *   trailing link or action in the `actions` slot.
 *
 * Titles may wrap; they're balanced so a two-line title doesn't leave one word alone.
 */
const {
  variant = "plain",
  title,
  description,
  lightSrc,
  darkSrc,
  titleAs = "h2",
} = defineProps<{
  variant?: "illustrated" | "plain" | "inline";
  /** The inline variant's caption. */
  title?: string;
  description?: string;
  /** Artwork for light backgrounds (usually dark line art). */
  lightSrc?: string;
  /** Artwork for dark backgrounds. Falls back to `light-src`. */
  darkSrc?: string;
  /** Element for the title. Pick the level that fits the page's heading outline. */
  titleAs?: string;
}>();

defineSlots<{
  image?: () => unknown;
  icon?: () => unknown;
  actions?: () => unknown;
  /** Rich description content, in place of the `description` prop. */
  default?: () => unknown;
}>();
</script>

<template>
  <p v-if="variant === 'inline'" class="ds-empty ds-empty--inline">
    <span class="ds-empty__caption">{{ title }}<slot /></span>
    <span v-if="$slots.actions" class="ds-empty__inline-actions"><slot name="actions" /></span>
  </p>
  <div v-else :class="['ds-empty', `ds-empty--${variant}`]">
    <div v-if="variant === 'illustrated' && ($slots.image || lightSrc)" class="ds-empty__art">
      <slot name="image">
        <img class="ds-empty__img ds-empty__img--light" :src="lightSrc" alt="" />
        <img class="ds-empty__img ds-empty__img--dark" :src="darkSrc ?? lightSrc" alt="" />
      </slot>
    </div>
    <div v-else-if="$slots.icon" class="ds-empty__icon" aria-hidden="true"><slot name="icon" /></div>
    <component :is="titleAs" v-if="title" class="ds-empty__title">{{ title }}</component>
    <p v-if="description || $slots.default" class="ds-empty__description">
      <slot>{{ description }}</slot>
    </p>
    <div v-if="$slots.actions" class="ds-empty__actions"><slot name="actions" /></div>
  </div>
</template>

<style>
@layer components {
  .ds-empty {
    --_measure: 24rem;
    --_art-width: min(60%, 16rem);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--ds-space-2);
    margin: 0;
    padding: var(--ds-space-10) var(--ds-space-4);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    text-align: center;
  }
  .ds-empty__art {
    width: var(--_art-width);
    margin-bottom: var(--ds-space-4);
  }
  .ds-empty__img {
    display: block;
    width: 100%;
    height: auto;
  }
  .ds-empty__icon {
    display: inline-flex;
    margin-bottom: var(--ds-space-2);
    color: var(--ds-text-muted);
  }
  .ds-empty__title {
    max-width: var(--_measure);
    margin: 0;
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
    text-wrap: balance;
  }
  :is(h3, h4).ds-empty__title {
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  .ds-empty__description {
    max-width: var(--_measure);
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    text-wrap: pretty;
  }
  .ds-empty__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--ds-space-2);
    margin-top: var(--ds-space-3);
  }

  /* ── Inline ─────────────────────────────────────────────────────────────── */
  .ds-empty--inline {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-start;
    gap: var(--ds-space-1) var(--ds-space-3);
    min-height: var(--ds-control-height-sm);
    padding: var(--ds-space-2) 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    text-align: left;
  }
  .ds-empty__caption {
    color: var(--ds-text-muted);
  }
  .ds-empty__inline-actions {
    display: inline-flex;
    gap: var(--ds-space-2);
  }

  /* ── Art swap ───────────────────────────────────────────────────────────────
     Mirrors how tokens.css resolves color-scheme: the OS preference at the root,
     overridden by the nearest `data-theme` / `.light` / `.dark` ancestor. Resolved
     through two levels of islands, which covers a themed page with islands in it.
     Later rules win at equal specificity, so deeper nesting comes last. */
  .ds-empty__img--dark {
    display: none;
  }
  @media (prefers-color-scheme: dark) {
    .ds-empty__img--light {
      display: none;
    }
    .ds-empty__img--dark {
      display: block;
    }
  }
  :where([data-theme="light"], .light) .ds-empty__img--light,
  :where([data-theme="dark"], .dark) .ds-empty__img--dark {
    display: block;
  }
  :where([data-theme="light"], .light) .ds-empty__img--dark,
  :where([data-theme="dark"], .dark) .ds-empty__img--light {
    display: none;
  }
  :where([data-theme="dark"], .dark) :where([data-theme="light"], .light) .ds-empty__img--light,
  :where([data-theme="light"], .light) :where([data-theme="dark"], .dark) .ds-empty__img--dark {
    display: block;
  }
  :where([data-theme="dark"], .dark) :where([data-theme="light"], .light) .ds-empty__img--dark,
  :where([data-theme="light"], .light) :where([data-theme="dark"], .dark) .ds-empty__img--light {
    display: none;
  }
}
</style>
