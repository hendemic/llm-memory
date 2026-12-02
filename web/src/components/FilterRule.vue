<script setup lang="ts">
import { DsFormField, DsIconButton, DsSelect, DsTagInput, DsTextField } from "@hendemic/ds";
import { X } from "@lucide/vue";
import { computed } from "vue";
import { dateConditions, FIELD_LABELS, FIELDS, newRule, type DateCondition, type Rule, type RuleField } from "../filters";

/** One row of the filter builder: field, condition, value, remove. */
const { taken, tagSuggestions } = defineProps<{
  /** Fields other rules already use; each field appears once. */
  taken: RuleField[];
  tagSuggestions: string[];
}>();
const rule = defineModel<Rule>({ required: true });
const emit = defineEmits<{ remove: [] }>();

// DsTextField's `type` doesn't list "date", but the native date input is what we want here.
const DATE_TYPE = "date" as "text";

const fieldOptions = computed(() =>
  FIELDS.map((value) => ({ value, label: FIELD_LABELS[value], disabled: taken.includes(value) })),
);
const field = computed({
  get: () => rule.value.field,
  set: (value: RuleField | null) => {
    if (value && value !== rule.value.field) rule.value = newRule(value);
  },
});

type Condition = "any" | "core" | "not-core" | DateCondition;
const conditionOptions = computed<{ value: Condition; label: string }[]>(() => {
  const current = rule.value;
  if (current.field === "tag") return [{ value: "any", label: "has any of" }];
  if (current.field === "core") {
    return [
      { value: "core", label: "is core" },
      { value: "not-core", label: "is not core" },
    ];
  }
  return dateConditions(current.field);
});
const condition = computed<Condition | null>({
  get: () => {
    const current = rule.value;
    if (current.field === "tag") return "any";
    if (current.field === "core") return current.core ? "core" : "not-core";
    return current.condition;
  },
  set: (value) => {
    const current = rule.value;
    if (value === null || current.field === "tag") return;
    if (current.field === "core") rule.value = { ...current, core: value === "core" };
    else rule.value = { ...current, condition: value as DateCondition };
  },
});

const tags = computed({
  get: () => (rule.value.field === "tag" ? rule.value.tags : []),
  set: (value: string[]) => (rule.value = { field: "tag", tags: value }),
});
const dateRule = computed(() => (rule.value.field === "tag" || rule.value.field === "core" ? null : rule.value));
function setDate(key: "from" | "to", value: string) {
  if (dateRule.value) rule.value = { ...dateRule.value, [key]: value };
}
</script>

<template>
  <div class="filter-rule" role="group" :aria-label="`Filter: ${FIELD_LABELS[rule.field]}`">
    <DsSelect v-model="field" class="filter-rule__field" size="sm" :options="fieldOptions" aria-label="Field" />
    <DsSelect v-model="condition" class="filter-rule__condition" size="sm" :options="conditionOptions" aria-label="Condition" />
    <div class="filter-rule__value">
      <DsFormField v-if="rule.field === 'tag'" label="Find a tag" hide-label>
        <DsTagInput v-model="tags" size="sm" :suggestions="tagSuggestions" :creatable="false" placeholder="Find a tag" />
      </DsFormField>
      <template v-else-if="dateRule && dateRule.condition !== 'never'">
        <DsTextField
          :model-value="dateRule.from"
          :type="DATE_TYPE"
          size="sm"
          :aria-label="dateRule.condition === 'between' ? 'Start date' : 'Date'"
          @update:model-value="setDate('from', $event)"
        />
        <!-- "and" stays with the end date when the pair wraps. -->
        <span v-if="dateRule.condition === 'between'" class="filter-rule__end">
          <span class="filter-rule__and">and</span>
          <DsTextField
            :model-value="dateRule.to"
            :type="DATE_TYPE"
            size="sm"
            aria-label="End date"
            @update:model-value="setDate('to', $event)"
          />
        </span>
      </template>
    </div>
    <DsIconButton class="filter-rule__remove" size="sm" :label="`Remove filter: ${FIELD_LABELS[rule.field]}`" @click="emit('remove')">
      <X :size="18" :stroke-width="1.75" />
    </DsIconButton>
  </div>
</template>

<style>
/* Desktop: one line per rule. Phones: field and condition share a line, the value takes the next. */
.filter-rule {
  display: grid;
  grid-template-columns: 10rem 10.5rem minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--ds-space-2);
}

.filter-rule__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ds-space-2);
  min-width: 0;
}

.filter-rule__value > * {
  flex: 1 1 8.5rem;
  min-width: 0;
}

.filter-rule__value > .filter-rule__end {
  display: flex;
  flex-basis: 10rem;
  align-items: center;
  gap: var(--ds-space-2);
}

.filter-rule__end > .ds-text-field {
  flex: 1;
  min-width: 0;
}

.filter-rule__and {
  color: var(--ds-text-muted);
  font-size: var(--ds-type-secondary-size);
}

@media (width < 48rem) {
  .filter-rule {
    /* The field names run longer than the conditions. */
    grid-template-columns: minmax(0, 1fr) minmax(0, 8.75rem) auto;
  }

  .filter-rule__value {
    grid-row: 2;
    grid-column: 1 / -1;
  }

  .filter-rule__value:empty {
    display: none;
  }

  .filter-rule__remove {
    grid-row: 1;
    grid-column: 3;
  }
}
</style>
