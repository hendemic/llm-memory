<script setup lang="ts">
import { Funnel } from "@lucide/vue";
import { computed } from "vue";
import { DS_MEDIA_MD_UP, useMediaQuery } from "../composables/useMediaQuery";
import { dsCountLabel } from "../count";
import { type DsFilterGroup, type DsFilterValues, dsFilterCount } from "../filters";
import DsButton from "./DsButton.vue";
import DsCountBadge from "./DsCountBadge.vue";
import DsDialog from "./DsDialog.vue";
import DsFilterPanel from "./DsFilterPanel.vue";
import DsIconButton from "./DsIconButton.vue";
import DsPopover from "./DsPopover.vue";

/**
 * A funnel icon button that opens the page's filters. The count of applied filters
 * sits on the icon (`DsCountBadge`, neutral tone: a plain tally, not something needing attention) and is part
 * of the button's accessible name ("Filters, 2 applied").
 *
 * Filters come from `groups` (chip sets and checkboxes, keyed by ids you own, bound
 * with `v-model`), plus anything you put in the default slot. Filters apply live;
 * "Clear all" appears only while something is applied.
 *
 * Presentation:
 * - `popover`: an anchored panel under the button (desktop).
 * - `sheet`: a bottom sheet with Clear all / Done in its footer (phones, where a
 *   popover under a toolbar icon is cramped and easy to dismiss by accident).
 * - `auto` (default): sheet under 48rem, popover from 48rem up.
 */
const {
  groups = [],
  count,
  label = "Filters",
  title = "Filters",
  presentation = "auto",
  clearLabel = "Clear all",
  doneLabel = "Done",
  align = "end",
  size = "md",
  defaultOpen = false,
} = defineProps<{
  groups?: ReadonlyArray<DsFilterGroup>;
  /** Applied-filter count; defaults to what's set in `v-model`. Pass it when slot content adds filters. */
  count?: number;
  /** Button name, before the count ("Filters, 2 applied"). */
  label?: string;
  /** Popover name and sheet title. */
  title?: string;
  presentation?: "auto" | "popover" | "sheet";
  clearLabel?: string;
  doneLabel?: string;
  align?: "start" | "center" | "end";
  size?: "md" | "sm";
  /** Popover only: open on mount without pulling focus into it (docs, onboarding). */
  defaultOpen?: boolean;
}>();

const emit = defineEmits<{ clear: [] }>();
defineSlots<{ default?: () => unknown }>();

const model = defineModel<DsFilterValues>({ default: () => ({}) });
const open = defineModel<boolean>("open", { default: false });

const applied = computed(() => count ?? dsFilterCount(model.value));
const buttonLabel = computed(() => dsCountLabel(label, applied.value, (n) => `${n} applied`));

const mdUp = useMediaQuery(DS_MEDIA_MD_UP);
const asSheet = computed(() => presentation === "sheet" || (presentation === "auto" && !mdUp.value));

const iconSize = computed(() => (size === "sm" ? 20 : 24));
function clear() {
  model.value = {};
  emit("clear");
}
</script>

<template>
  <DsPopover
    v-if="!asSheet"
    v-model:open="open"
    :label="title"
    :align="align"
    :default-open="defaultOpen"
    class="ds-filter-button__popover"
  >
    <template #trigger>
      <DsIconButton :label="buttonLabel" :size="size" class="ds-filter-button">
        <DsCountBadge :count="applied" tone="neutral">
          <Funnel :size="iconSize" :stroke-width="1.75" />
        </DsCountBadge>
      </DsIconButton>
    </template>
    <DsFilterPanel v-model="model" :groups="groups" :count="applied" footer :clear-label="clearLabel" @clear="emit('clear')">
      <slot />
    </DsFilterPanel>
  </DsPopover>

  <template v-else>
    <DsIconButton
      :label="buttonLabel"
      :size="size"
      class="ds-filter-button"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="open = true"
    >
      <DsCountBadge :count="applied" tone="neutral">
        <Funnel :size="iconSize" :stroke-width="1.75" />
      </DsCountBadge>
    </DsIconButton>
    <DsDialog v-model:open="open" layout="sheet" :title="title">
      <DsFilterPanel v-model="model" :groups="groups" :count="applied" @clear="emit('clear')">
        <slot />
      </DsFilterPanel>
      <template #footer>
        <DsButton v-if="applied > 0" variant="ghost" @click="clear">{{ clearLabel }}</DsButton>
        <DsButton variant="primary" @click="open = false">{{ doneLabel }}</DsButton>
      </template>
    </DsDialog>
  </template>
</template>

<style>
@layer components {
  .ds-filter-button__popover {
    --_width: 18rem;
    width: var(--_width);
  }
}
</style>
