<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFieldControl } from "./field";

defineOptions({ inheritAttrs: false });

/**
 * Multi-line text that grows with its content (`field-sizing: content`) from `rows`
 * up to `maxRows`, then scrolls. Browsers without `field-sizing` fall back to a fixed
 * `rows` height the user can resize. Same states as `DsTextField`; all attributes go
 * to the native `<textarea>`.
 */
const {
  rows = 3,
  maxRows,
  placeholder,
  id,
  invalid = false,
  disabled = false,
  readonly = false,
  required = false,
} = defineProps<{
  /** Minimum visible lines. */
  rows?: number;
  /** Lines before it stops growing and scrolls. Unbounded when omitted. */
  maxRows?: number;
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
}>();

const model = defineModel<string>({ default: "" });
const attrs = useAttrs();
const control = useFieldControl(() => ({
  id,
  invalid,
  disabled,
  required,
  describedBy: typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : undefined,
}));

const sizing = computed(() => ({ "--_rows": rows, "--_max-rows": maxRows }));
</script>

<template>
  <textarea
    v-bind="$attrs"
    :id="control.id.value"
    v-model="model"
    class="ds-text-area"
    :style="sizing"
    :rows="rows"
    :placeholder="placeholder"
    :disabled="control.disabled.value"
    :readonly="readonly"
    :required="control.required.value"
    :aria-invalid="control.invalid.value || undefined"
    :aria-describedby="control.describedBy.value"
    :data-invalid="control.invalid.value || undefined"
    :data-max-rows="maxRows ? '' : undefined"
  />
</template>

<style>
@layer components {
  /* A multi-line box is a container, not a control pill: a pill's semicircular ends
     would clip the text once it grows past one line. */
  .ds-text-area {
    --_edge: 1px;
    --_pad-y: var(--ds-space-3);
    --_pad-x: var(--ds-space-4);
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: calc(var(--_rows) * 1lh + 2 * var(--_pad-y));
    margin: 0;
    padding: calc(var(--_pad-y) - var(--_edge)) calc(var(--_pad-x) - var(--_edge));
    border: var(--_edge) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-container);
    background: transparent;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    caret-color: var(--ds-border-focus);
    field-sizing: content;
    resize: none;
    outline: none;
    transition: border-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-text-area[data-max-rows] {
    max-height: calc(var(--_max-rows) * 1lh + 2 * var(--_pad-y));
    overflow-y: auto;
  }
  @supports not (field-sizing: content) {
    .ds-text-area {
      resize: vertical;
    }
  }
  .ds-text-area::placeholder {
    color: var(--ds-text-muted);
    opacity: 1;
  }
  .ds-text-area:focus {
    --_edge: var(--ds-ring-width);
    border-color: var(--ds-border-focus);
  }
  .ds-text-area[data-invalid],
  .ds-text-area[data-invalid]:focus {
    border-color: var(--ds-danger);
  }
  .ds-text-area[readonly] {
    border-color: transparent;
    background: var(--ds-surface);
    caret-color: transparent;
  }
  .ds-text-area[readonly]:focus {
    border-color: var(--ds-border-focus);
  }
  .ds-text-area:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}
</style>
