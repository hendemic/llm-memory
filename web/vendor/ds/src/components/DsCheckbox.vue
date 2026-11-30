<script setup lang="ts">
import { Check, Minus } from "@lucide/vue";
import { CheckboxIndicator, CheckboxRoot, Label } from "reka-ui";
import { useFieldControl } from "./field";

/**
 * Checkbox on reka Checkbox. `v-model` is `true`, `false` or `"indeterminate"` (a
 * parent whose children are partly checked). The default slot is the label, and the
 * whole row is the hit area. Without a slot, `label` becomes the aria-label.
 *
 * Checked is plain selection: a neutral text-colored fill, never wayfinding or action.
 */
const {
  label,
  id,
  invalid = false,
  disabled = false,
  required = false,
  name,
  value,
} = defineProps<{
  label?: string;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** Form submission name/value, as on a native checkbox. */
  name?: string;
  value?: string;
}>();

const model = defineModel<boolean | "indeterminate">({ default: false });
const control = useFieldControl(() => ({ id, invalid, disabled, required }));
</script>

<template>
  <div class="ds-checkbox" :data-disabled="control.disabled.value || undefined">
    <CheckboxRoot
      :id="control.id.value"
      v-model="model"
      class="ds-checkbox__box"
      :disabled="control.disabled.value"
      :required="control.required.value"
      :name="name"
      :value="value"
      :aria-label="$slots.default ? undefined : label"
      :aria-invalid="control.invalid.value || undefined"
      :aria-describedby="control.describedBy.value"
      :data-invalid="control.invalid.value || undefined"
    >
      <CheckboxIndicator class="ds-checkbox__indicator">
        <Minus v-if="model === 'indeterminate'" :size="14" :stroke-width="3" />
        <Check v-else :size="14" :stroke-width="3" />
      </CheckboxIndicator>
    </CheckboxRoot>
    <Label v-if="$slots.default" :for="control.id.value" class="ds-checkbox__label"><slot /></Label>
  </div>
</template>

<style>
@layer components {
  .ds-checkbox {
    /* Every control is a pill, so the box is a circle; the check (not a dot) is what
       tells it apart from a radio. */
    --_box: 1.25rem;
    --_stroke: 1.5px;
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-3);
    min-height: var(--ds-control-height);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-checkbox__box {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: var(--_box);
    height: var(--_box);
    margin: 0;
    padding: 0;
    border: var(--_stroke) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-background);
    cursor: pointer;
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      border-color var(--ds-duration-fast) var(--ds-ease);
  }
  /* Filled edge-to-edge: the border takes the fill color so there's one shape, not a
     ring around a disc. */
  .ds-checkbox__box[data-state="checked"],
  .ds-checkbox__box[data-state="indeterminate"] {
    border-color: var(--ds-text);
    background: var(--ds-text);
  }
  .ds-checkbox__box[data-invalid][data-state="unchecked"] {
    border-color: var(--ds-danger);
  }
  .ds-checkbox__box:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-checkbox__indicator {
    display: inline-flex;
  }
  .ds-checkbox__label {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    cursor: pointer;
    user-select: none;
  }
  .ds-checkbox[data-disabled] {
    opacity: 0.4;
  }
  .ds-checkbox[data-disabled] :is(.ds-checkbox__box, .ds-checkbox__label) {
    cursor: not-allowed;
  }
}
</style>
