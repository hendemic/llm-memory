<script lang="ts">
import type { Component } from "vue";

export interface DsToggleChipItem<V extends string = string> {
  value: V;
  label: string;
  icon?: Component;
  disabled?: boolean;
}
</script>

<script setup lang="ts" generic="T extends string, M extends 'single' | 'multiple'">
import { computed } from "vue";
import { ToggleGroupItem, ToggleGroupRoot } from "reka-ui";

/**
 * A wrapping set of toggle chips (filters, a multi-value field). Built on reka
 * ToggleGroup: roving focus, arrow keys and `aria-pressed` on each chip.
 *
 * `type="single"` binds `T | undefined`; `type="multiple"` binds `T[]`.
 * `minSelected` stops the last chosen chips from being turned off (e.g. 1 for a
 * field that can't be empty); the click is ignored.
 *
 * Selected chips are plain selection, the neutral inverse fill — never wayfinding
 * (that's for tabs and "where you are") and never action.
 */
const {
  items,
  type,
  label,
  minSelected = 0,
  size = "md",
  disabled = false,
} = defineProps<{
  items: ReadonlyArray<DsToggleChipItem<T>>;
  type: M;
  /** Names the group for screen readers. */
  label: string;
  minSelected?: number;
  size?: "md" | "sm";
  disabled?: boolean;
}>();

type Model = M extends "single" ? T | undefined : T[];
const model = defineModel<Model>({ required: true });

// reka always runs in multiple mode here: its single mode goes uncontrolled while the
// value is undefined, which would defeat `minSelected`. Single is enforced below.
const selected = computed<T[]>(() => {
  const v: T | T[] | undefined = model.value;
  return Array.isArray(v) ? v : v === undefined ? [] : [v];
});

function onUpdate(value: unknown) {
  const next = (Array.isArray(value) ? value : []) as T[];
  const chosen = type === "single" ? next.filter((v) => !selected.value.includes(v)).slice(0, 1) : next;
  if (chosen.length < minSelected) return;
  model.value = (type === "single" ? chosen[0] : chosen) as Model;
}
</script>

<template>
  <ToggleGroupRoot
    type="multiple"
    :model-value="selected"
    :disabled="disabled"
    :aria-label="label"
    role="group"
    :class="['ds-toggle-chip-group', `ds-toggle-chip-group--${size}`]"
    @update:model-value="onUpdate"
  >
    <ToggleGroupItem
      v-for="item in items"
      :key="item.value"
      :value="item.value"
      :disabled="item.disabled"
      :class="['ds-chip', 'ds-chip--toggle', `ds-chip--${size}`]"
    >
      <span v-if="item.icon" class="ds-chip__icon">
        <component :is="item.icon" :size="size === 'sm' ? 14 : 16" :stroke-width="1.75" aria-hidden="true" />
      </span>
      <span class="ds-chip__label">{{ item.label }}</span>
    </ToggleGroupItem>
  </ToggleGroupRoot>
</template>

<style src="./chip.css"></style>
<style>
@layer components {
  .ds-toggle-chip-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ds-space-2);
    /* Focus shows on the chips; the roving-focus container must not add an edge. */
    outline: none;
  }
  .ds-toggle-chip-group--sm {
    gap: var(--ds-space-1);
  }
}
</style>
