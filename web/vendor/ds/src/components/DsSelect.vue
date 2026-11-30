<script setup lang="ts" generic="T extends string | number">
import { Check, ChevronDown, ChevronUp } from "@lucide/vue";
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectViewport,
} from "reka-ui";
import { computed, ref, useAttrs, useTemplateRef } from "vue";
import { useMediaQuery } from "../composables/useMediaQuery";
import { usePortalScheme } from "../composables/usePortalScheme";
import { useUnfoldHeaderClose } from "../composables/useUnfoldHeaderClose";
import { useFieldControl } from "./field";
import "../styles/menu.css";
import "../styles/unfold.css";

defineOptions({ inheritAttrs: false });

/**
 * Form select with the same height, edge and states as `DsTextField`.
 *
 * Two renderings, one API:
 * - **Touch (`pointer: coarse`)**: a native `<select>`, so phones get the OS picker.
 * - **Mouse**: a custom listbox that *unfolds from the field itself*, the same
 *   treatment as `DsPillSelect` — the panel lies over the field, repeats its row as a
 *   header, and grows from the pill into a container. The open field keeps its
 *   focused edge (thicker, `--ds-border-focus`), so it reads as the field expanding
 *   rather than a box floating beneath it.
 * `native` forces one or the other.
 *
 * `noneLabel` adds a first option that maps to `null` (e.g. "Flex pool"). Without it,
 * a `null` model shows `placeholder` as an unselectable prompt.
 */
const {
  options,
  noneLabel,
  placeholder = "Select…",
  size = "md",
  id,
  invalid = false,
  disabled = false,
  required = false,
  native = "auto",
} = defineProps<{
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean }>;
  noneLabel?: string;
  placeholder?: string;
  size?: "md" | "sm";
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** `boolean | "auto"` order matters: Vue casts a bare `native` attribute to true only if boolean comes first. */
  native?: boolean | "auto";
}>();

const model = defineModel<T | null>({ default: null });

const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const controlAttrs = computed(() =>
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

const coarse = useMediaQuery("(pointer: coarse)");
const useNative = computed(() => (native === "auto" ? coarse.value : native));

// Option values are keyed by index so numeric values stay typed through string-only
// native values and reka item values. "" (native) / NONE (custom) is the null option.
const NONE = "__ds-none__";
const index = computed(() => options.findIndex((o) => o.value === model.value));
const empty = computed(() => index.value < 0 && noneLabel === undefined);
const displayLabel = computed(() =>
  index.value >= 0 ? options[index.value]?.label : (noneLabel ?? placeholder),
);

function fromKey(key: string): T | null {
  return key === "" || key === NONE ? null : (options[Number(key)]?.value ?? null);
}
function onNativeChange(event: Event) {
  model.value = fromKey((event.target as HTMLSelectElement).value);
}
const customKey = computed(() => (index.value >= 0 ? String(index.value) : noneLabel !== undefined ? NONE : undefined));

// ── Custom (unfold) mode ──────────────────────────────────────────────────
const open = ref(false);
const trigger = useTemplateRef<{ $el: HTMLElement }>("trigger");
const triggerEl = computed(() => trigger.value?.$el);
const scheme = usePortalScheme(triggerEl, open);
// A negative side offset equal to the field's height pins the panel's top edge to
// the field's top edge. Measured on open so it tracks font scaling.
const overlap = ref(0);
function onOpenChange(next: boolean) {
  if (next && triggerEl.value) overlap.value = -triggerEl.value.offsetHeight;
  open.value = next;
}
const { onTriggerPointerUp, onHeaderPointerDown, onHeaderClick } = useUnfoldHeaderClose(() => onOpenChange(false));
</script>

<template>
  <!-- Touch: native select covering the whole pill. -->
  <div
    v-if="useNative"
    v-bind="rootAttrs"
    :class="['ds-text-field', `ds-text-field--${size}`, 'ds-select']"
    :data-invalid="control.invalid.value || undefined"
    :data-disabled="control.disabled.value || undefined"
    :data-empty="empty ? '' : undefined"
  >
    <select
      v-bind="controlAttrs"
      :id="control.id.value"
      class="ds-text-field__input ds-select__input"
      :value="index >= 0 ? String(index) : ''"
      :disabled="control.disabled.value"
      :required="control.required.value"
      :aria-invalid="control.invalid.value || undefined"
      :aria-describedby="control.describedBy.value"
      @change="onNativeChange"
    >
      <option v-if="noneLabel !== undefined" value="">{{ noneLabel }}</option>
      <option v-else value="" disabled hidden>{{ placeholder }}</option>
      <option v-for="(option, i) in options" :key="String(option.value)" :value="String(i)" :disabled="option.disabled">
        {{ option.label }}
      </option>
    </select>
    <ChevronDown class="ds-select__chevron" :size="size === 'sm' ? 16 : 20" :stroke-width="1.75" aria-hidden="true" />
  </div>

  <!-- Mouse: the field unfolds into its option list. -->
  <SelectRoot
    v-else
    :model-value="customKey"
    :open="open"
    :disabled="control.disabled.value"
    :required="control.required.value"
    :name="typeof attrs.name === 'string' ? attrs.name : undefined"
    @update:model-value="(key) => (model = fromKey(String(key)))"
    @update:open="onOpenChange"
  >
    <SelectTrigger
      ref="trigger"
      v-bind="{ ...rootAttrs, ...controlAttrs }"
      :id="control.id.value"
      :class="['ds-text-field', `ds-text-field--${size}`, 'ds-select', 'ds-select--custom']"
      :data-invalid="control.invalid.value || undefined"
      :data-disabled="control.disabled.value || undefined"
      :data-empty="empty ? '' : undefined"
      :aria-invalid="control.invalid.value || undefined"
      :aria-describedby="control.describedBy.value"
      @pointerup="onTriggerPointerUp"
    >
      <span class="ds-select__value">{{ displayLabel }}</span>
      <ChevronDown class="ds-select__chevron" :size="size === 'sm' ? 16 : 20" :stroke-width="1.75" aria-hidden="true" />
    </SelectTrigger>
    <SelectPortal>
      <!-- Collision flipping is off: a flipped panel would need its header at the bottom. -->
      <SelectContent
        class="ds-unfold__content"
        position="popper"
        side="bottom"
        align="start"
        :side-offset="overlap"
        :avoid-collisions="false"
      >
        <div class="ds-unfold__shadow" :data-theme="scheme">
          <div :class="['ds-unfold__panel', 'ds-select__panel', `ds-select__panel--${size}`]">
            <!-- Visual continuation of the field; the listbox below carries the semantics. -->
            <div
              :class="['ds-text-field', `ds-text-field--${size}`, 'ds-select__header']"
              :data-empty="empty ? '' : undefined"
              aria-hidden="true"
              @pointerdown="onHeaderPointerDown"
              @click="onHeaderClick"
            >
              <span class="ds-select__value">{{ displayLabel }}</span>
              <ChevronUp class="ds-select__chevron" :size="size === 'sm' ? 16 : 20" :stroke-width="1.75" />
            </div>
            <SelectViewport class="ds-unfold__list">
              <SelectItem v-if="noneLabel !== undefined" :value="NONE" class="ds-menu__item">
                <SelectItemText>{{ noneLabel }}</SelectItemText>
                <SelectItemIndicator class="ds-menu__indicator"><Check :size="16" /></SelectItemIndicator>
              </SelectItem>
              <SelectItem
                v-for="(option, i) in options"
                :key="String(option.value)"
                :value="String(i)"
                :disabled="option.disabled"
                class="ds-menu__item"
              >
                <SelectItemText>{{ option.label }}</SelectItemText>
                <SelectItemIndicator class="ds-menu__indicator"><Check :size="16" /></SelectItemIndicator>
              </SelectItem>
            </SelectViewport>
          </div>
        </div>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>

<style>
@layer components {
  /* The select covers the whole pill so every pixel opens the picker; the chevron
     is painted on top and lets clicks through. */
  .ds-select {
    --_chevron: 1.25rem;
    cursor: pointer;
  }
  .ds-select.ds-text-field--sm {
    --_chevron: 1rem;
  }
  .ds-select__input {
    position: absolute;
    inset: 0;
    height: 100%;
    padding: 0 calc(var(--_icon-pad) - var(--_edge) + var(--_chevron) + var(--ds-space-2)) 0
      calc(var(--_pad) - var(--_edge));
    border-radius: var(--ds-radius-pill);
    appearance: none;
    cursor: inherit;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ds-select[data-empty] .ds-select__input {
    color: var(--ds-text-muted);
  }
  /* The native menu paints options itself on some platforms; keep it on theme. */
  .ds-select__input option {
    background: var(--ds-background);
    color: var(--ds-text);
  }
  .ds-select__chevron {
    flex: none;
    width: var(--_chevron);
    height: var(--_chevron);
    margin-right: calc(var(--_icon-pad) - var(--_pad));
    margin-left: auto;
    color: var(--ds-icons);
    pointer-events: none;
  }

  /* ── Custom (unfold) mode ─────────────────────────────────────────────── */
  .ds-select--custom {
    width: 100%;
    text-align: left;
    font: inherit;
  }
  /* Focused or open, the field takes the form-field focus edge (never coral). */
  .ds-select--custom:focus,
  .ds-select--custom[data-state="open"] {
    --_edge: var(--ds-ring-width);
    border-color: var(--ds-border-focus);
    outline: none;
  }
  .ds-select--custom[data-invalid],
  .ds-select--custom[data-invalid]:focus {
    border-color: var(--ds-danger);
  }
  .ds-select--custom[data-disabled] {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .ds-select__value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ds-type-body-size);
    color: var(--ds-text);
  }
  [data-empty] > .ds-select__value {
    color: var(--ds-text-muted);
  }

  /* The panel is the open field: it carries the field's focus edge, and its header
     repeats the field's row at the same x/y (the padding absorbs the thicker edge). */
  .ds-select__panel {
    --_unfold-edge: var(--ds-ring-width);
    --_unfold-border: var(--ds-border-focus);
    width: var(--reka-select-trigger-width);
    font-family: var(--ds-font-sans);
  }
  .ds-select__header {
    --_edge: var(--ds-ring-width);
    height: calc(var(--_height) - 2 * var(--_edge));
    border: 0;
    border-radius: 0;
    cursor: pointer;
  }
  .ds-select__panel .ds-menu__item {
    font-size: var(--ds-type-body-size);
  }
}
</style>
