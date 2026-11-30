<script setup lang="ts">
import { Primitive } from "reka-ui";

/** The type roles: title (H1), heading (H2), subheading (H3), body, secondary, legend. See `.claude/rules/typography.md`. */
export type DsTextVariant = "title" | "heading" | "subheading" | "body" | "secondary" | "legend";

const { variant = "body", as = "span", tone = "default", numeric = false } = defineProps<{
  variant?: DsTextVariant;
  as?: string;
  /** `muted` recedes body text; secondary is already muted. */
  tone?: "default" | "muted";
  /**
   * Amounts (2 cups, ×3): tabular figures that line up in a column, never break
   * mid-value ("1 1/2 cups") and end-align in block use. A figure style, not a role.
   */
  numeric?: boolean;
}>();
</script>

<template>
  <Primitive
    :as="as"
    :class="['ds-text', `ds-text--${variant}`, tone === 'muted' && 'ds-text--muted', numeric && 'ds-text--numeric']"
  >
    <slot />
  </Primitive>
</template>

<style>
@layer components {
  .ds-text {
    margin: 0;
    font-family: var(--ds-font-sans);
    color: inherit;
  }
  .ds-text--title {
    font-size: var(--ds-type-title-size);
    line-height: var(--ds-type-title-leading);
    font-weight: var(--ds-type-title-weight);
    letter-spacing: var(--ds-type-title-tracking);
  }
  .ds-text--heading {
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  .ds-text--subheading {
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  .ds-text--body {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    font-weight: var(--ds-type-body-weight);
  }
  .ds-text--secondary {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text-muted);
  }
  .ds-text--legend {
    font-size: var(--ds-type-legend-size);
    line-height: var(--ds-type-legend-leading);
    font-weight: var(--ds-type-legend-weight);
    color: var(--ds-text-faint);
  }
  .ds-text--muted {
    color: var(--ds-text-muted);
  }
  .ds-text--numeric {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    text-align: end;
  }
}
</style>
