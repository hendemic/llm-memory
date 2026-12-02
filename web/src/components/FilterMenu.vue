<script setup lang="ts">
import { DS_MEDIA_MD_UP, DsButton, DsDialog, DsPopover, DsText, dsCountLabel, useMediaQuery } from "@hendemic/ds";
import { Funnel } from "@lucide/vue";
import { computed, ref } from "vue";
import type { Rule } from "../filters";
import FilterBuilder from "./FilterBuilder.vue";

/** "Filter" button opening the filter builder: a popover on desktop, a bottom sheet on phones. */
const { applied, tagSuggestions } = defineProps<{
  /** Complete rules: the ones actually filtering. */
  applied: number;
  tagSuggestions: string[];
}>();
const emit = defineEmits<{ clear: [] }>();
const rules = defineModel<Rule[]>({ required: true });

const open = ref(false);
const buttonLabel = computed(() => dsCountLabel("Filter", applied, (n) => `${n} applied`));
const mdUp = useMediaQuery(DS_MEDIA_MD_UP);
</script>

<template>
  <DsPopover v-if="mdUp" v-model:open="open" label="Filters" class="filter-menu__popover">
    <template #trigger>
      <DsButton :label="buttonLabel">
        <template #icon><Funnel :size="18" :stroke-width="1.75" /></template>
        Filter
      </DsButton>
    </template>
    <div class="filter-menu__body">
      <DsText variant="subheading" as="h2">Filters</DsText>
      <FilterBuilder v-model="rules" :tag-suggestions="tagSuggestions" />
    </div>
  </DsPopover>

  <template v-else>
    <DsButton :label="buttonLabel" aria-haspopup="dialog" :aria-expanded="open" @click="open = true">
      <template #icon><Funnel :size="18" :stroke-width="1.75" /></template>
      Filter
    </DsButton>
    <DsDialog v-model:open="open" layout="sheet" title="Filters">
      <FilterBuilder v-model="rules" :tag-suggestions="tagSuggestions" />
      <template #footer>
        <DsButton v-if="rules.length > 0" variant="ghost" @click="emit('clear')">Clear filters</DsButton>
        <DsButton variant="primary" @click="open = false">Done</DsButton>
      </template>
    </DsDialog>
  </template>
</template>

<style>
/* Wider than a popover's default: a rule is a row of three controls. */
.filter-menu__popover {
  width: min(46rem, calc(100vw - 2 * var(--ds-space-4)));
  max-width: none;
}

.filter-menu__body {
  display: grid;
  gap: var(--ds-space-3);
}
</style>
