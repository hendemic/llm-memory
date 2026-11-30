<script setup lang="ts">
import { DsButton, DsCallout, DsDialog, DsFormField, DsSwitch, DsTagInput, DsTextArea } from "@hendemic/ds";
import { computed, ref, watch } from "vue";
import { api, messageOf, type MemoryInput } from "../api";
import type { Memory, Overview } from "../types";

const { memory, tagSuggestions, core } = defineProps<{
  /** The memory being edited, or null to create one. */
  memory: Memory | null;
  tagSuggestions: readonly string[];
  core?: Overview["core"];
}>();
const emit = defineEmits<{ saved: [memory: Memory, created: boolean] }>();
const open = defineModel<boolean>("open", { default: false });

const content = ref("");
const tags = ref<string[]>([]);
const isCore = ref(false);
const metadataText = ref("{}");
const saving = ref(false);
const failure = ref("");
const submitted = ref(false);

// Each time the dialog opens it starts from the memory as stored.
watch(open, (isOpen) => {
  if (!isOpen) return;
  content.value = memory?.content ?? "";
  tags.value = [...(memory?.tags ?? [])];
  isCore.value = memory?.core ?? false;
  metadataText.value = JSON.stringify(memory?.metadata ?? {}, null, 2);
  failure.value = "";
  submitted.value = false;
});

const metadata = computed<{ value?: Record<string, unknown>; error?: string }>(() => {
  const text = metadataText.value.trim();
  if (!text) return { value: {} };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "Not valid JSON." };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { error: "Metadata must be a JSON object, like { \"source\": \"chat\" }." };
  }
  if ("core" in parsed) return { error: "Use the Core switch instead of a core key." };
  return { value: parsed as Record<string, unknown> };
});

const contentError = computed(() => (submitted.value && !content.value.trim() ? "Write the memory first." : ""));
const coreHelp = computed(() =>
  core
    ? `Loads in every conversation. ${core.count} of ${core.max_count} core memories and ${core.chars.toLocaleString()} of ${core.max_chars.toLocaleString()} characters in use.`
    : "Loads in every conversation.",
);

const sameTags = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((tag, i) => tag === b[i]);

async function save() {
  submitted.value = true;
  if (saving.value || contentError.value || !metadata.value.value) return;
  const next: MemoryInput = {
    content: content.value.trim(),
    tags: tags.value,
    metadata: metadata.value.value,
    core: isCore.value,
  };
  saving.value = true;
  failure.value = "";
  try {
    if (!memory) {
      emit("saved", await api.create(next), true);
    } else {
      // Send only what changed: unchanged content is not re-embedded.
      const changes: Partial<MemoryInput> = {};
      if (next.content !== memory.content) changes.content = next.content;
      if (!sameTags(next.tags, memory.tags)) changes.tags = next.tags;
      if (JSON.stringify(next.metadata) !== JSON.stringify(memory.metadata)) changes.metadata = next.metadata;
      if (next.core !== memory.core) changes.core = next.core;
      emit("saved", Object.keys(changes).length ? await api.update(memory.id, changes) : memory, false);
    }
    open.value = false;
  } catch (err) {
    failure.value = messageOf(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <DsDialog
    v-model:open="open"
    :title="memory ? 'Edit memory' : 'New memory'"
    size="lg"
    :dismissible="{ outside: false, escape: false }"
  >
    <form id="memory-form" class="memory-form" novalidate @submit.prevent="save">
      <DsCallout v-if="failure" tone="danger">{{ failure }}</DsCallout>
      <DsFormField label="Memory" required :error="contentError" help="One self-contained statement that makes sense with no surrounding context.">
        <DsTextArea v-model="content" :rows="5" :max-rows="16" />
      </DsFormField>
      <DsFormField label="Tags">
        <DsTagInput v-model="tags" :suggestions="tagSuggestions" />
      </DsFormField>
      <DsFormField label="Metadata" :error="metadata.error" help="Optional JSON object.">
        <DsTextArea v-model="metadataText" class="memory-form__code" :rows="3" :max-rows="10" spellcheck="false" />
      </DsFormField>
      <div class="memory-form__core">
        <DsSwitch v-model="isCore">Core memory</DsSwitch>
        <p class="memory-form__help">{{ coreHelp }}</p>
      </div>
    </form>
    <template #footer>
      <DsButton :disabled="saving" @click="open = false">Cancel</DsButton>
      <DsButton variant="primary" type="submit" form="memory-form" :loading="saving">
        {{ memory ? "Save changes" : "Add memory" }}
      </DsButton>
    </template>
  </DsDialog>
</template>

<style>
.memory-form {
  display: grid;
  gap: var(--ds-space-4);
}

.memory-form__code {
  font-family: var(--ds-font-mono);
}

.memory-form__core {
  display: grid;
  gap: var(--ds-space-1);
}

.memory-form__help {
  margin: 0;
  color: var(--ds-text-muted);
  font-size: var(--ds-type-secondary-size);
  line-height: var(--ds-type-secondary-leading);
}
</style>
