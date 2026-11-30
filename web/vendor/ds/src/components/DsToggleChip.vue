<script setup lang="ts">
import { Toggle } from "reka-ui";

/**
 * A single on/off pill (`aria-pressed`), e.g. "Shared" on an item's visibility.
 * On is plain selection: the neutral inverse fill, like a selected toggle chip.
 *
 * Keep `label` the same in both states: with `aria-pressed` the label names the
 * setting and the pressed state says whether it's on. A control whose label flips
 * between two values ("Shared" ↔ "Personal") is a two-option `DsToggleChipGroup`
 * instead. The `icon` slot receives `pressed`, so the icon may change with state.
 */
const { label, size = "md", disabled = false } = defineProps<{
  label: string;
  size?: "md" | "sm";
  disabled?: boolean;
}>();

const pressed = defineModel<boolean>({ default: false });
defineSlots<{ icon?: (props: { pressed: boolean }) => unknown }>();
</script>

<template>
  <Toggle v-model="pressed" :disabled="disabled" :class="['ds-chip', 'ds-chip--toggle', `ds-chip--${size}`]">
    <span v-if="$slots.icon" class="ds-chip__icon"><slot name="icon" :pressed="pressed" /></span>
    <span class="ds-chip__label">{{ label }}</span>
  </Toggle>
</template>

<style src="./chip.css"></style>
