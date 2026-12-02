<script setup lang="ts">
import { DsButton, DsMenu, DsMenuItem, DsMenuLabel, DsMenuSeparator } from "@hendemic/ds";
import { ArrowDownUp, Check } from "@lucide/vue";
import { computed } from "vue";
import { DIR_LABELS, FIELD_LABELS, isDefaultSort, sortLabel, type DateField, type Sort } from "../filters";

/** "Sort" button with a menu of date fields, each newest or oldest first. Shows the choice when it isn't the default. */
const { disabled = false } = defineProps<{
  /** While searching, results come back closest first. */
  disabled?: boolean;
}>();
const sort = defineModel<Sort>({ required: true });

const FIELDS: DateField[] = ["created", "updated", "reviewed"];
const DIRS = ["desc", "asc"] as const;

const buttonText = computed(() => (isDefaultSort(sort.value) ? "Sort" : `Sort: ${sortLabel(sort.value)}`));
const buttonLabel = computed(() =>
  disabled ? "Sort, not used while searching: results are closest first" : `Sort: ${sortLabel(sort.value)}`,
);
const isCurrent = (field: DateField, dir: Sort["dir"]) => sort.value.field === field && sort.value.dir === dir;
</script>

<template>
  <DsMenu align="start">
    <template #trigger>
      <DsButton class="sort-menu__button" :label="buttonLabel" :disabled="disabled">
        <template #icon><ArrowDownUp :size="18" :stroke-width="1.75" /></template>
        {{ buttonText }}
      </DsButton>
    </template>
    <template v-for="(field, i) in FIELDS" :key="field">
      <DsMenuSeparator v-if="i > 0" />
      <DsMenuLabel>{{ FIELD_LABELS[field] }}</DsMenuLabel>
      <DsMenuItem
        v-for="dir in DIRS"
        :key="dir"
        :aria-label="`${FIELD_LABELS[field]}, ${DIR_LABELS[dir]}${isCurrent(field, dir) ? ', current' : ''}`"
        @select="sort = { field, dir }"
      >
        <template #icon>
          <Check :class="!isCurrent(field, dir) && 'sort-menu__check--off'" :size="16" :stroke-width="2" />
        </template>
        {{ DIR_LABELS[dir][0]!.toUpperCase() + DIR_LABELS[dir].slice(1) }}
      </DsMenuItem>
    </template>
  </DsMenu>
</template>

<style>
/* A long choice ("Sort: Last reviewed, oldest first") shortens on a phone rather than pushing the page sideways. */
.sort-menu__button {
  max-width: 100%;
}

/* Every row keeps the check's space, so the labels line up. */
.sort-menu__check--off {
  visibility: hidden;
}

.sort-menu__button .ds-button__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
