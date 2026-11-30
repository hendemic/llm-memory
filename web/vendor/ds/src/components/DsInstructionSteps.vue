<script setup lang="ts">
import { useId } from "reka-ui";

/**
 * A numbered how-to (connecting an app, installing to the home screen). An optional
 * sub-heading names the context ("Claude Desktop"); each step is muted body text next
 * to its number. Use one per context, stacked, when the steps differ by platform.
 *
 * Pass plain strings as `steps`, or put your own `<li>` elements in the default slot
 * for steps with links or inline code. It's a real `<ol>`, so the numbers are read out.
 */
const { title, steps = [], headingAs = "h3", start = 1 } = defineProps<{
  title?: string;
  steps?: ReadonlyArray<string>;
  headingAs?: "h2" | "h3" | "h4";
  /** First number, when a list continues another. */
  start?: number;
}>();

defineSlots<{ default?: () => unknown }>();

const headingId = useId(undefined, "ds-steps");
</script>

<template>
  <div class="ds-steps">
    <component :is="headingAs" v-if="title" :id="headingId" class="ds-steps__title">{{ title }}</component>
    <ol
      class="ds-steps__list"
      :start="start"
      :style="{ '--_start': start - 1 }"
      :aria-labelledby="title ? headingId : undefined"
    >
      <slot>
        <li v-for="(step, i) in steps" :key="i">{{ step }}</li>
      </slot>
    </ol>
  </div>
</template>

<style>
@layer components {
  .ds-steps {
    --_marker: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-steps__title {
    margin: 0;
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  h2.ds-steps__title {
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  .ds-steps__list {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
    margin: 0;
    padding: 0;
    list-style: none;
    counter-reset: ds-step var(--_start, 0);
  }
  /* The marker is positioned, not a flex item, so inline links and code in a step
     wrap with its text. */
  .ds-steps__list > li {
    position: relative;
    padding-left: calc(var(--_marker) + var(--ds-space-3));
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    counter-increment: ds-step;
  }
  /* The number, in a pill on the surface tone, centred on the first line of text. */
  .ds-steps__list > li::before {
    content: counter(ds-step);
    position: absolute;
    /* The li's line height; 1lh here would be the marker's own, smaller line. */
    top: calc((var(--ds-type-secondary-size) * var(--ds-type-secondary-leading) - var(--_marker)) / 2);
    left: 0;
    display: grid;
    place-items: center;
    width: var(--_marker);
    height: var(--_marker);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-surface);
    color: var(--ds-text);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    font-variant-numeric: tabular-nums;
  }
  .ds-steps__list > li :is(code, kbd) {
    font-size: inherit;
    color: var(--ds-text);
  }
}
</style>
