<script setup lang="ts">
import { Label, useId } from "reka-ui";
import { computed, provide } from "vue";
import { dsFieldKey } from "./field";

/**
 * A setting: its label (and an optional description) on one side, the control on the
 * other. The label is bound to the control, so clicking it operates the control and
 * assistive tech reads it as the control's name, with the description as its
 * description.
 *
 * - **Ds form controls** (`DsSwitch`, `DsCheckbox`, `DsSelect`, `DsQuantityField`,
 *   `DsTextField`) pick the wiring up on their own, the same way they do inside
 *   `DsFormField`: put them in the slot without a label of their own.
 * - **Anything else** takes the wiring from the slot props: `id` and `describedby` for a
 *   native control, or `labelledby` for a composite one. A stepper is a
 *   `role="group"` with `aria-labelledby="labelledby"`. A `DsToggleChip` keeps its own
 *   label (it names the state, "Shared") and takes `aria-describedby` from the row.
 *
 * `size="sm"` is the dense form for desktop panels. `disabled` dims the label and
 * disables a nested Ds control.
 */
const {
  label,
  description,
  id,
  size = "md",
  disabled = false,
} = defineProps<{
  label: string;
  description?: string;
  /** Overrides the generated control id. */
  id?: string;
  size?: "md" | "sm";
  disabled?: boolean;
}>();

defineSlots<{
  default?: (props: { id: string; labelledby: string; describedby: string | undefined; disabled: boolean }) => unknown;
  description?: () => unknown;
}>();

const baseId = useId(undefined, "ds-setting");
const controlId = computed(() => id ?? baseId);
const labelId = computed(() => `${controlId.value}-label`);
const descriptionId = computed(() => `${controlId.value}-description`);
const describedBy = computed(() => (description ? descriptionId.value : undefined));

provide(dsFieldKey, {
  id: controlId,
  labelId,
  describedBy,
  invalid: computed(() => false),
  required: computed(() => false),
  disabled: computed(() => disabled),
});
</script>

<template>
  <div :class="['ds-setting-row', `ds-setting-row--${size}`]" :data-disabled="disabled || undefined">
    <div class="ds-setting-row__text">
      <Label :id="labelId" :for="controlId" class="ds-setting-row__label">{{ label }}</Label>
      <p v-if="description || $slots.description" :id="descriptionId" class="ds-setting-row__description">
        <slot name="description">{{ description }}</slot>
      </p>
    </div>
    <div class="ds-setting-row__control">
      <slot :id="controlId" :labelledby="labelId" :describedby="describedBy" :disabled="disabled" />
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-4);
    min-height: var(--ds-control-height);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-setting-row--sm {
    min-height: var(--ds-control-height-sm);
  }
  .ds-setting-row__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  .ds-setting-row__label {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    cursor: default;
  }
  .ds-setting-row__description {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    text-wrap: pretty;
  }
  .ds-setting-row__control {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-2);
  }
  /* Nested switches and checkboxes bring a 44px row of their own; the setting row
     already provides the height. */
  .ds-setting-row__control > :is(.ds-switch, .ds-checkbox) {
    min-height: 0;
  }
  .ds-setting-row[data-disabled] .ds-setting-row__text {
    opacity: 0.4;
  }
}
</style>
