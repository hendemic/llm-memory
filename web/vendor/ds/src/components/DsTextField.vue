<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "./field";

defineOptions({ inheritAttrs: false });

/**
 * Single-line text input. `class`/`style` land on the field's outer edge; every other
 * attribute and listener (autocomplete, inputmode, autocapitalize, spellcheck,
 * maxlength, @keydown, …) goes to the native `<input>`.
 *
 * `leading` holds a decorative icon. `trailing` holds an icon or a nested button; give
 * a nested button the `ds-field-action` class (see `DsPasswordField`) and the field
 * sizes it concentric with its own pill.
 *
 * Inside `DsFormField` the id, description and invalid/required/disabled state come
 * from the field; props given here win.
 */
const {
  type = "text",
  size = "md",
  placeholder,
  id,
  invalid = false,
  disabled = false,
  readonly = false,
  required = false,
} = defineProps<{
  /** `tel`, `search` and `number` get the right mobile keyboard; browser-native
   * spinners and the search field's cancel button are reset off (bring your own via
   * `trailing`, or use `DsQuantityField` for an amount with steppers). */
  type?: "text" | "email" | "password" | "url" | "tel" | "search" | "number";
  /** `sm` is the dense form for inline editing in lists and tiles. */
  size?: "md" | "sm";
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
}>();

const model = defineModel<string>({ default: "" });

const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const inputAttrs = computed(() =>
  Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== "class" && key !== "style" && key !== "aria-describedby"),
  ),
);

const control = useFieldControl(() => ({
  id,
  invalid,
  disabled,
  required,
  describedBy: typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : undefined,
}));

const input = useTemplateRef<HTMLInputElement>("input");

// The whole pill is the hit area, not just the text box inside it. Nested buttons
// keep their own clicks.
function onPointerDown(event: PointerEvent) {
  const target = event.target;
  if (!(target instanceof Element) || target === input.value || target.closest("button, a")) return;
  event.preventDefault();
  input.value?.focus();
}

defineExpose({
  focus: () => input.value?.focus(),
  select: () => input.value?.select(),
  input,
});
</script>

<template>
  <div
    v-bind="rootAttrs"
    :class="['ds-text-field', `ds-text-field--${size}`]"
    :data-invalid="control.invalid.value || undefined"
    :data-disabled="control.disabled.value || undefined"
    :data-readonly="readonly || undefined"
    @pointerdown="onPointerDown"
  >
    <span v-if="$slots.leading" class="ds-text-field__leading"><slot name="leading" /></span>
    <input
      :id="control.id.value"
      ref="input"
      v-model="model"
      v-bind="inputAttrs"
      class="ds-text-field__input"
      :type="type"
      :placeholder="placeholder"
      :disabled="control.disabled.value"
      :readonly="readonly"
      :required="control.required.value"
      :aria-invalid="control.invalid.value || undefined"
      :aria-describedby="control.describedBy.value"
    />
    <span v-if="$slots.trailing" class="ds-text-field__trailing"><slot name="trailing" /></span>
  </div>
</template>

<style>
@layer components {
  /* Also the chrome for DsSelect and DsQuantityField, so every single-line control
     shares one height, edge and state treatment. */
  .ds-text-field {
    /* The padding absorbs the edge width, so thickening the border never shifts content. */
    --_edge: 1px;
    --_height: var(--ds-control-height);
    --_pad: var(--ds-space-4);
    --_icon-pad: var(--ds-space-3);
    /* A nested button sits this far in from the outer edge on every side, which keeps
       its pill concentric with the field's. */
    --_inset: var(--ds-space-1);
    --_action-size: calc(var(--_height) - 2 * var(--_inset));
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    min-width: 0;
    height: var(--_height);
    padding: 0 calc(var(--_pad) - var(--_edge));
    border: var(--_edge) solid var(--ds-border-strong);
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    cursor: text;
    transition: border-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-text-field--sm {
    --_height: var(--ds-control-height-sm);
    --_pad: var(--ds-space-3);
    --_icon-pad: var(--ds-space-2);
  }
  .ds-text-field:has(> .ds-text-field__leading) {
    padding-left: calc(var(--_icon-pad) - var(--_edge));
  }
  .ds-text-field:has(> .ds-text-field__trailing) {
    padding-right: calc(var(--_icon-pad) - var(--_edge));
  }
  .ds-text-field:has(> .ds-text-field__leading > .ds-field-action:first-child) {
    padding-left: calc(var(--_inset) - var(--_edge));
  }
  .ds-text-field:has(> .ds-text-field__trailing > .ds-field-action:last-child) {
    padding-right: calc(var(--_inset) - var(--_edge));
  }

  /* Focus thickens the border itself (one primitive, no seams). Only the input counts:
     a focused nested button shows its own ring instead. */
  .ds-text-field:has(> .ds-text-field__input:focus) {
    --_edge: var(--ds-ring-width);
    border-color: var(--ds-border-focus);
  }
  .ds-text-field[data-invalid] {
    border-color: var(--ds-danger);
  }
  /* While fixing an error the edge stays danger; focus shows as the thicker edge. */
  .ds-text-field[data-invalid]:has(> .ds-text-field__input:focus) {
    border-color: var(--ds-danger);
  }
  /* Readonly reads as a filled, edgeless shape; it still takes focus for copying. */
  .ds-text-field[data-readonly] {
    border-color: transparent;
    background: var(--ds-surface);
    cursor: default;
  }
  .ds-text-field[data-disabled] {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .ds-text-field__leading,
  .ds-text-field__trailing {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-1);
    color: var(--ds-text-muted);
  }
  .ds-text-field:has(> .ds-text-field__input:focus) .ds-text-field__leading {
    color: var(--ds-icons);
  }

  .ds-text-field__input {
    flex: 1;
    align-self: stretch;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: var(--ds-type-body-size);
    caret-color: var(--ds-border-focus);
    outline: none;
    text-overflow: ellipsis;
  }
  .ds-text-field__input::placeholder {
    color: var(--ds-text-muted);
    opacity: 1;
  }
  .ds-text-field__input:disabled {
    cursor: not-allowed;
  }
  .ds-text-field__input[readonly] {
    caret-color: transparent;
  }
  /* Reset browser chrome that doesn't match the field's own styling; a field that
     needs a clear or step affordance uses `trailing` (or DsQuantityField). */
  .ds-text-field__input[type="number"] {
    -moz-appearance: textfield;
  }
  .ds-text-field__input[type="number"]::-webkit-outer-spin-button,
  .ds-text-field__input[type="number"]::-webkit-inner-spin-button {
    margin: 0;
    -webkit-appearance: none;
  }
  .ds-text-field__input[type="search"]::-webkit-search-cancel-button {
    -webkit-appearance: none;
  }
  /* Keep the browser's autofill tint off the pill; the field stays transparent. */
  .ds-text-field__input:autofill {
    -webkit-text-fill-color: var(--ds-text);
    transition: background-color 0s 600000s;
  }

  /* ── Nested button (password reveal, quantity steppers) ─────────────────── */
  .ds-text-field .ds-field-action {
    flex: none;
    width: var(--_action-size);
    height: var(--_action-size);
    min-width: 0;
    min-height: 0;
    border-radius: var(--ds-radius-pill);
    color: var(--ds-icons);
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  @media (hover: hover) {
    .ds-text-field .ds-field-action:hover:not(:disabled) {
      background: var(--ds-surface-hover);
    }
  }
  /* The disabled field already fades as a whole; don't fade its buttons twice. */
  .ds-text-field[data-disabled] .ds-field-action:disabled {
    opacity: 1;
  }
  /* Inset ring: an outset one would collide with the field's own edge. */
  .ds-text-field .ds-field-action:focus-visible {
    outline-offset: calc(-1 * var(--ds-ring-width));
  }
}
</style>
