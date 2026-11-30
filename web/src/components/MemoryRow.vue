<script setup lang="ts">
import { DsBadge, DsButton, DsCheckbox, DsChip, DsIconButton } from "@hendemic/ds";
import { CircleCheck, Pencil, Pin, Trash2 } from "@lucide/vue";
import { computed, ref } from "vue";
import type { Memory } from "../types";

const { memory, selected } = defineProps<{ memory: Memory; selected: boolean }>();
const emit = defineEmits<{ "update:selected": [value: boolean]; edit: []; remove: []; reviewed: [] }>();

// Long memories are clamped so the list stays scannable; the full text is one click away.
const CLAMP_CHARS = 420;
const expanded = ref(false);
const long = computed(() => memory.content.length > CLAMP_CHARS || memory.content.split("\n").length > 6);

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const updated = computed(() => dateFormat.format(new Date(memory.updated_at)));
const reviewed = computed(() =>
  memory.reviewed_at ? `Reviewed ${dateFormat.format(new Date(memory.reviewed_at))}` : "Not reviewed yet",
);
const match = computed(() =>
  memory.similarity === undefined ? undefined : `${Math.round(memory.similarity * 100)}% match`,
);
const metadataCount = computed(() => Object.keys(memory.metadata).length);
</script>

<template>
  <li class="memory-row" :data-selected="selected || undefined">
    <DsCheckbox
      class="memory-row__check"
      :model-value="selected"
      label="Select memory"
      @update:model-value="emit('update:selected', $event === true)"
    />
    <div class="memory-row__body">
      <p :class="['memory-row__content', long && !expanded && 'memory-row__content--clamped']">{{ memory.content }}</p>
      <DsButton v-if="long" variant="link" size="sm" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? "Show less" : "Show more" }}
      </DsButton>
      <div class="memory-row__meta">
        <DsBadge v-if="memory.core" tone="wayfinding">
          <template #icon><Pin :size="14" :stroke-width="1.75" /></template>
          Core
        </DsBadge>
        <DsChip v-for="tag in memory.tags" :key="tag" :label="tag" size="sm" />
        <span class="memory-row__facts">
          <template v-if="match">{{ match }} · </template>Updated {{ updated }} · {{ reviewed
          }}<template v-if="metadataCount"> · {{ metadataCount }} metadata {{ metadataCount === 1 ? "field" : "fields" }}</template>
        </span>
      </div>
    </div>
    <div class="memory-row__actions">
      <DsIconButton size="sm" tone="quiet" label="Mark reviewed: still accurate" @click="emit('reviewed')">
        <CircleCheck :size="20" :stroke-width="1.75" />
      </DsIconButton>
      <DsIconButton size="sm" tone="quiet" label="Edit memory" @click="emit('edit')">
        <Pencil :size="20" :stroke-width="1.75" />
      </DsIconButton>
      <DsIconButton size="sm" tone="quiet" label="Delete memory" @click="emit('remove')">
        <Trash2 :size="20" :stroke-width="1.75" />
      </DsIconButton>
    </div>
  </li>
</template>

<style>
.memory-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--ds-space-3);
  align-items: start;
  padding: var(--ds-space-4) var(--ds-space-3);
  border-bottom: 1px solid var(--ds-border);
}

.memory-row[data-selected] {
  background: var(--ds-surface);
}

.memory-row__check {
  /* Lines the box up with the first line of text. */
  margin-top: 0.125rem;
}

.memory-row__body {
  display: grid;
  gap: var(--ds-space-2);
  justify-items: start;
}

.memory-row__content {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: var(--ds-type-body-leading);
}

.memory-row__content--clamped {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  overflow: hidden;
}

.memory-row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ds-space-2);
}

.memory-row__facts {
  color: var(--ds-text-muted);
  font-size: var(--ds-type-secondary-size);
  line-height: var(--ds-type-secondary-leading);
}

.memory-row__actions {
  display: flex;
  gap: var(--ds-space-1);
}
</style>
