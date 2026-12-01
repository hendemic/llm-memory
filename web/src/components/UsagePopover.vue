<script setup lang="ts">
import { DsButton, DsKeyValueList, DsKeyValueRow, DsPopover, DsText } from "@hendemic/ds";
import { Gauge } from "@lucide/vue";
import type { Overview } from "../types";

const { overview } = defineProps<{ overview?: Overview }>();
const emit = defineEmits<{ open: [] }>();

const fmt = (n: number) => n.toLocaleString();
</script>

<template>
  <DsPopover label="Usage" align="end" @update:open="(open: boolean) => open && emit('open')">
    <template #trigger>
      <DsButton variant="ghost" size="sm" icon-only-below="md" label="Usage">
        <template #icon><Gauge :size="18" :stroke-width="1.75" /></template>
        Usage
      </DsButton>
    </template>
    <div class="usage">
      <DsText variant="subheading" as="h2">Usage</DsText>
      <DsKeyValueList :loading="!overview" :loading-rows="6" divided>
        <template v-if="overview">
          <DsKeyValueRow label="Memories" :value="fmt(overview.total)" quantity />
          <DsKeyValueRow label="Core memories" :value="`${fmt(overview.core.count)} of ${fmt(overview.core.max_count)}`" quantity />
          <DsKeyValueRow
            label="Core characters"
            :value="`${fmt(overview.core.chars)} of ${fmt(overview.core.max_chars)}`"
            quantity
          />
          <DsKeyValueRow label="Topical memories" :value="fmt(overview.total - overview.core.count)" quantity />
          <DsKeyValueRow label="Tags" :value="fmt(overview.topics.length)" quantity />
          <DsKeyValueRow label="Untagged memories" :value="fmt(overview.untagged)" quantity />
        </template>
      </DsKeyValueList>
    </div>
  </DsPopover>
</template>

<style>
.usage {
  display: grid;
  gap: var(--ds-space-2);
  min-width: min(16rem, calc(100vw - 4 * var(--ds-space-4)));
}
</style>
