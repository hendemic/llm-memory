<script setup lang="ts">
import { Minus, Plus } from "@lucide/vue";
import { computed, ref } from "vue";
import { useFieldControl } from "./field";

/**
 * A standalone − value + control for small counts (servings). One pill with the two
 * buttons nested concentrically in its ends and the value between them.
 *
 * The value is a `role="spinbutton"` and the group's single tab stop: arrow keys step
 * (Up/Right +, Down/Left −), Home and End jump to `min` / `max`, and screen readers hear
 * `value-text` ("4 servings"). The buttons stay out of the tab order (the keys do the
 * same job) and don't take focus from a pointer; each change they make is announced
 * through a polite live region, since focus isn't on the value then. At `min` or `max`
 * the matching button is disabled.
 *
 * Label it with `label` or nest it in `DsFormField`. For typed amounts and fractions,
 * use `DsQuantityField`.
 */
const {
  min = 0,
  max = Infinity,
  step = 1,
  size = "md",
  label,
  valueText,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  id,
  disabled = false,
} = defineProps<{
  min?: number;
  max?: number;
  step?: number;
  size?: "md" | "sm";
  /** Accessible name of the value, when there's no surrounding `DsFormField`. */
  label?: string;
  /** Spoken form of a value ("4 servings"). Defaults to the number. */
  valueText?: (value: number) => string;
  decrementLabel?: string;
  incrementLabel?: string;
  id?: string;
  disabled?: boolean;
}>();

const model = defineModel<number>({ default: 0 });
const control = useFieldControl(() => ({ id, disabled }));

const clamp = (value: number) => Math.min(max, Math.max(min, value));
// Rounds away float drift from fractional steps (0.1 + 0.2).
const tidy = (value: number) => Number(value.toFixed(10));
const atMin = computed(() => model.value <= min);
const atMax = computed(() => model.value >= max);
const spoken = computed(() => (valueText ? valueText(model.value) : String(model.value)));

const announcement = ref("");

function set(value: number, announce: boolean) {
  if (control.disabled.value) return;
  const next = clamp(tidy(value));
  if (next === model.value) return;
  model.value = next;
  announcement.value = announce ? (valueText ? valueText(next) : String(next)) : "";
}

function onKeydown(event: KeyboardEvent) {
  const moves: Record<string, () => number> = {
    ArrowUp: () => model.value + step,
    ArrowRight: () => model.value + step,
    ArrowDown: () => model.value - step,
    ArrowLeft: () => model.value - step,
    Home: () => min,
    End: () => max,
  };
  const move = moves[event.key];
  if (!move || (event.key === "End" && !Number.isFinite(max))) return;
  event.preventDefault();
  // Focus is on the spinbutton, which announces its own new value.
  set(move(), false);
}
</script>

<template>
  <div
    :class="['ds-stepper', `ds-stepper--${size}`]"
    :data-disabled="control.disabled.value || undefined"
  >
    <button
      type="button"
      class="ds-stepper__button"
      tabindex="-1"
      :aria-label="decrementLabel"
      :disabled="control.disabled.value || atMin"
      @pointerdown.prevent
      @click="set(model - step, true)"
    >
      <Minus :size="size === 'sm' ? 16 : 18" :stroke-width="2" aria-hidden="true" />
    </button>
    <span
      :id="control.id.value"
      class="ds-stepper__value"
      role="spinbutton"
      :tabindex="control.disabled.value ? -1 : 0"
      :aria-label="control.labelledBy.value ? undefined : label"
      :aria-labelledby="control.labelledBy.value"
      :aria-describedby="control.describedBy.value"
      :aria-valuenow="model"
      :aria-valuemin="min"
      :aria-valuemax="Number.isFinite(max) ? max : undefined"
      :aria-valuetext="spoken"
      :aria-disabled="control.disabled.value || undefined"
      @keydown="onKeydown"
      >{{ model }}</span
    >
    <button
      type="button"
      class="ds-stepper__button"
      tabindex="-1"
      :aria-label="incrementLabel"
      :disabled="control.disabled.value || atMax"
      @pointerdown.prevent
      @click="set(model + step, true)"
    >
      <Plus :size="size === 'sm' ? 16 : 18" :stroke-width="2" aria-hidden="true" />
    </button>
    <span class="ds-stepper__live" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style>
@layer components {
  .ds-stepper {
    /* Same geometry as a text field: the buttons sit --_inset in from the edge on every
       side, so their pills share the group's centres. */
    --_edge: 1px;
    --_height: var(--ds-control-height);
    --_inset: var(--ds-space-1);
    --_button: calc(var(--_height) - 2 * var(--_inset));
    --_value-min: 3ch;
    position: relative;
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;
    height: var(--_height);
    padding: 0 calc(var(--_inset) - var(--_edge));
    border: var(--_edge) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-pill);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    transition: border-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-stepper--sm {
    --_height: var(--ds-control-height-sm);
  }
  /* It's a form control: focus thickens the edge to the field focus colour, not coral. */
  .ds-stepper:has(> .ds-stepper__value:focus-visible) {
    --_edge: var(--ds-ring-width);
    border-color: var(--ds-border-focus);
  }
  .ds-stepper[data-disabled] {
    opacity: 0.4;
  }

  .ds-stepper__button {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex: none;
    width: var(--_button);
    height: var(--_button);
    padding: 0;
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-icons);
    cursor: pointer;
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      opacity var(--ds-duration-fast) var(--ds-ease);
  }
  @media (hover: hover) {
    .ds-stepper__button:hover:not(:disabled) {
      background: var(--ds-surface-hover);
    }
  }
  .ds-stepper__button:active:not(:disabled) {
    background: var(--ds-surface-hover);
  }
  /* The group already fades as a whole when disabled; only the limit buttons fade here. */
  .ds-stepper:not([data-disabled]) .ds-stepper__button:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .ds-stepper[data-disabled] .ds-stepper__button {
    cursor: not-allowed;
  }
  /* Touch: the small button keeps a 44px target. */
  @media (pointer: coarse) {
    .ds-stepper--sm .ds-stepper__button::before {
      content: "";
      position: absolute;
      inset: calc((var(--_button) - var(--ds-control-height)) / 2);
    }
  }

  .ds-stepper__value {
    min-width: var(--_value-min);
    padding: 0 var(--ds-space-1);
    font-size: var(--ds-type-body-size);
    font-variant-numeric: tabular-nums;
    text-align: center;
    outline: none;
    cursor: default;
  }
  .ds-stepper__live {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
