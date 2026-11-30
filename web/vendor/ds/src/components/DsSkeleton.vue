<script setup lang="ts">
import type { DsTextVariant } from "./DsText.vue";

/**
 * Placeholder shape shown while content loads.
 *
 * - `line` stands in for a line of text: pill-shaped, one text line tall. Set `width`
 *   to the length of the text it replaces (`"60%"`, `"8rem"`).
 * - `block` stands in for a container (a card, an image): container radius.
 * - `circle` stands in for an avatar or icon; `size` sets its diameter.
 *
 * Skeletons are always `aria-hidden`. Mark the region that is loading with
 * `aria-busy="true"` (and give it an accessible name) so assistive tech waits for the
 * real content instead of reading placeholders.
 */
const {
  shape = "line",
  width,
  height,
  size,
  text = "secondary",
} = defineProps<{
  shape?: "line" | "block" | "circle";
  /** Any CSS length. Lines default to 100%, blocks to 100%. */
  width?: string;
  /** Block height. Lines take their height from `text`. */
  height?: string;
  /** Circle diameter. */
  size?: string;
  /** The type role a line stands in for, so the placeholder matches the text's height. */
  text?: DsTextVariant;
}>();
</script>

<template>
  <span
    :class="['ds-skeleton', `ds-skeleton--${shape}`, shape === 'line' && `ds-skeleton--${text}`]"
    :style="{ '--_width': width, '--_height': height, '--_size': size }"
    aria-hidden="true"
  />
</template>

<style>
@layer components {
  .ds-skeleton {
    --_shimmer: color-mix(in srgb, var(--ds-background) 55%, transparent);
    /* One sweep of the highlight. A loop period, not a transition. */
    --_period: 1400ms;
    display: block;
    flex: none;
    background-color: var(--ds-track);
    background-image: linear-gradient(90deg, transparent 0%, var(--_shimmer) 50%, transparent 100%);
    background-size: 200% 100%;
    background-repeat: no-repeat;
    animation: ds-skeleton-shimmer var(--_period) var(--ds-ease) infinite;
  }
  /* A line's box is the text's line box; the bar is inset to the glyph height so a
     stack of lines keeps the rhythm of the text it replaces. */
  .ds-skeleton--line {
    --_leading: var(--ds-type-secondary-leading);
    --_font: var(--ds-type-secondary-size);
    width: var(--_width, 100%);
    height: calc(var(--_font) * var(--_leading));
    border-radius: var(--ds-radius-pill);
    background-clip: content-box;
    padding-block: calc(var(--_font) * (var(--_leading) - 1) / 2 + var(--_font) * 0.1);
    box-sizing: border-box;
  }
  .ds-skeleton--title {
    --_leading: var(--ds-type-title-leading);
    --_font: var(--ds-type-title-size);
  }
  .ds-skeleton--heading {
    --_leading: var(--ds-type-heading-leading);
    --_font: var(--ds-type-heading-size);
  }
  .ds-skeleton--body {
    --_leading: var(--ds-type-body-leading);
    --_font: var(--ds-type-body-size);
  }
  .ds-skeleton--block {
    width: var(--_width, 100%);
    height: var(--_height, var(--ds-tile-min-height));
    border-radius: var(--ds-radius-container);
  }
  .ds-skeleton--circle {
    width: var(--_size, var(--ds-control-height-sm));
    height: var(--_size, var(--ds-control-height-sm));
    border-radius: var(--ds-radius-pill);
  }
  @keyframes ds-skeleton-shimmer {
    from {
      background-position: 150% 0;
    }
    to {
      background-position: -50% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-skeleton {
      animation: none;
      background-image: none;
    }
  }
}
</style>
