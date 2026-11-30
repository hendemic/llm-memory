<script setup lang="ts" generic="T extends string">
import type { Component } from "vue";
import { Primitive } from "reka-ui";

export interface DsDockItem<V extends string = string> {
  value: V;
  label: string;
  icon: Component;
  /** Forwarded to the link component, e.g. a route location for RouterLink/NuxtLink. */
  to?: unknown;
}

/**
 * Floating pill navigation dock — the mobile bottom bar. Desktop uses
 * `DsNavRail` inside `DsAppShell` instead: floating chrome is a touch pattern.
 *
 * Items render as buttons by default; pass `:link="RouterLink"` (or NuxtLink)
 * and give items a `to` for real navigation. The active item is marked with
 * aria-current so it reads correctly as navigation.
 */
const { items, link } = defineProps<{
  items: ReadonlyArray<DsDockItem<T>>;
  link?: Component;
  label?: string;
}>();

const model = defineModel<T>();
</script>

<template>
  <nav class="ds-dock" :aria-label="label ?? 'Primary'">
    <Primitive
      v-for="item in items"
      :key="item.value"
      :as="link ?? 'button'"
      :to="link ? item.to : undefined"
      :type="link ? undefined : 'button'"
      class="ds-dock__item"
      :data-active="model === item.value ? '' : undefined"
      :aria-current="model === item.value ? 'page' : undefined"
      @click="model = item.value"
    >
      <component :is="item.icon" :size="26" :stroke-width="1.75" aria-hidden="true" />
      <span class="ds-dock__label">{{ item.label }}</span>
    </Primitive>
  </nav>
</template>

<style>
@layer components {
  .ds-dock {
    position: relative;
    z-index: var(--ds-z-dock);
    /* Modal dialogs set pointer-events: none on <body>; the dock opts back in so it
       stays usable above an open sheet (see elevation-and-motion.md). */
    pointer-events: auto;
    display: flex;
    justify-content: space-between;
    gap: var(--ds-space-1);
    padding: var(--ds-space-2);
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-surface);
    box-shadow: var(--ds-shadow-raised);
  }
  .ds-dock__item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--ds-space-1);
    min-height: 4rem;
    padding: var(--ds-space-2) var(--ds-space-1);
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-icons);
    font-family: var(--ds-font-sans);
    text-decoration: none;
    cursor: pointer;
    transition:
      background-color var(--ds-duration-base) var(--ds-ease),
      color var(--ds-duration-base) var(--ds-ease);
  }
  .ds-dock__item[data-active] {
    background: var(--ds-wayfinding);
    color: var(--ds-text-on-wayfinding);
  }
  .ds-dock__item:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-dock__label {
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text);
  }
  .ds-dock__item[data-active] .ds-dock__label {
    color: inherit;
  }
}
</style>
