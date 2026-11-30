<script setup lang="ts">
import { X } from "@lucide/vue";
import DsIconButton from "./DsIconButton.vue";
import DsSkeleton from "./DsSkeleton.vue";
import DsSkeletonList from "./DsSkeletonList.vue";

/**
 * Contextual detail content for the `DsAppShell` side pane: a header (title,
 * subtitle, close), a scrolling body, and an optional pinned footer for actions.
 * The pane supplies the container, so the panel itself draws no outer edge.
 *
 * - `header` slot: replaces the title and subtitle (the close button stays). `title` is
 *   still required: it's the panel's accessible name.
 * - `closable={false}`: no close button, for a panel that's always there on desktop
 *   (a week overview). The header keeps symmetric padding.
 * - `footer-layout="fill"`: footer actions share the width equally ("Edit" | "Delete");
 *   `end` right-aligns them. The footer always draws its own hairline divider.
 * - `loading`: the body shows placeholder text and rows, and the panel is `aria-busy`.
 *   Pass `title=""` while it's unknown to show a title placeholder too.
 * - Body content: `DsPanelSection`s (hairline-divided), `DsKeyValueList`,
 *   `DsListGroup`, `DsSettingRow`.
 *
 * **On phones the same content goes in a sheet.** The panel and `DsDialog` take the
 * same slots, so a detail view is written once and wrapped by form factor:
 *
 *   <DsPanel v-if="mdUp" :title :subtitle footer-layout="fill" @close="close">
 *     <MealDetail /> <template #footer>…</template>
 *   </DsPanel>
 *   <DsDialog v-else v-model:open="open" layout="sheet" sheet-height="55dvh"
 *     :return-focus="false" :title :description="subtitle">
 *     <MealDetail /> <template #footer>…</template>
 *   </DsDialog>
 *
 * The sheet brings what the rail needs on mobile: a fixed height (so the body scrolls
 * inside it), a place above the dock (`--ds-dock-clearance`), close by × or backdrop
 * only, no drag-to-dismiss, and no focus return (a ring on the tapped card would read
 * as selection). Its footer buttons already share the width. Header, body and footer
 * padding match the panel's, so the content looks the same in both.
 */
const {
  title,
  subtitle,
  closable = true,
  footerLayout = "start",
  loading = false,
} = defineProps<{
  title: string;
  subtitle?: string;
  closable?: boolean;
  footerLayout?: "start" | "end" | "fill";
  loading?: boolean;
}>();

const emit = defineEmits<{ close: [] }>();
defineSlots<{ default?: () => unknown; footer?: () => unknown; header?: () => unknown }>();
</script>

<template>
  <section
    :class="['ds-panel', !closable && 'ds-panel--static']"
    :aria-label="title || undefined"
    :aria-busy="loading ? 'true' : undefined"
  >
    <header class="ds-panel__header">
      <div class="ds-panel__heading">
        <slot name="header">
          <h2 v-if="title || !loading" class="ds-panel__title">{{ title }}</h2>
          <DsSkeleton v-else text="heading" width="60%" />
          <p v-if="subtitle" class="ds-panel__subtitle">{{ subtitle }}</p>
          <DsSkeleton v-else-if="loading && !title" width="40%" />
        </slot>
      </div>
      <DsIconButton v-if="closable" class="ds-panel__close" label="Close" @click="emit('close')">
        <X :size="22" :stroke-width="1.75" />
      </DsIconButton>
    </header>
    <div v-if="loading" class="ds-panel__body" aria-hidden="true">
      <div class="ds-panel__skeleton-text">
        <DsSkeleton />
        <DsSkeleton width="85%" />
        <DsSkeleton width="55%" />
      </div>
      <DsSkeletonList :rows="3" :lines="1" :divided="false" />
      <DsSkeletonList :rows="2" />
    </div>
    <div v-else class="ds-panel__body"><slot /></div>
    <footer v-if="$slots.footer" :class="['ds-panel__footer', `ds-panel__footer--${footerLayout}`]">
      <slot name="footer" />
    </footer>
  </section>
</template>

<style>
@layer components {
  .ds-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  /* Same geometry as DsDialog's header and body, so content moves between the panel and
     a mobile sheet unchanged. */
  .ds-panel__header {
    display: flex;
    flex: none;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--ds-space-3);
    padding: var(--ds-space-4) var(--ds-space-3) var(--ds-space-2) var(--ds-space-5);
  }
  .ds-panel--static .ds-panel__header {
    padding: var(--ds-space-5) var(--ds-space-5) var(--ds-space-2);
  }
  .ds-panel__heading {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
    /* Centres a one-line title on the close button's 44px row. */
    padding-top: calc((var(--ds-control-height) - var(--ds-type-heading-line)) / 2);
  }
  .ds-panel--static .ds-panel__heading {
    padding-top: 0;
  }
  .ds-panel__title {
    margin: 0;
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
    overflow-wrap: anywhere;
  }
  .ds-panel__subtitle {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-panel__close {
    flex: none;
  }
  .ds-panel__body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-4);
    padding: var(--ds-space-2) var(--ds-space-5) var(--ds-space-5);
  }
  .ds-panel__skeleton-text {
    display: flex;
    flex-direction: column;
  }
  .ds-panel__footer {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    gap: var(--ds-space-2);
    padding: var(--ds-space-4) var(--ds-space-5);
    border-top: 1px solid var(--ds-border);
  }
  .ds-panel__footer--end {
    justify-content: flex-end;
  }
  .ds-panel__footer--fill > * {
    flex: 1 1 0;
  }
}
</style>
