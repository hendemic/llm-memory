<script setup lang="ts">
import { DsText, DsTextField, DsToggleChipGroup, type DsToggleChipItem } from "@hendemic/ds";
import { computed, ref } from "vue";
import type { Scope } from "../types";

/** The body of the filter panel: core status, then tags with a box to narrow them. */
const { available } = defineProps<{ available: string[] }>();
const scope = defineModel<Scope>("scope", { required: true });
const tags = defineModel<string[]>("tags", { required: true });

const coreItems: DsToggleChipItem<"core" | "topical">[] = [
  { value: "core", label: "Core only" },
  { value: "topical", label: "Not core" },
];
const coreChoice = computed({
  get: () => (scope.value === "all" ? undefined : scope.value),
  set: (value: "core" | "topical" | undefined) => (scope.value = value ?? "all"),
});

const find = ref("");
// Chosen tags stay listed (first) even when they don't match, so they can be turned off here too.
const tagItems = computed<DsToggleChipItem[]>(() => {
  const needle = find.value.trim().toLowerCase();
  const matches = available.filter((tag) => !tags.value.includes(tag) && tag.toLowerCase().includes(needle));
  return [...tags.value, ...matches].map((tag) => ({ value: tag, label: tag }));
});
</script>

<template>
  <div class="filter-fields">
    <section class="filter-fields__section">
      <DsText variant="subheading" as="h3">Core status</DsText>
      <DsToggleChipGroup v-model="coreChoice" type="single" size="sm" label="Core status" :items="coreItems" />
    </section>
    <section class="filter-fields__section">
      <DsText variant="subheading" as="h3">Tags</DsText>
      <DsText variant="secondary" tone="muted" as="p">Shows memories with any of the chosen tags.</DsText>
      <DsTextField v-model="find" type="search" size="sm" placeholder="Find a tag" aria-label="Find a tag" />
      <div class="filter-fields__tags">
        <DsToggleChipGroup v-if="tagItems.length" v-model="tags" type="multiple" size="sm" label="Tags" :items="tagItems" />
        <DsText v-else variant="secondary" tone="muted" as="p">
          {{ available.length ? "No tags match." : "No tags yet." }}
        </DsText>
      </div>
    </section>
  </div>
</template>

<style>
.filter-fields {
  display: grid;
  gap: var(--ds-space-4);
}

.filter-fields__section {
  display: grid;
  gap: var(--ds-space-2);
}

/* A long tag list scrolls on its own, so core status and the find box stay in view. */
.filter-fields__tags {
  max-height: 14rem;
  overflow-y: auto;
  padding: var(--ds-space-1);
  margin: calc(-1 * var(--ds-space-1));
}
</style>
