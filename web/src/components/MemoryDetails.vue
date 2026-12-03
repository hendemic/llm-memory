<script setup lang="ts">
import {
  DsCallout,
  DsFormField,
  DsKeyValueList,
  DsKeyValueRow,
  DsPanelSection,
  DsRepeatableRows,
  DsSettingRow,
  DsSwitch,
  DsTagInput,
  DsText,
  DsTextField,
} from "@hendemic/ds";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { api, ApiError, messageOf, type MemoryInput } from "../api";
import type { Memory, Overview } from "../types";

/**
 * Tags, metadata, core and dates for one memory, for the desktop rail and the phone sheet.
 * Every change saves as it's made; a failed save shows why and puts the saved value back.
 * Mount it keyed by the memory's id, so switching memories starts fresh.
 */
const { memory, tagSuggestions, core } = defineProps<{
  memory: Memory;
  tagSuggestions: readonly string[];
  core?: Overview["core"];
}>();
const emit = defineEmits<{ updated: [memory: Memory] }>();

// Saves run one after another, so responses can't land out of order.
let queue: Promise<unknown> = Promise.resolve();
function persist(changes: Partial<MemoryInput>): Promise<Memory> {
  const run = queue.then(() => api.update(memory.id, changes));
  queue = run.catch(() => {});
  return run;
}

// A quiet "Saved" per section that fades after a moment.
type Status = "" | "Saving…" | "Saved";
function useSaveState() {
  const pending = ref(0);
  const status = ref<Status>("");
  const error = ref("");
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function run(changes: Partial<MemoryInput>, rollback: () => void): Promise<boolean> {
    pending.value++;
    status.value = "Saving…";
    error.value = "";
    clearTimeout(timer);
    try {
      emit("updated", await persist(changes));
      return true;
    } catch (err) {
      error.value = describe(err);
      rollback();
      return false;
    } finally {
      pending.value--;
      if (pending.value === 0) {
        status.value = error.value ? "" : "Saved";
        timer = setTimeout(() => (status.value = ""), 2500);
      }
    }
  }
  onBeforeUnmount(() => clearTimeout(timer));
  return { pending, status, error, run };
}

function describe(err: unknown): string {
  // The API's core-limit message carries instructions meant for Claude; keep the part for people.
  if (err instanceof ApiError && err.code === "core_limit") {
    return `${err.message.split(" Nothing was changed.")[0]} Turn off core on another memory first, or keep this one topical.`;
  }
  return messageOf(err);
}

// ── Tags ────────────────────────────────────────────────────────────────
const tags = ref([...memory.tags]);
const tagSave = useSaveState();
watch(
  () => memory.tags,
  (next) => {
    if (!tagSave.pending.value) tags.value = [...next];
  },
);
function onTags(next: string[]) {
  tags.value = next;
  void tagSave.run({ tags: next }, () => (tags.value = [...memory.tags]));
}

// ── Metadata ────────────────────────────────────────────────────────────
// Values are edited as text. One that was stored as a number, true/false, list or object is
// shown as JSON and saved back as JSON; everything else is a string.
interface Field {
  key: string;
  value: string;
  json: boolean;
}
const toFields = (metadata: Record<string, unknown>): Field[] =>
  Object.entries(metadata).map(([key, value]) =>
    typeof value === "string" ? { key, value, json: false } : { key, value: JSON.stringify(value), json: true },
  );
const canonical = (metadata: Record<string, unknown>) =>
  JSON.stringify(Object.keys(metadata).sort().map((key) => [key, metadata[key]]));

const fields = ref<Field[]>(toFields(memory.metadata));
const metaSave = useSaveState();
const metaInvalid = ref("");
watch(
  () => memory.metadata,
  (next) => {
    if (!metaSave.pending.value && !metaInvalid.value) fields.value = toFields(next);
  },
);

function buildMetadata(): { value?: Record<string, unknown>; error?: string } {
  const out: Record<string, unknown> = {};
  for (const field of fields.value) {
    const key = field.key.trim();
    if (!key) {
      if (field.value.trim()) return { error: "Give every field a name." };
      continue;
    }
    if (key === "core") return { error: "Use the Core switch instead of a core field." };
    if (key in out) return { error: `“${key}” is used twice.` };
    if (field.json) {
      try {
        out[key] = JSON.parse(field.value);
      } catch {
        return { error: `“${key}” isn't valid JSON. It held a number, true/false, list or object.` };
      }
    } else out[key] = field.value;
  }
  return { value: out };
}

function commitMetadata() {
  const built = buildMetadata();
  metaInvalid.value = built.error ?? "";
  if (!built.value || canonical(built.value) === canonical(memory.metadata)) return;
  void metaSave.run({ metadata: built.value }, () => (fields.value = toFields(memory.metadata)));
}

function onFields(next: Field[]) {
  const removed = next.length < fields.value.length;
  fields.value = next;
  if (removed) commitMetadata();
}

// A field commits when focus leaves its row, or on Enter.
function onFieldFocusOut(event: FocusEvent) {
  const row = (event.currentTarget as HTMLElement).closest(".ds-rows__item");
  const next = event.relatedTarget;
  if (next instanceof Node && row?.contains(next) && !(next as Element).closest?.(".ds-rows__remove")) return;
  commitMetadata();
}

// ── Core ────────────────────────────────────────────────────────────────
const isCore = ref(memory.core);
const coreSave = useSaveState();
watch(
  () => memory.core,
  (next) => {
    if (!coreSave.pending.value) isCore.value = next;
  },
);
function onCore(next: boolean) {
  isCore.value = next;
  void coreSave.run({ core: next }, () => (isCore.value = memory.core));
}
const coreHelp = computed(() =>
  core
    ? `Loads in every conversation. ${core.count} of ${core.max_count} core memories and ${core.chars.toLocaleString()} of ${core.max_chars.toLocaleString()} characters in use.`
    : "Loads in every conversation.",
);

// ── Dates ───────────────────────────────────────────────────────────────
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const fmt = (iso: string) => dateFormat.format(new Date(iso));
const match = computed(() => (memory.similarity === undefined ? undefined : `${Math.round(memory.similarity * 100)}%`));
</script>

<template>
  <div class="memory-details">
    <DsPanelSection title="Tags">
      <template #actions>
        <DsText variant="secondary" role="status">{{ tagSave.status.value }}</DsText>
      </template>
      <DsFormField label="Tags" hide-label :error="tagSave.error.value">
        <DsTagInput :model-value="tags" :suggestions="tagSuggestions" @update:model-value="onTags" />
      </DsFormField>
    </DsPanelSection>

    <DsPanelSection title="Metadata">
      <template #actions>
        <DsText variant="secondary" role="status">{{ metaSave.status.value }}</DsText>
      </template>
      <DsRepeatableRows
        :model-value="fields"
        :create="() => ({ key: '', value: '', json: false })"
        :is-filled="(field) => field.key.trim() !== ''"
        add-label="Add field"
        :remove-label="(field) => `Remove ${field.key.trim() || 'field'}`"
        empty-text="No metadata."
        @update:model-value="onFields"
      >
        <template #row="{ row, index }">
          <div class="memory-details__field" @focusout="onFieldFocusOut">
            <DsTextField
              v-model="row.key"
              size="sm"
              :aria-label="`Field ${index + 1} name`"
              placeholder="Name"
              @keydown.enter.prevent="commitMetadata"
            />
            <DsTextField
              v-model="row.value"
              size="sm"
              :class="row.json && 'memory-details__json'"
              :aria-label="`${row.key.trim() || `Field ${index + 1}`} value`"
              placeholder="Value"
              @keydown.enter.prevent="commitMetadata"
            />
          </div>
        </template>
      </DsRepeatableRows>
      <DsCallout v-if="metaInvalid || metaSave.error.value" tone="danger">{{ metaInvalid || metaSave.error.value }}</DsCallout>
    </DsPanelSection>

    <DsPanelSection>
      <DsSettingRow label="Core memory" :description="coreHelp" size="sm">
        <DsSwitch :model-value="isCore" :disabled="coreSave.pending.value > 0" @update:model-value="onCore" />
      </DsSettingRow>
      <DsCallout v-if="coreSave.error.value" tone="danger">{{ coreSave.error.value }}</DsCallout>
    </DsPanelSection>

    <DsPanelSection title="History">
      <DsKeyValueList>
        <DsKeyValueRow label="Created" :value="fmt(memory.created_at)" />
        <DsKeyValueRow label="Last edited" :value="fmt(memory.updated_at)" />
        <DsKeyValueRow label="Last reviewed" :value="memory.reviewed_at ? fmt(memory.reviewed_at) : 'Not reviewed yet'" />
        <DsKeyValueRow v-if="match" label="Search match" :value="match" />
      </DsKeyValueList>
    </DsPanelSection>
  </div>
</template>

<style>
.memory-details {
  display: contents;
}

.memory-details__field {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: var(--ds-space-2);
  flex: 1;
  min-width: 0;
}

.memory-details__json input {
  font-family: var(--ds-font-mono);
}
</style>
