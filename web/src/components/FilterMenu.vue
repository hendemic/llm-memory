<script setup lang="ts">
import { DS_MEDIA_MD_UP, DsButton, DsDialog, DsPopover, dsCountLabel, useMediaQuery } from "@hendemic/ds";
import { Funnel } from "@lucide/vue";
import { computed, ref } from "vue";
import type { Scope } from "../types";
import FilterFields from "./FilterFields.vue";

/** "Filter" button opening the filter panel: a popover on desktop, a bottom sheet on phones. */
const { available } = defineProps<{ available: string[] }>();
const emit = defineEmits<{ clear: [] }>();
const scope = defineModel<Scope>("scope", { required: true });
const tags = defineModel<string[]>("tags", { required: true });

const open = ref(false);
const applied = computed(() => tags.value.length + (scope.value === "all" ? 0 : 1));
const buttonLabel = computed(() => dsCountLabel("Filter", applied.value, (n) => `${n} applied`));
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
    <FilterFields v-model:scope="scope" v-model:tags="tags" :available="available" />
  </DsPopover>

  <template v-else>
    <DsButton :label="buttonLabel" aria-haspopup="dialog" :aria-expanded="open" @click="open = true">
      <template #icon><Funnel :size="18" :stroke-width="1.75" /></template>
      Filter
    </DsButton>
    <DsDialog v-model:open="open" layout="sheet" title="Filters">
      <FilterFields v-model:scope="scope" v-model:tags="tags" :available="available" />
      <template #footer>
        <DsButton v-if="applied > 0" variant="ghost" @click="emit('clear')">Clear filters</DsButton>
        <DsButton variant="primary" @click="open = false">Done</DsButton>
      </template>
    </DsDialog>
  </template>
</template>

<style>
.filter-menu__popover {
  width: 20rem;
}
</style>
