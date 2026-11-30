<script setup lang="ts">
import { Minus, Plus } from "@lucide/vue";
import { computed, ref, useTemplateRef, watch } from "vue";
import DsIconButton from "./DsIconButton.vue";
import DsTextField from "./DsTextField.vue";
import { useFieldControl } from "./field";
import { formatQuantity, parseQuantity } from "./quantity";

/**
 * Amount input that accepts decimals and fractions ("1.5", "1/2", "1 1/2"). It's a
 * text input with `inputmode="decimal"` so iOS offers a keypad with the slash key.
 *
 * Typing never touches the model. The value commits on blur or Enter: unreadable
 * text reverts to the last good value, an empty field commits `null`, and an
 * out-of-range value clamps to `min`/`max` (`out-of-range="revert"` reverts it to the
 * last good value instead, like unreadable text). Call the exposed `commit()` before
 * reading the model in a submit handler, since a pending edit hasn't blurred yet.
 *
 * Arrow Up/Down step by `step`; `steppers` adds −/+ buttons (consider leaving them off
 * on phones, where they crowd the keypad-driven flow).
 */
const {
  min,
  max,
  step = 1,
  fractions = false,
  parse = parseQuantity,
  format,
  steppers = false,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  size = "md",
  placeholder,
  id,
  invalid = false,
  disabled = false,
  readonly = false,
  required = false,
  outOfRange = "clamp",
} = defineProps<{
  min?: number;
  max?: number;
  step?: number;
  /** Display values like 1.5 as "1 1/2" (default format only). */
  fractions?: boolean;
  parse?: (text: string) => number | null;
  format?: (value: number) => string;
  steppers?: boolean;
  decrementLabel?: string;
  incrementLabel?: string;
  size?: "md" | "sm";
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  /** What a typed value outside `min`/`max` commits as: clamped to the bound, or reverted to the last good value. */
  outOfRange?: "clamp" | "revert";
}>();

const model = defineModel<number | null>({ default: null });

// DsTextField wires the surrounding DsFormField itself; this only needs the resolved
// disabled state for the steppers.
const control = useFieldControl(() => ({ id, invalid, disabled, required }));
const display = (value: number | null) => (value === null ? "" : (format ?? ((v: number) => formatQuantity(v, { fractions })))(value));
const clamp = (value: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value));

const text = ref(display(model.value));
watch(model, (value) => {
  text.value = display(value);
});

const inRange = (value: number) => (min === undefined || value >= min) && (max === undefined || value <= max);

/** Commits the typed text now and returns the resulting model value. */
function commit(): number | null {
  const trimmed = text.value.trim();
  const parsed = trimmed === "" ? null : parse(trimmed);
  const next =
    trimmed === ""
      ? null
      : parsed === null
        ? model.value
        : inRange(parsed)
          ? parsed
          : outOfRange === "revert"
            ? model.value
            : clamp(parsed);
  model.value = next;
  // Reformat even when the value didn't change ("1.50" → "1.5", garbage → last good).
  text.value = display(next);
  return next;
}

function stepBy(direction: 1 | -1) {
  if (disabled || readonly) return;
  const current = commit() ?? min ?? 0;
  model.value = clamp(current + direction * step);
}

const atMin = computed(() => min !== undefined && model.value !== null && model.value <= min);
const atMax = computed(() => max !== undefined && model.value !== null && model.value >= max);

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") commit();
  else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    stepBy(event.key === "ArrowUp" ? 1 : -1);
  }
}

const field = useTemplateRef<InstanceType<typeof DsTextField>>("field");
defineExpose({ commit, focus: () => field.value?.focus() });
</script>

<template>
  <DsTextField
    ref="field"
    v-model="text"
    :class="['ds-quantity', steppers && 'ds-quantity--steppers']"
    type="text"
    inputmode="decimal"
    autocomplete="off"
    role="spinbutton"
    :aria-valuenow="model ?? undefined"
    :aria-valuetext="text || undefined"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :size="size"
    :placeholder="placeholder"
    :id="id"
    :invalid="invalid"
    :disabled="disabled"
    :readonly="readonly"
    :required="required"
    @blur="commit"
    @keydown="onKeydown"
  >
    <!-- Steppers stay out of the tab order: the arrow keys do the same job. Pointer-down
         is cancelled so a focused input keeps focus while stepping. -->
    <template v-if="steppers" #leading>
      <DsIconButton
        class="ds-field-action"
        :label="decrementLabel"
        tabindex="-1"
        :disabled="control.disabled.value || readonly || atMin"
        @pointerdown.prevent
        @click="stepBy(-1)"
      >
        <Minus :size="size === 'sm' ? 16 : 18" :stroke-width="2" />
      </DsIconButton>
    </template>
    <template v-if="steppers" #trailing>
      <DsIconButton
        class="ds-field-action"
        :label="incrementLabel"
        tabindex="-1"
        :disabled="control.disabled.value || readonly || atMax"
        @pointerdown.prevent
        @click="stepBy(1)"
      >
        <Plus :size="size === 'sm' ? 16 : 18" :stroke-width="2" />
      </DsIconButton>
    </template>
  </DsTextField>
</template>

<style>
@layer components {
  .ds-quantity .ds-text-field__input {
    font-variant-numeric: tabular-nums;
  }
  .ds-quantity--steppers .ds-text-field__input {
    text-align: center;
  }
}
</style>
