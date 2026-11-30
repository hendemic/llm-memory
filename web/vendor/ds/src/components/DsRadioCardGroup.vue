<script setup lang="ts" generic="T extends string">
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from "reka-ui";
import type { Component } from "vue";
import { useFieldControl } from "./field";

export interface DsRadioCardOption<V extends string = string> {
  value: V;
  title: string;
  description?: string;
  /** Leading icon component; the `icon` slot overrides it. */
  icon?: Component;
  disabled?: boolean;
}

/**
 * Single choice from a few rich options (a theme picker, a plan), as cards with a
 * leading icon, title, description and a trailing radio. Built on reka RadioGroup:
 * one tab stop, arrow keys move and select.
 *
 * The chosen card is plain selection: its edge and radio take the neutral text color.
 * Name the group with `label`, or nest it in `DsFormField`, which labels it.
 */
const {
  options,
  label,
  orientation = "vertical",
  disabled = false,
  required = false,
  invalid = false,
  name,
} = defineProps<{
  options: ReadonlyArray<DsRadioCardOption<T>>;
  label?: string;
  /** `horizontal` lays the cards out in equal columns. */
  orientation?: "vertical" | "horizontal";
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  name?: string;
}>();

const model = defineModel<T>();
const control = useFieldControl(() => ({ disabled, required, invalid }));

defineSlots<{
  icon?: (props: { option: DsRadioCardOption<T>; checked: boolean }) => unknown;
}>();

function onUpdate(value: unknown) {
  model.value = options.find((o) => o.value === value)?.value;
}
</script>

<template>
  <RadioGroupRoot
    :model-value="model"
    :class="['ds-radio-cards', `ds-radio-cards--${orientation}`]"
    :orientation="orientation"
    :disabled="control.disabled.value"
    :required="control.required.value"
    :name="name"
    :aria-label="control.labelledBy.value ? undefined : label"
    :aria-labelledby="control.labelledBy.value"
    :aria-describedby="control.describedBy.value"
    :aria-invalid="control.invalid.value || undefined"
    loop
    @update:model-value="onUpdate"
  >
    <RadioGroupItem
      v-for="option in options"
      :key="option.value"
      v-slot="{ checked }"
      :value="option.value"
      :disabled="option.disabled"
      class="ds-radio-card"
    >
      <span v-if="$slots.icon || option.icon" class="ds-radio-card__icon" aria-hidden="true">
        <slot name="icon" :option="option" :checked="checked">
          <component :is="option.icon" :size="24" :stroke-width="1.75" />
        </slot>
      </span>
      <span class="ds-radio-card__text">
        <span class="ds-radio-card__title">{{ option.title }}</span>
        <span v-if="option.description" class="ds-radio-card__description">{{ option.description }}</span>
      </span>
      <span class="ds-radio-card__radio" aria-hidden="true">
        <RadioGroupIndicator class="ds-radio-card__dot" />
      </span>
    </RadioGroupItem>
  </RadioGroupRoot>
</template>

<style>
@layer components {
  .ds-radio-cards {
    display: grid;
    gap: var(--ds-space-3);
    /* Focus shows on the cards; the roving-focus group itself must not add an edge. */
    outline: none;
  }
  .ds-radio-cards--horizontal {
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
  }
  .ds-radio-card {
    /* Padding absorbs the edge width so the selected (thicker) edge doesn't shift content. */
    --_edge: 1px;
    --_pad: var(--ds-space-4);
    --_radio: 1.25rem;
    --_stroke: 1.5px;
    /* The dot is inset from the radio's edge equally all round, so the circles share a centre. */
    --_dot-inset: 0.3125rem;
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    box-sizing: border-box;
    width: 100%;
    min-height: var(--ds-control-height);
    margin: 0;
    padding: calc(var(--_pad) - var(--_edge));
    border: var(--_edge) solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    background: transparent;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    text-align: left;
    cursor: pointer;
    transition: border-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-radio-card[data-state="checked"] {
    --_edge: var(--ds-ring-width);
    border-color: var(--ds-text);
  }
  .ds-radio-cards[aria-invalid] .ds-radio-card[data-state="unchecked"] {
    border-color: var(--ds-danger);
  }
  .ds-radio-card:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-radio-card[data-disabled] {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .ds-radio-card__icon {
    display: inline-flex;
    flex: none;
    color: var(--ds-icons);
  }
  .ds-radio-card__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  .ds-radio-card__title {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    font-weight: var(--ds-type-body-weight);
  }
  .ds-radio-card__description {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-radio-card__radio {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: var(--_radio);
    height: var(--_radio);
    border: var(--_stroke) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-pill);
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      border-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-radio-card[data-state="checked"] .ds-radio-card__radio {
    border-color: var(--ds-text);
    background: var(--ds-text);
  }
  .ds-radio-card__dot {
    display: block;
    width: calc(var(--_radio) - 2 * var(--_dot-inset));
    height: calc(var(--_radio) - 2 * var(--_dot-inset));
    border-radius: var(--ds-radius-pill);
    background: var(--ds-background);
  }
}
</style>
