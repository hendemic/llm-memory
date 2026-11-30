<script setup lang="ts">
import { useId } from "reka-ui";

/**
 * A section of a panel body (`DsPanel`, or a sheet showing the same content): a hairline
 * above, a title in the heading role, an optional header action, then the content.
 * Consecutive sections are divided by the hairline; the first one in its container drops
 * it, so it never doubles the panel header's edge.
 *
 * - `actions` slot: a small control at the header's end, e.g. a
 *   `DsButton variant="link" size="xs"` "+ Share".
 *
 * Distinct from `DsSection`, which is an outlined group with its legend in the border.
 */
const { title, titleAs = "h3" } = defineProps<{
  title?: string;
  titleAs?: string;
}>();

defineSlots<{ default?: () => unknown; title?: () => unknown; actions?: () => unknown }>();

const titleId = useId(undefined, "ds-panel-section");
</script>

<template>
  <section class="ds-panel-section" :aria-labelledby="title || $slots.title ? titleId : undefined">
    <header v-if="title || $slots.title || $slots.actions" class="ds-panel-section__header">
      <component
        :is="titleAs"
        v-if="title || $slots.title"
        :id="titleId"
        class="ds-panel-section__title"
      >
        <slot name="title">{{ title }}</slot>
      </component>
      <div v-if="$slots.actions" class="ds-panel-section__actions"><slot name="actions" /></div>
    </header>
    <div class="ds-panel-section__body"><slot /></div>
  </section>
</template>

<style>
@layer components {
  .ds-panel-section {
    /* The header is at least as tall as an xs control, so adding an action doesn't
       move the content below it. */
    --_header-height: 1.75rem;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
    padding-top: var(--ds-space-4);
    border-top: 1px solid var(--ds-border);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-panel-section:first-child {
    padding-top: 0;
    border-top: 0;
  }
  .ds-panel-section__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-3);
    min-height: var(--_header-height);
  }
  .ds-panel-section__title {
    margin: 0;
    min-width: 0;
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  h2.ds-panel-section__title {
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  .ds-panel-section__actions {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-1);
  }
  .ds-panel-section__body {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
  }
}
</style>
