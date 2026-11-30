<script setup lang="ts">
import { computed } from "vue";
import { type DsFilterGroup, type DsFilterValues, dsFilterCount } from "../filters";
import DsButton from "./DsButton.vue";
import DsCheckbox from "./DsCheckbox.vue";
import DsToggleChipGroup from "./DsToggleChipGroup.vue";

/**
 * The body of a filter control: one section per group (a heading plus a chip set or
 * checkboxes), then anything in the default slot. `DsFilterButton` renders it in a
 * popover or a bottom sheet; use it directly to lay filters out somewhere else.
 *
 * Chips and checkboxes on are plain selection (the neutral inverse fill), never
 * wayfinding: a filter is a chosen option, not a location.
 *
 * `footer` adds the "Clear all" row, shown only while something is applied. It emits
 * `clear` after resetting `v-model` to `{}`; listen to it to reset slot content too.
 */
const {
  groups = [],
  footer = false,
  clearLabel = "Clear all",
  count,
} = defineProps<{
  groups?: ReadonlyArray<DsFilterGroup>;
  /** Render the "Clear all" footer (popover presentation). */
  footer?: boolean;
  clearLabel?: string;
  /** Applied-filter count, when slot content adds filters the groups don't know about. */
  count?: number;
}>();

const emit = defineEmits<{ clear: [] }>();
defineSlots<{ default?: () => unknown }>();

const model = defineModel<DsFilterValues>({ default: () => ({}) });
const applied = computed(() => count ?? dsFilterCount(model.value));

function chipsFor(id: string): string[] {
  const v = model.value[id];
  return Array.isArray(v) ? [...v] : [];
}
function setChips(id: string, next: string[]) {
  model.value = { ...model.value, [id]: next };
}
function setToggle(id: string, next: boolean | "indeterminate") {
  model.value = { ...model.value, [id]: next === true };
}
function clear() {
  model.value = {};
  emit("clear");
}

defineExpose({ clear, applied });
</script>

<template>
  <div class="ds-filter-panel">
    <section
      v-for="(group, gi) in groups"
      :key="group.kind === 'chips' ? group.id : gi"
      class="ds-filter-panel__section"
    >
      <h3 v-if="group.title" class="ds-filter-panel__title">{{ group.title }}</h3>
      <DsToggleChipGroup
        v-if="group.kind === 'chips'"
        type="multiple"
        size="sm"
        :label="group.title"
        :items="group.options"
        :model-value="chipsFor(group.id)"
        @update:model-value="(v: string[]) => setChips(group.id, v)"
      />
      <div v-else class="ds-filter-panel__toggles">
        <DsCheckbox
          v-for="option in group.options"
          :key="option.id"
          :model-value="model[option.id] === true"
          :disabled="option.disabled"
          @update:model-value="(v) => setToggle(option.id, v)"
        >
          {{ option.label }}
        </DsCheckbox>
      </div>
    </section>
    <slot />
    <footer v-if="footer && applied > 0" class="ds-filter-panel__footer">
      <DsButton variant="ghost" size="sm" @click="clear">{{ clearLabel }}</DsButton>
    </footer>
  </div>
</template>

<style>
@layer components {
  .ds-filter-panel {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-4);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-filter-panel__section {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
  }
  .ds-filter-panel__title {
    margin: 0;
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  /* Checkbox rows keep their 44px targets but sit as one list, not spaced items. */
  .ds-filter-panel__toggles {
    display: flex;
    flex-direction: column;
  }
  .ds-filter-panel__footer {
    display: flex;
    justify-content: flex-end;
    padding-top: var(--ds-space-2);
    border-top: 1px solid var(--ds-border);
  }
  /* The ghost button's own padding would indent its label from the panel edge. */
  .ds-filter-panel__footer > .ds-button {
    margin-right: calc(-1 * var(--ds-space-2));
  }
}
</style>
