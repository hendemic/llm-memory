<script setup lang="ts">
import { Primitive } from "reka-ui";

/**
 * List/content card. `title` + optional `description` cover the common case;
 * the default slot is rendered below them for anything richer.
 * Pass `as="button"` or a router link component to make the whole card interactive.
 *
 * States, in the system's color language — the same ones `DsTile` uses, for a
 * mobile card and a desktop tile of the same meal to read consistently:
 * - `selected` — plain selection: the neutral inverse fill.
 * - `related` — orientation: a thin wayfinding ring marking items connected to the
 *   one you're pointing at (e.g. an original meal and its leftovers).
 * - `derived` — a copy of another item (a leftover): striped, paired with `note`.
 * - `count` > 1 — identical items stacked into one, drawn as offset layers.
 *
 * The `status` slot holds one or more small icons (private, leftover); they sit
 * beside the title, so any number of them never overlaps it.
 * `size="sm"` is the dense variant for grids (e.g. a desktop week).
 */
const {
  variant = "tinted",
  size = "md",
  selected = false,
  related = false,
  derived = false,
  count = 1,
  as = "div",
  title,
  description,
  note,
} = defineProps<{
  variant?: "tinted" | "inverse";
  size?: "md" | "sm";
  selected?: boolean;
  related?: boolean;
  derived?: boolean;
  count?: number;
  as?: string | object;
  title?: string;
  description?: string;
  /** Secondary line under the title, e.g. "Leftover of Mon dinner" (see `DsTile`). */
  note?: string;
}>();

defineSlots<{
  title?: () => unknown;
  description?: () => unknown;
  default?: () => unknown;
  status?: () => unknown;
}>();
</script>

<template>
  <Primitive
    :as="as"
    :class="['ds-card', `ds-card--${selected ? 'inverse' : variant}`, `ds-card--${size}`]"
    :data-selected="selected ? '' : undefined"
    :data-related="related && !selected ? '' : undefined"
    :data-derived="derived ? '' : undefined"
    :data-stacked="count > 1 ? '' : undefined"
    :aria-current="selected ? 'true' : undefined"
  >
    <span class="ds-card__row">
      <span v-if="title || $slots.title" class="ds-card__title">
        <slot name="title">{{ title }}</slot>
      </span>
      <span v-if="$slots.status" class="ds-card__status"><slot name="status" /></span>
    </span>
    <span v-if="note" class="ds-card__note">{{ note }}</span>
    <span v-if="description || $slots.description || count > 1" class="ds-card__meta">
      <span v-if="count > 1" class="ds-card__count">×{{ count }}</span>
      <span v-if="description || $slots.description" class="ds-card__description">
        <slot name="description">{{ description }}</slot>
      </span>
    </span>
    <slot />
  </Primitive>
</template>

<style>
@layer components {
  .ds-card {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
    width: 100%;
    box-sizing: border-box;
    padding: var(--ds-space-3) var(--ds-space-5);
    min-height: var(--ds-control-height);
    justify-content: center;
    border: 0;
    border-radius: var(--ds-radius-container);
    font-family: var(--ds-font-sans);
    text-align: left;
    text-decoration: none;
    transition: filter var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-card--tinted {
    background: var(--ds-surface);
    color: var(--ds-text);
  }
  .ds-card--inverse {
    background: var(--ds-surface-inverse);
    color: var(--ds-text-on-inverse);
  }
  :is(button, a).ds-card {
    cursor: pointer;
  }
  :is(button, a).ds-card:hover {
    filter: brightness(0.97);
  }
  :is(button, a).ds-card:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-card[data-related]:not(:focus-visible) {
    outline: 1px solid var(--ds-wayfinding);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-card[data-derived]:not([data-selected]) {
    background-image: repeating-linear-gradient(
      135deg,
      transparent 0 8px,
      color-mix(in srgb, var(--ds-text) 5%, transparent) 8px 16px
    );
  }
  /* Stacked copies: solid offset layers (canvas-colored with a hairline edge), not
     shadows, so they read the same in both themes (see `DsTile`). */
  .ds-card[data-stacked] {
    --_stack-step: var(--ds-space-1);
    width: calc(100% - 2 * var(--_stack-step));
    margin: 0 calc(2 * var(--_stack-step)) calc(2 * var(--_stack-step)) 0;
    box-shadow:
      var(--_stack-step) var(--_stack-step) 0 -1px var(--ds-background),
      var(--_stack-step) var(--_stack-step) 0 0 var(--ds-border),
      calc(2 * var(--_stack-step)) calc(2 * var(--_stack-step)) 0 -1px var(--ds-background),
      calc(2 * var(--_stack-step)) calc(2 * var(--_stack-step)) 0 0 var(--ds-border);
  }
  .ds-card__row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--ds-space-2);
  }
  .ds-card__title {
    flex: 1;
    min-width: 0;
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    font-weight: var(--ds-type-body-weight);
  }
  .ds-card__status {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-1);
    opacity: 0.6;
  }
  .ds-card__note {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    opacity: 0.72;
  }
  .ds-card--sm {
    padding: var(--ds-space-2) var(--ds-space-3);
    gap: 0;
  }
  /* The count badge and description wrap as whole units. */
  .ds-card__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-card__count {
    display: inline-block;
    padding: 0 var(--ds-space-2);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-background);
    color: var(--ds-text);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    line-height: 1.5;
  }
  .ds-card__description {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    opacity: 0.72;
  }
}
</style>
