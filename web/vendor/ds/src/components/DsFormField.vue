<script setup lang="ts">
import { CircleAlert, CircleCheck, LoaderCircle } from "@lucide/vue";
import { Label, useId } from "reka-ui";
import { computed, provide } from "vue";
import { dsFieldKey } from "./field";

export type DsFieldStatusTone = "neutral" | "checking" | "success" | "error";

/**
 * Label, control, help and message for one form control. Nested Ds controls pick up
 * the generated id, `aria-describedby`, `aria-invalid` and `required` automatically;
 * a native element can take them from the default slot's props instead.
 *
 * `error` is the validation result (it wins over `status` and marks the control
 * invalid). `status` is a live message with a `statusTone`, for async checks such as
 * "Checking availability…" → "Available". Both render in one `aria-live="polite"`
 * line that is always in the DOM, so screen readers announce changes to it.
 */
const {
  label,
  help,
  error,
  status,
  statusTone = "neutral",
  required = false,
  disabled = false,
  hideLabel = false,
  id,
} = defineProps<{
  label: string;
  help?: string;
  error?: string;
  status?: string;
  statusTone?: DsFieldStatusTone;
  /** Shows the marker and marks the control required. */
  required?: boolean;
  disabled?: boolean;
  /** Keeps the label for assistive tech but hides it visually (e.g. an inline rename). */
  hideLabel?: boolean;
  /** Overrides the generated control id. */
  id?: string;
}>();

const baseId = useId(undefined, "ds-field");
const controlId = computed(() => id ?? baseId);
const labelId = computed(() => `${controlId.value}-label`);
const helpId = computed(() => `${controlId.value}-help`);
const messageId = computed(() => `${controlId.value}-message`);

const tone = computed<DsFieldStatusTone>(() => (error ? "error" : statusTone));
const message = computed(() => error || status || "");
const invalid = computed(() => tone.value === "error" && message.value !== "");
const describedBy = computed(
  () => [help && helpId.value, message.value && messageId.value].filter(Boolean).join(" ") || undefined,
);

provide(dsFieldKey, {
  id: controlId,
  labelId,
  describedBy,
  invalid,
  required: computed(() => required),
  disabled: computed(() => disabled),
});

const icons = { error: CircleAlert, success: CircleCheck, checking: LoaderCircle } as const;
const icon = computed(() => (tone.value === "neutral" ? undefined : icons[tone.value]));
</script>

<template>
  <div class="ds-field" :data-disabled="disabled || undefined">
    <Label :id="labelId" :for="controlId" :class="['ds-field__label', hideLabel && 'ds-field__label--hidden']">
      {{ label }}<span v-if="required" class="ds-field__required" aria-hidden="true">*</span>
    </Label>
    <slot :id="controlId" :describedby="describedBy" :invalid="invalid" :required="required" :disabled="disabled" />
    <p v-if="help" :id="helpId" class="ds-field__help">{{ help }}</p>
    <p :id="messageId" :class="['ds-field__message', `ds-field__message--${tone}`]" aria-live="polite">
      <template v-if="message">
        <component :is="icon" v-if="icon" class="ds-field__message-icon" :size="16" :stroke-width="2" aria-hidden="true" />
        <span>{{ message }}</span>
      </template>
    </p>
  </div>
</template>

<style>
@layer components {
  .ds-field {
    --_icon: 1rem;
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-field__label {
    margin-bottom: var(--ds-space-2);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text-muted);
  }
  .ds-field[data-disabled] .ds-field__label {
    opacity: 0.4;
  }
  /* Visually hidden, still the control's accessible name. */
  .ds-field__label--hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .ds-field__required {
    margin-left: var(--ds-space-1);
    color: var(--ds-text-muted);
  }
  .ds-field__help,
  .ds-field__message {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
  }
  .ds-field__help {
    margin-top: var(--ds-space-2);
    color: var(--ds-text-muted);
  }
  /* The live region stays mounted while empty (announcements need an existing region);
     spacing only applies once it has something to say. */
  .ds-field__message {
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-1);
  }
  .ds-field__message:not(:empty) {
    margin-top: var(--ds-space-2);
  }
  /* Centred on the first line so wrapped messages keep the icon beside line one. */
  .ds-field__message-icon {
    flex: none;
    width: var(--_icon);
    height: var(--_icon);
    margin-top: calc((1lh - var(--_icon)) / 2);
  }
  .ds-field__message--neutral,
  .ds-field__message--checking {
    color: var(--ds-text-muted);
  }
  .ds-field__message--error {
    color: var(--ds-danger);
  }
  /* Green text fails contrast on light surfaces; the outcome is carried by the icon. */
  .ds-field__message--success {
    color: var(--ds-text);
  }
  .ds-field__message--success .ds-field__message-icon {
    color: var(--ds-success);
  }
  .ds-field__message--checking .ds-field__message-icon {
    animation: ds-field-spin 1s linear infinite;
  }
  @keyframes ds-field-spin {
    to {
      rotate: 1turn;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-field__message--checking .ds-field__message-icon {
      animation: none;
    }
  }
}
</style>
