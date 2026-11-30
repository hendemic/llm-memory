<script setup lang="ts">
import { useId } from "reka-ui";
import { computed, ref, useTemplateRef } from "vue";
import DsChip from "./DsChip.vue";
import DsTextField from "./DsTextField.vue";
import { useFieldControl } from "./field";

/**
 * Free-form list of short values (tags). Chosen tags render as removable chips above
 * the input; matching suggestions render as chips *below* it, in flow, so a dialog's
 * overflow can't clip them.
 *
 * - Enter (or a comma) adds the highlighted suggestion — the first match by default —
 *   or, when nothing matches, creates the typed text (unless `creatable` is off).
 * - Arrow keys move the highlight through the suggestions and wrap.
 * - Backspace on an empty input removes the last tag.
 * - Pasting text with commas or newlines adds each part.
 * - Values are trimmed and deduplicated ignoring case; a typed value that matches a
 *   suggestion takes the suggestion's spelling.
 *
 * Nest it in `DsFormField` to label the input.
 */
const {
  suggestions = [],
  max = 12,
  creatable = true,
  placeholder = "Add a tag",
  size = "md",
  id,
  invalid = false,
  disabled = false,
  createLabel = "Create",
  suggestionsLabel = "Suggestions",
} = defineProps<{
  suggestions?: readonly string[];
  /** Most suggestion chips shown at once. */
  max?: number;
  creatable?: boolean;
  placeholder?: string;
  size?: "md" | "sm";
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** Screen-reader verb before a creatable chip ("Create weeknight"). */
  createLabel?: string;
  /** Accessible name of the suggestion list. */
  suggestionsLabel?: string;
}>();

const model = defineModel<string[]>({ default: () => [] });
const query = ref("");

const control = useFieldControl(() => ({ id, invalid, disabled }));
const listId = useId(undefined, "ds-tag-input-list");
const optionId = (index: number) => `${listId}-${index}`;

const norm = (value: string) => value.trim().toLowerCase();
const has = (value: string) => model.value.some((t) => norm(t) === norm(value));

const matches = computed(() => {
  const q = norm(query.value);
  if (!q) return [];
  return suggestions.filter((s) => !has(s) && norm(s).includes(q)).slice(0, max);
});
const canCreate = computed(() => {
  const q = query.value.trim();
  return creatable && q !== "" && !has(q) && !suggestions.some((s) => norm(s) === norm(q));
});

// One list for the keyboard: the matches, then the create chip.
type Entry = { kind: "match" | "create"; value: string };
const entries = computed<Entry[]>(() => [
  ...matches.value.map((value): Entry => ({ kind: "match", value })),
  ...(canCreate.value ? [{ kind: "create", value: query.value.trim() } as Entry] : []),
]);
const active = ref(0);
const activeIndex = computed(() => Math.min(active.value, entries.value.length - 1));
const expanded = computed(() => entries.value.length > 0);

function addAll(values: readonly string[]) {
  const next = [...model.value];
  for (const raw of values) {
    const value = raw.trim();
    if (!value || next.some((t) => norm(t) === norm(value))) continue;
    // Prefer the suggestion's spelling, so "Weeknight" doesn't sit beside "weeknight".
    const known = suggestions.find((s) => norm(s) === norm(value));
    if (!known && !creatable) continue;
    next.push(known ?? value);
  }
  if (next.length !== model.value.length) model.value = next;
}

function add(value: string) {
  addAll([value]);
  query.value = "";
  active.value = 0;
  field.value?.focus();
}

function remove(tag: string) {
  model.value = model.value.filter((t) => t !== tag);
  field.value?.focus();
}

function commitQuery() {
  const entry = entries.value[activeIndex.value];
  if (entry) add(entry.value);
  // Something typed that's already a tag: just clear it.
  else if (query.value.trim() && has(query.value)) query.value = "";
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  const count = entries.value.length;
  switch (event.key) {
    case "Enter":
    case ",":
      if (event.key === "," || count > 0 || query.value.trim()) {
        event.preventDefault();
        commitQuery();
      }
      break;
    case "ArrowDown":
      if (count === 0) return;
      event.preventDefault();
      active.value = (activeIndex.value + 1) % count;
      break;
    case "ArrowUp":
      if (count === 0) return;
      event.preventDefault();
      active.value = (activeIndex.value - 1 + count) % count;
      break;
    case "Backspace": {
      const last = model.value.at(-1);
      if (query.value === "" && last !== undefined) {
        event.preventDefault();
        remove(last);
      }
      break;
    }
  }
}

function onPaste(event: ClipboardEvent) {
  const text = event.clipboardData?.getData("text") ?? "";
  if (!/[,\n]/.test(text)) return;
  event.preventDefault();
  addAll(text.split(/[,\n\r]+/));
  query.value = "";
}

function onInput() {
  active.value = 0;
}

const field = useTemplateRef<InstanceType<typeof DsTextField>>("field");
defineExpose({ focus: () => field.value?.focus() });
</script>

<template>
  <div :class="['ds-tag-input', `ds-tag-input--${size}`]" :data-disabled="control.disabled.value || undefined">
    <ul v-if="model.length" class="ds-tag-input__tags">
      <li v-for="tag in model" :key="tag">
        <DsChip :label="tag" variant="removable" :size="size" :disabled="control.disabled.value" @remove="remove(tag)" />
      </li>
    </ul>
    <DsTextField
      ref="field"
      v-model="query"
      :size="size"
      :id="id"
      :invalid="invalid"
      :disabled="disabled"
      :placeholder="placeholder"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-expanded="expanded"
      :aria-controls="expanded ? listId : undefined"
      :aria-activedescendant="expanded ? optionId(activeIndex) : undefined"
      @keydown="onKeydown"
      @paste="onPaste"
      @input="onInput"
    />
    <div v-if="expanded" :id="listId" class="ds-tag-input__suggestions" role="listbox" :aria-label="suggestionsLabel">
      <DsChip
        v-for="(entry, index) in entries"
        :id="optionId(index)"
        :key="`${entry.kind}:${entry.value}`"
        role="option"
        tabindex="-1"
        :aria-selected="index === activeIndex"
        :data-active="index === activeIndex ? '' : undefined"
        :label="entry.value"
        :variant="entry.kind === 'create' ? 'creatable' : 'suggestion'"
        :create-label="createLabel"
        :size="size"
        class="ds-tag-input__suggestion"
        @mousedown.prevent
        @click="add(entry.value)"
        @pointerenter="active = index"
      />
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-tag-input {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-tag-input__tags,
  .ds-tag-input__suggestions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ds-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .ds-tag-input--sm .ds-tag-input__tags,
  .ds-tag-input--sm .ds-tag-input__suggestions {
    gap: var(--ds-space-1);
  }
  /* The keyboard's highlight reads like hover: an invitation in action, at low emphasis. */
  .ds-tag-input__suggestion[data-active]:not(:disabled) {
    border-color: var(--ds-action);
    color: var(--ds-text);
  }
}
</style>
