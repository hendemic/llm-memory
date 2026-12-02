<script setup lang="ts">
import { DsButton, DsMenu, DsMenuItem, DsText } from "@hendemic/ds";
import { Plus } from "@lucide/vue";
import { computed, nextTick, useTemplateRef } from "vue";
import { FIELD_LABELS, FIELDS, newRule, type Rule, type RuleField } from "../filters";
import FilterRule from "./FilterRule.vue";

/** The filter rules, one per field, combined with AND; "Add filter" offers the fields not yet used. */
const { tagSuggestions } = defineProps<{ tagSuggestions: string[] }>();
const rules = defineModel<Rule[]>({ required: true });

const unused = computed(() => FIELDS.filter((field) => !rules.value.some((rule) => rule.field === field)));
const takenBy = (index: number) => rules.value.filter((_, i) => i !== index).map((rule) => rule.field);

const list = useTemplateRef<HTMLElement>("list");
const addButton = useTemplateRef<{ $el: HTMLElement }>("addButton");
const FOCUSABLE = "input, button, select";

// A new rule's value takes focus (or its condition, when it has no value to fill in).
async function add(field: RuleField) {
  rules.value = [...rules.value, newRule(field)];
  await nextTick();
  const row = list.value?.lastElementChild;
  const target =
    row?.querySelector<HTMLElement>(`.filter-rule__value :is(${FOCUSABLE})`) ??
    row?.querySelector<HTMLElement>(`.filter-rule__condition, .filter-rule__condition :is(${FOCUSABLE})`);
  target?.focus();
}

// Focus goes to the next rule's remove button, the previous one's, or "Add filter".
async function remove(index: number) {
  rules.value = rules.value.filter((_, i) => i !== index);
  await nextTick();
  const rows = list.value?.children;
  const next = rows?.[index] ?? rows?.[index - 1];
  const target = next?.querySelector<HTMLElement>(".filter-rule__remove") ?? addButton.value?.$el;
  target?.focus();
}

const update = (index: number, rule: Rule) => (rules.value = rules.value.map((r, i) => (i === index ? rule : r)));
</script>

<template>
  <div class="filter-builder">
    <ul v-if="rules.length" ref="list" class="filter-builder__rules">
      <li v-for="(rule, index) in rules" :key="rule.field">
        <FilterRule
          :model-value="rule"
          :taken="takenBy(index)"
          :tag-suggestions="tagSuggestions"
          @update:model-value="update(index, $event)"
          @remove="remove(index)"
        />
      </li>
    </ul>
    <DsText v-else variant="secondary" tone="muted" as="p">No filters yet. Add one to narrow the list.</DsText>
    <DsMenu v-if="unused.length" align="start" :modal="false">
      <template #trigger>
        <DsButton ref="addButton" variant="ghost" size="sm" class="filter-builder__add">
          <template #icon><Plus :size="16" :stroke-width="2" /></template>
          Add filter
        </DsButton>
      </template>
      <DsMenuItem v-for="field in unused" :key="field" @select="add(field)">{{ FIELD_LABELS[field] }}</DsMenuItem>
    </DsMenu>
  </div>
</template>

<style>
.filter-builder {
  display: grid;
  justify-items: start;
  gap: var(--ds-space-3);
}

.filter-builder__rules {
  display: grid;
  gap: var(--ds-space-3);
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (width < 48rem) {
  /* Stacked rules need a divider to read as separate rows. */
  .filter-builder__rules > li + li {
    padding-top: var(--ds-space-3);
    border-top: 1px solid var(--ds-border);
  }
}
</style>
