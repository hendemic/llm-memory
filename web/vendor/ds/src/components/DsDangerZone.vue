<script setup lang="ts">
import { useId } from "reka-ui";

/**
 * A settings section for permanent actions (delete account, leave or delete a
 * household). A heading and description, then one container of `DsDangerRow`s.
 *
 * The container is the danger role at low emphasis: a danger-subtle tint with a single
 * danger hairline for its edge. The rows' buttons are the quiet destructive outline;
 * the solid red fill stays reserved for the confirm button in the dialog each row
 * should open (`DsConfirmDialog tone="destructive"`).
 */
const {
  title = "Danger zone",
  description,
  headingAs = "h2",
} = defineProps<{
  title?: string;
  description?: string;
  headingAs?: "h2" | "h3";
}>();

defineSlots<{ default?: () => unknown }>();

const headingId = useId(undefined, "ds-danger-zone");
</script>

<template>
  <section class="ds-danger-zone" :aria-labelledby="headingId">
    <header class="ds-danger-zone__header">
      <component :is="headingAs" :id="headingId" class="ds-danger-zone__title">{{ title }}</component>
      <p v-if="description" class="ds-danger-zone__description">{{ description }}</p>
    </header>
    <div class="ds-danger-zone__box"><slot /></div>
  </section>
</template>

<style>
@layer components {
  .ds-danger-zone {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-danger-zone__header {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
  }
  .ds-danger-zone__title {
    margin: 0;
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  :is(h3, h4).ds-danger-zone__title {
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  .ds-danger-zone__description {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  /* One primitive for the edge: the border. The tint is the fill behind it. */
  .ds-danger-zone__box {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--ds-danger);
    border-radius: var(--ds-radius-container);
    background: var(--ds-danger-subtle);
  }
}
</style>
