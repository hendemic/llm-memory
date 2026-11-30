<script setup lang="ts">
import { Search, X } from "@lucide/vue";
import { computed, nextTick, useTemplateRef } from "vue";
import DsIconButton from "./DsIconButton.vue";

/**
 * Search input, a pill with a leading magnifier. Focus is coral (action), unlike the
 * other form fields, per an explicit earlier decision.
 *
 * - `clearable` (default on): a × button appears once there's a query. It clears,
 *   emits `clear` and puts focus back in the input. Escape does the same.
 * - `width`: a fixed width from 48rem up (a toolbar search that shouldn't jump as the
 *   page resizes). Below 48rem the field is fluid and fills its row.
 * - `expandable`: collapsed to a magnifier button until clicked, then it grows to
 *   `width` (16rem if unset) and takes focus. It folds back when focus leaves while it's
 *   empty, or on Escape. Bind `v-model:expanded` to drive or read it.
 */
const {
  placeholder = "Search",
  label = "Search",
  clearable = true,
  clearLabel = "Clear search",
  width,
  expandable = false,
} = defineProps<{
  placeholder?: string;
  /** Accessible name; the visual design has no visible label. */
  label?: string;
  clearable?: boolean;
  clearLabel?: string;
  /** Any CSS length. Fixed from 48rem up, fluid below. */
  width?: string;
  expandable?: boolean;
}>();

const emit = defineEmits<{ clear: [] }>();

const model = defineModel<string>({ default: "" });
const expandedModel = defineModel<boolean>("expanded", { default: false });

// A query keeps the field open even if the consumer never sets `expanded`.
const expanded = computed(() => !expandable || expandedModel.value || model.value !== "");
const showClear = computed(() => clearable && model.value !== "" && expanded.value);

const input = useTemplateRef<HTMLInputElement>("input");
const root = useTemplateRef<HTMLElement>("root");
const toggle = useTemplateRef<{ $el: HTMLElement }>("toggle");

async function expand() {
  expandedModel.value = true;
  await nextTick();
  input.value?.focus();
}
function clear() {
  model.value = "";
  emit("clear");
  input.value?.focus();
}
function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (model.value) {
    event.preventDefault();
    clear();
  } else if (expandable && expanded.value) {
    event.preventDefault();
    expandedModel.value = false;
    void nextTick(() => toggle.value?.$el.focus());
  }
}
function onFocusout(event: FocusEvent) {
  const next = event.relatedTarget;
  if (!expandable || model.value || (next instanceof Node && root.value?.contains(next))) return;
  expandedModel.value = false;
}

// The whole pill is the hit area, not just the text box inside it.
function onPointerdown(event: PointerEvent) {
  const target = event.target;
  if (!expanded.value || !(target instanceof Element) || target === input.value || target.closest("button")) return;
  event.preventDefault();
  input.value?.focus();
}

defineExpose({ focus: () => input.value?.focus(), input });
</script>

<template>
  <div
    ref="root"
    :class="[
      'ds-search',
      {
        'ds-search--fixed': width || expandable,
        'ds-search--expandable': expandable,
        'ds-search--clearable': showClear,
      },
    ]"
    :data-collapsed="expanded ? undefined : ''"
    :style="width ? { '--_width': width } : undefined"
    @pointerdown="onPointerdown"
    @focusout="onFocusout"
  >
    <DsIconButton
      v-if="expandable"
      ref="toggle"
      class="ds-search__toggle"
      :label="label"
      :aria-expanded="expanded"
      :tabindex="expanded ? -1 : undefined"
      @click="expand"
    >
      <Search :size="22" :stroke-width="1.75" />
    </DsIconButton>
    <Search v-else class="ds-search__icon" :size="22" :stroke-width="1.75" aria-hidden="true" />
    <input
      ref="input"
      v-model="model"
      class="ds-search__input"
      type="search"
      :placeholder="placeholder"
      :aria-label="label"
      :tabindex="expanded ? undefined : -1"
      :aria-hidden="expanded ? undefined : 'true'"
      @keydown="onKeydown"
    />
    <DsIconButton v-if="showClear" size="xs" class="ds-field-action ds-search__clear" :label="clearLabel" @click="clear">
      <X :size="16" :stroke-width="1.75" />
    </DsIconButton>
  </div>
</template>

<style>
@layer components {
  .ds-search {
    /* Padding absorbs the edge width so thickening the border on focus never shifts content. */
    --_edge: 1px;
    --_height: var(--ds-control-height);
    /* A nested button sits this far in from the outer edge on every side, concentric
       with the field's pill (the same geometry as DsTextField's `.ds-field-action`). */
    --_inset: var(--ds-space-1);
    --_action-size: calc(var(--_height) - 2 * var(--_inset));
    --_width: 16rem;
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    min-width: 0;
    height: var(--_height);
    padding: 0 calc(var(--ds-space-4) - var(--_edge)) 0 calc(var(--ds-space-3) - var(--_edge));
    border: var(--_edge) solid var(--ds-border);
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-text);
    box-sizing: border-box;
    cursor: text;
    transition:
      border-color var(--ds-duration-fast) var(--ds-ease),
      width var(--ds-duration-base) var(--ds-ease);
  }
  .ds-search--clearable {
    padding-right: calc(var(--_inset) - var(--_edge));
  }
  /* Filled but idle: neutral emphasis. Focused: action — you're doing something here. */
  .ds-search:has(.ds-search__input:not(:placeholder-shown)) {
    border-color: var(--ds-text);
  }
  /* The focused edge is the border itself, thickened: a single primitive. Layering an
     outline or shadow ring over/next to the border leaves seams at some zoom levels.
     Only the input counts; a focused nested button shows its own ring. */
  .ds-search:has(> .ds-search__input:focus) {
    --_edge: var(--ds-ring-width);
    border-color: var(--ds-focus-ring);
  }
  .ds-search__icon {
    flex: none;
    color: var(--ds-text-muted);
  }
  .ds-search:has(> .ds-search__input:focus) :is(.ds-search__icon, .ds-search__toggle) {
    color: var(--ds-icons);
  }
  .ds-search__input {
    flex: 1;
    min-width: 0;
    width: 100%;
    border: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    caret-color: var(--ds-action);
    outline: none;
  }
  .ds-search__input::placeholder {
    color: var(--ds-text-muted);
  }
  .ds-search__input::-webkit-search-cancel-button {
    display: none;
  }

  /* ── Nested clear button ────────────────────────────────────────────────── */
  .ds-search .ds-field-action {
    flex: none;
    width: var(--_action-size);
    height: var(--_action-size);
    min-width: 0;
    min-height: 0;
    color: var(--ds-icons);
  }
  /* Inset ring: an outset one would collide with the field's own edge. */
  .ds-search .ds-field-action:focus-visible {
    outline-offset: calc(-1 * var(--ds-ring-width));
  }

  /* ── Width: fixed from 48rem up (DS_BREAKPOINT_MD), fluid below ─────────── */
  .ds-search--fixed {
    flex: none;
    width: var(--_width);
  }
  @media (width < 48rem) {
    .ds-search--fixed:not(.ds-search--expandable) {
      flex: 1 1 auto;
      width: auto;
    }
  }

  /* ── Expandable ─────────────────────────────────────────────────────────── */
  /* The magnifier is the button; while expanded it's the field's leading icon, so it
     loses its own hit area and sits where the decorative icon would. */
  .ds-search__toggle.ds-icon-button {
    flex: none;
    min-width: 0;
    min-height: 0;
    color: var(--ds-text-muted);
  }
  /* Clip the input while the width animates. Not while collapsed, where the clip
     would cut off the toggle's focus ring. */
  .ds-search--expandable:not([data-collapsed]) {
    overflow: hidden;
  }
  .ds-search--expandable:not([data-collapsed]) .ds-search__toggle {
    pointer-events: none;
  }
  /* Collapsed: an edgeless 44px circle, the same as a plain icon button. */
  .ds-search[data-collapsed] {
    width: var(--_height);
    padding: 0;
    border-color: transparent;
    cursor: default;
  }
  .ds-search[data-collapsed] .ds-search__toggle {
    width: 100%;
    height: 100%;
    margin: calc(-1 * var(--_edge));
    color: var(--ds-icons);
  }
  .ds-search[data-collapsed] .ds-search__input {
    visibility: hidden;
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-search {
      transition: none;
    }
  }
}
</style>
