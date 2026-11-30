<script setup lang="ts">
import { DsButton, DsCallout, DsDialog, DsFormField, DsTagInput } from "@hendemic/ds";
import { computed, ref, watch } from "vue";

const { mode, count, suggestions, pending, failure } = defineProps<{
  mode: "add" | "remove";
  count: number;
  /** All known tags when adding; the tags on the selection when removing. */
  suggestions: readonly string[];
  pending: boolean;
  failure: string;
}>();
const emit = defineEmits<{ apply: [tags: string[]] }>();
const open = defineModel<boolean>("open", { default: false });

const tags = ref<string[]>([]);
watch(open, (isOpen) => {
  if (isOpen) tags.value = [];
});

const noun = computed(() => (count === 1 ? "1 memory" : `${count} memories`));
const title = computed(() => (mode === "add" ? `Add tags to ${noun.value}` : `Remove tags from ${noun.value}`));
</script>

<template>
  <DsDialog v-model:open="open" :title="title" size="sm">
    <form id="bulk-tag-form" class="bulk-tag-form" @submit.prevent="tags.length && emit('apply', tags)">
      <DsCallout v-if="failure" tone="danger">{{ failure }}</DsCallout>
      <DsFormField
        :label="mode === 'add' ? 'Tags to add' : 'Tags to remove'"
        :help="mode === 'add' ? 'Memories that already have a tag keep it once.' : 'Only tags on the selected memories are offered.'"
      >
        <DsTagInput
          v-model="tags"
          :suggestions="suggestions"
          :creatable="mode === 'add'"
          :placeholder="mode === 'add' ? 'Add a tag' : 'Type a tag'"
        />
      </DsFormField>
    </form>
    <template #footer>
      <DsButton :disabled="pending" @click="open = false">Cancel</DsButton>
      <DsButton variant="primary" type="submit" form="bulk-tag-form" :loading="pending" :disabled="!tags.length">
        {{ mode === "add" ? "Add tags" : "Remove tags" }}
      </DsButton>
    </template>
  </DsDialog>
</template>

<style>
.bulk-tag-form {
  display: grid;
  gap: var(--ds-space-4);
}
</style>
