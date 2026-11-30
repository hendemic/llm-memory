<script setup lang="ts" generic="T extends string">
import type { Component } from "vue";
import { Primitive } from "reka-ui";
import { dsCountLabel } from "../count";
import DsCountBadge from "./DsCountBadge.vue";

export interface DsNavRailItem<V extends string = string> {
  value: V;
  label: string;
  icon: Component;
  /** Forwarded to the link component, e.g. a route location for RouterLink/NuxtLink. */
  to?: unknown;
  /** Count needing attention (e.g. pending invites). Shown in action color. */
  badge?: number;
  /**
   * Called when the user shows intent to visit: a mouse or pen hovers the item, or it
   * takes keyboard focus. Use it to prefetch the destination's data. Called once per
   * hover or focus, never for touch: a tap navigates straight away, including the focus
   * the tap itself gives the item.
   */
  onIntent?: () => void;
}

/**
 * Desktop navigation rail, set into the `DsAppShell` chrome (not floating).
 * Same item language as the mobile dock — icon over label, pill selection in
 * wayfinding — at desktop density. `items` stack from the top; `endItems` pin
 * to the bottom (settings, secondary destinations).
 *
 * Give an item `onIntent` to prefetch where it leads before the click lands.
 */
const { items, endItems = [], link } = defineProps<{
  items: ReadonlyArray<DsNavRailItem<T>>;
  endItems?: ReadonlyArray<DsNavRailItem<T>>;
  link?: Component;
  label?: string;
}>();

const model = defineModel<T>();

const ariaLabel = (item: DsNavRailItem<T>) => (item.badge ? dsCountLabel(item.label, item.badge) : undefined);

function onPointerenter(event: PointerEvent, item: DsNavRailItem<T>) {
  if (event.pointerType !== "touch") item.onIntent?.();
}

// A tap focuses the item it lands on; that focus isn't intent. Remember which item a
// touch went down on and skip its next focus. Cleared on that focus, when that item
// blurs (it was already focused, so no focus came) and on pointercancel (the touch
// became a scroll). Another item blurring as focus moves to the tapped one must not
// clear it: blur fires before the new focus.
let touched: T | null = null;
function onPointerdown(event: PointerEvent, item: DsNavRailItem<T>) {
  touched = event.pointerType === "touch" ? item.value : null;
}
function onFocus(item: DsNavRailItem<T>) {
  const fromTouch = touched === item.value;
  touched = null;
  if (!fromTouch) item.onIntent?.();
}
function onBlur(item: DsNavRailItem<T>) {
  if (touched === item.value) touched = null;
}
function forgetTouch() {
  touched = null;
}
</script>

<template>
  <nav class="ds-nav-rail" :aria-label="label ?? 'Primary'">
    <div v-for="(group, gi) in [items, endItems]" :key="gi" :class="['ds-nav-rail__group', gi === 1 && 'ds-nav-rail__group--end']">
      <Primitive
        v-for="item in group"
        :key="item.value"
        :as="link ?? 'button'"
        :to="link ? item.to : undefined"
        :type="link ? undefined : 'button'"
        class="ds-nav-rail__item"
        :data-active="model === item.value ? '' : undefined"
        :aria-current="model === item.value ? 'page' : undefined"
        :aria-label="ariaLabel(item)"
        @click="model = item.value"
        @pointerenter="onPointerenter($event, item)"
        @pointerdown="onPointerdown($event, item)"
        @pointercancel="forgetTouch"
        @focus="onFocus(item)"
        @blur="onBlur(item)"
      >
        <DsCountBadge :count="item.badge" class="ds-nav-rail__icon">
          <component :is="item.icon" :size="22" :stroke-width="1.75" aria-hidden="true" />
        </DsCountBadge>
        <span class="ds-nav-rail__label">{{ item.label }}</span>
      </Primitive>
    </div>
  </nav>
</template>

<style>
@layer components {
  .ds-nav-rail {
    /* Square items: wide enough for the longest label ("Ingredients") at secondary size. */
    --_item-size: 4.75rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--ds-space-4);
    padding: var(--ds-space-2) 0;
  }
  .ds-nav-rail__group {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
  }
  .ds-nav-rail__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--ds-space-1);
    width: var(--_item-size);
    height: var(--_item-size);
    padding: 0;
    border: 0;
    /* Desktop chrome uses the container radius, not a pill: the rail isn't a floating
       pill like the mobile dock, so its items don't need to echo a pill's round ends. */
    border-radius: var(--ds-radius-container);
    background: transparent;
    color: var(--ds-icons);
    font-family: var(--ds-font-sans);
    text-decoration: none;
    cursor: pointer;
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-nav-rail__item:hover:not([data-active]) {
    background: var(--ds-surface-hover);
  }
  .ds-nav-rail__item[data-active] {
    background: var(--ds-wayfinding);
    color: var(--ds-text-on-wayfinding);
  }
  .ds-nav-rail__item:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  /* Badge centre on the icon's right edge, a little below its top. */
  .ds-nav-rail .ds-nav-rail__icon {
    --_inset-y: var(--ds-space-1);
  }
  .ds-nav-rail__label {
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text);
  }
  .ds-nav-rail__item[data-active] .ds-nav-rail__label {
    color: inherit;
  }
}
</style>
