<script lang="ts">
import type { Component } from "vue";

export interface DsPillSelectItem<V extends string = string> {
  value: V;
  label: string;
  /** Leading icon for the option, also shown in the trigger while it's selected. */
  icon?: Component;
  /** Muted text after the label, e.g. "Personal". Not part of the selected value's name. */
  caption?: string;
}
</script>

<script setup lang="ts" generic="T extends string">
import { Check, ChevronsDownUp, ChevronsUpDown } from "@lucide/vue";
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from "reka-ui";
import { computed, ref, useTemplateRef } from "vue";
import { useUnfoldHeaderClose } from "../composables/useUnfoldHeaderClose";
import "../styles/menu.css";
import "../styles/unfold.css";

/**
 * Compact pill select (e.g. the household switcher). The `icon` slot renders
 * before the value; the chevrons are part of the pattern and not configurable.
 *
 * Options can carry an `icon` (shown in the trigger too while selected, unless the
 * `icon` slot overrides it) and a muted `caption`. The chosen option keeps its check.
 *
 * `variant`: `outline` (default) is a hairline pill; `surface` is an edgeless pill
 * filled with the surface tone, for bars on the background tone (the mobile app bar),
 * where an outline next to other controls reads as a form field.
 *
 * With a single option (e.g. a user with one household) the pill has nothing to pick
 * from: it shows its value without the chevrons and doesn't open, automatically. Pass
 * `static` to force that same closed, read-only presentation for other reasons (a
 * value the viewer can't change). It still reads as plain text, not `disabled`.
 *
 * Opening doesn't drop a separate menu below the pill: the panel is laid exactly
 * over the trigger, repeats the trigger's row as its header, and grows out of the
 * pill's shape into a container. It reads as the pill itself unfolding.
 */
const {
  items,
  disabled = false,
  static: staticProp = false,
  label,
  variant = "outline",
} = defineProps<{
  items: ReadonlyArray<DsPillSelectItem<T>>;
  disabled?: boolean;
  /** Force the closed, non-opening presentation. Applied automatically with one item. */
  static?: boolean;
  /** Accessible name for the trigger. */
  label: string;
  variant?: "outline" | "surface";
}>();

const model = defineModel<T>({ required: true });
const open = ref(false);
const selected = computed(() => items.find((i) => i.value === model.value));
const selectedLabel = computed(() => selected.value?.label ?? "");
const isStatic = computed(() => staticProp || items.length <= 1);

// A negative side offset equal to the trigger's height pins the panel's top edge to
// the trigger's top edge. Measured on open so it tracks font scaling.
const trigger = useTemplateRef<{ $el: HTMLElement }>("trigger");
const overlap = ref(0);

// The panel is portaled to <body>, which escapes any `data-theme` island the trigger
// lives in. Carry the trigger's resolved scheme across; "light dark" (unforced) needs
// nothing because <body> resolves it the same way.
const scheme = ref<"light" | "dark">();

function onOpenChange(next: boolean) {
  const el = trigger.value?.$el;
  if (next && el) {
    overlap.value = -el.offsetHeight;
    const cs = getComputedStyle(el).colorScheme;
    scheme.value = cs === "light" || cs === "dark" ? cs : undefined;
  }
  open.value = next;
}

const { onTriggerPointerUp, onHeaderPointerDown, onHeaderClick } = useUnfoldHeaderClose(() => onOpenChange(false));
</script>

<template>
  <SelectRoot v-model="model" :open="open" :disabled="disabled || isStatic" @update:open="onOpenChange">
    <SelectTrigger
      ref="trigger"
      :class="[
        'ds-pill-select',
        `ds-pill-select--${variant}`,
        'ds-pill-select__row',
        isStatic && 'ds-pill-select--static',
      ]"
      :aria-label="label"
      @pointerup="onTriggerPointerUp"
    >
      <span v-if="$slots.icon" class="ds-pill-select__icon"><slot name="icon" /></span>
      <span v-else-if="selected?.icon" class="ds-pill-select__icon">
        <component :is="selected.icon" :size="22" :stroke-width="1.75" aria-hidden="true" />
      </span>
      <SelectValue class="ds-pill-select__value" />
      <ChevronsUpDown
        v-if="!isStatic"
        class="ds-pill-select__chevrons"
        :size="18"
        :stroke-width="1.75"
        aria-hidden="true"
      />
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
        <!-- Own element for the theme: SelectContent doesn't forward arbitrary attrs. -->
        <div class="ds-unfold__shadow" :data-theme="scheme">
          <div class="ds-unfold__panel">
            <!-- Visual continuation of the trigger; the listbox below carries the semantics. -->
            <div
              class="ds-pill-select__row ds-pill-select__header"
              aria-hidden="true"
              @pointerdown="onHeaderPointerDown"
              @click="onHeaderClick"
            >
              <span v-if="$slots.icon" class="ds-pill-select__icon"><slot name="icon" /></span>
              <span v-else-if="selected?.icon" class="ds-pill-select__icon">
                <component :is="selected.icon" :size="22" :stroke-width="1.75" />
              </span>
              <span class="ds-pill-select__value">{{ selectedLabel }}</span>
              <ChevronsDownUp class="ds-pill-select__chevrons" :size="18" :stroke-width="1.75" />
            </div>
            <SelectViewport class="ds-unfold__list">
              <SelectItem v-for="item in items" :key="item.value" :value="item.value" class="ds-menu__item">
                <span class="ds-pill-select__option">
                  <component
                    :is="item.icon"
                    v-if="item.icon"
                    class="ds-pill-select__option-icon"
                    :size="16"
                    :stroke-width="1.75"
                    aria-hidden="true"
                  />
                  <SelectItemText class="ds-pill-select__option-label">{{ item.label }}</SelectItemText>
                  <span v-if="item.caption" class="ds-pill-select__caption">{{ item.caption }}</span>
                </span>
                <SelectItemIndicator class="ds-menu__indicator">
                  <Check :size="16" />
                </SelectItemIndicator>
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
  /* Shared by the trigger and the panel header so the two line up to the pixel. */
  .ds-pill-select__row {
    display: flex;
    align-items: center;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    height: var(--ds-control-height);
    padding: 0 var(--ds-space-3) 0 var(--ds-space-4);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    font-weight: var(--ds-type-body-weight);
    cursor: pointer;
  }
  .ds-pill-select {
    display: inline-flex;
    border: 1px solid var(--ds-border-strong);
    border-radius: var(--ds-radius-pill);
    background: transparent;
  }
  .ds-pill-select--surface {
    border-color: transparent;
    background: var(--ds-surface);
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  @media (hover: hover) {
    .ds-pill-select--surface:hover:not([data-disabled]) {
      background: var(--ds-surface-hover);
    }
  }
  .ds-pill-select:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-pill-select--outline[data-disabled] {
    border-color: var(--ds-border);
  }
  .ds-pill-select[data-disabled] {
    color: var(--ds-text-disabled);
    cursor: not-allowed;
  }
  .ds-pill-select__icon {
    display: inline-flex;
    color: var(--ds-icons);
  }
  .ds-pill-select[data-disabled] .ds-pill-select__icon,
  .ds-pill-select[data-disabled] .ds-pill-select__chevrons {
    color: var(--ds-text-disabled);
  }
  .ds-pill-select__value {
    padding-right: var(--ds-space-2);
    white-space: nowrap;
  }
  .ds-pill-select__chevrons {
    flex: none;
    color: var(--ds-icons);
  }

  /* Static (a single option, or `static`): closed for a reason other than being
     disabled, so it reads as plain text, not dimmed or "not-allowed". Reka still marks
     it [data-disabled] to stop it opening; these rules undo that styling. */
  .ds-pill-select--static {
    cursor: default;
  }
  .ds-pill-select--static[data-disabled] {
    color: var(--ds-text);
  }
  .ds-pill-select--outline.ds-pill-select--static[data-disabled] {
    border-color: var(--ds-border-strong);
  }
  .ds-pill-select--static[data-disabled] .ds-pill-select__icon {
    color: var(--ds-icons);
  }
  .ds-pill-select--static .ds-pill-select__value {
    padding-right: 0;
  }

  /* ── Options ──────────────────────────────────────────────────────────── */
  .ds-pill-select__option {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-pill-select__option-icon {
    flex: none;
    color: var(--ds-icons);
  }
  .ds-pill-select__option-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ds-pill-select__caption {
    margin-left: auto;
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text-muted);
    white-space: nowrap;
  }

  /* ── Panel (shared unfold mechanics in styles/unfold.css) ──────────────── */
  /* The trigger's height includes its borders; the header sits inside the panel's
     border, so subtract both to keep the row's content at the same y. */
  .ds-pill-select__header {
    height: calc(var(--ds-control-height) - 2px);
  }
}
</style>
