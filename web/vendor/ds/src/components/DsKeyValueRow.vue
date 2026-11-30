<script setup lang="ts">
import { computed, inject, useSlots } from "vue";
import { dsKeyValueKey } from "./keyValueContext";
import { hasRenderedContent } from "./slots";

/**
 * One label/value pair in a `DsKeyValueList`. The value comes from `value` or the default
 * slot (for rich values: a badge, a link). An empty value (`null`, `undefined`, `""` or an
 * empty slot) shows the list's placeholder, or drops the whole row when `optional`.
 *
 * `quantity` sets the value as an amount: secondary text in tabular figures, no wrapping. It's
 * the default in a `line-items` list; pass `:quantity="false"` to opt a row out.
 */
const { label, value, optional = false, quantity = undefined } = defineProps<{
  label?: string;
  value?: string | number | null;
  /** Hide the row entirely when its value is empty. */
  optional?: boolean;
  quantity?: boolean;
}>();

defineSlots<{ default?: () => unknown; label?: () => unknown }>();

const list = inject(dsKeyValueKey, null);
const slots = useSlots();

const hasValue = () =>
  slots.default ? hasRenderedContent(slots.default() as never) : value !== undefined && value !== null && value !== "";
const asQuantity = computed(() => quantity ?? list?.variant() === "line-items");
</script>

<template>
  <div v-if="!optional || hasValue()" class="ds-kv__row">
    <dt class="ds-kv__label"><slot name="label">{{ label }}</slot></dt>
    <dd :class="['ds-kv__value', asQuantity && 'ds-kv__value--quantity']">
      <slot v-if="hasValue()">{{ value }}</slot>
      <template v-else>
        <span class="ds-kv__placeholder" aria-hidden="true">{{ list?.placeholder() ?? "—" }}</span>
        <span class="ds-kv__sr">{{ list?.emptyLabel() ?? "None" }}</span>
      </template>
    </dd>
  </div>
</template>

<style>
@layer components {
  /* Labels are secondary text; values are body. */
  .ds-kv__label {
    flex: 0 1 auto;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    /* break-word, not anywhere: a label never splits inside a word ("Sour|ce"). */
    overflow-wrap: break-word;
  }
  /* Line items: the label is the item itself, so it reads at full strength. */
  .ds-kv--line-items .ds-kv__label {
    flex: 1 1 auto;
    min-width: 0;
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    color: var(--ds-text);
  }
  .ds-kv__value {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    text-align: end;
    overflow-wrap: break-word;
    text-wrap: pretty;
  }
  /* Amounts (DsText's `numeric` secondary text): they line up and never break mid-value. */
  .ds-kv__value--quantity {
    flex: none;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow-wrap: normal;
    color: var(--ds-text-muted);
  }
  .ds-kv__placeholder {
    color: var(--ds-text-muted);
  }
  .ds-kv__sr {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
