<script lang="ts">
import type { Component } from "vue";

/** A global icon action at the end of the app bar (settings, notifications). */
export interface DsAppBarAction {
  id: string;
  /** Accessible name. A badge count is appended ("Settings, 2 need attention"). */
  label: string;
  icon: Component;
  /** Count needing attention, shown as a `DsCountBadge` on the icon. */
  badge?: number;
  /** A route or URL; renders the action as `link` (or an `<a>`). */
  to?: unknown;
  /**
   * You're currently on this action's destination (e.g. the Settings gear on
   * `/settings`). Styled as wayfinding and exposed via `aria-current="page"`, whether
   * the action is a link or a plain button.
   */
  current?: boolean;
}
</script>

<script setup lang="ts">
import { dsCountLabel } from "../count";
import DsCountBadge from "./DsCountBadge.vue";
import DsIconButton from "./DsIconButton.vue";

/**
 * Top app bar (mobile): `start` and `end` slots, with a divider below.
 *
 * - `page-actions`: tools that belong to the current page rather than the app, such as
 *   a `DsFilterButton` (in its sheet presentation) or an expandable search. They sit at
 *   the end, before the global actions, so a page can add them without rebuilding the bar.
 * - `actions`: the bar's global icon actions, each with an optional count badge (the
 *   Settings gear with pending invites). Buttons emit `action` with their id; actions
 *   with `to` render as `link` (RouterLink, NuxtLink) or a plain `<a>`. Mark the one
 *   whose destination you're on `current`: it's styled wayfinding and gets
 *   `aria-current="page"`, badge and all.
 *
 * The `end` slot still works and renders after both.
 */
const { divider = "subtle", actions = [], link } = defineProps<{
  divider?: "subtle" | "strong" | "none";
  actions?: ReadonlyArray<DsAppBarAction>;
  link?: Component;
}>();

const emit = defineEmits<{ action: [id: string] }>();

defineSlots<{
  start?: () => unknown;
  "page-actions"?: () => unknown;
  end?: () => unknown;
}>();

const actionAttrs = (a: DsAppBarAction) =>
  a.to === undefined ? {} : link ? { as: link, to: a.to } : { as: "a", href: String(a.to) };
</script>

<template>
  <header :class="['ds-app-bar', `ds-app-bar--${divider}`]">
    <div class="ds-app-bar__start"><slot name="start" /></div>
    <div class="ds-app-bar__end">
      <div v-if="$slots['page-actions']" class="ds-app-bar__page-actions"><slot name="page-actions" /></div>
      <DsIconButton
        v-for="a in actions"
        :key="a.id"
        v-bind="actionAttrs(a)"
        :label="dsCountLabel(a.label, a.badge)"
        :current="a.current"
        @click="a.to === undefined && emit('action', a.id)"
      >
        <DsCountBadge :count="a.badge">
          <component :is="a.icon" :size="28" :stroke-width="1.75" />
        </DsCountBadge>
      </DsIconButton>
      <slot name="end" />
    </div>
  </header>
</template>

<style>
@layer components {
  .ds-app-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-4);
    padding: var(--ds-space-3) var(--ds-space-5);
    border-bottom: 1px solid transparent;
  }
  .ds-app-bar--subtle {
    border-bottom-color: var(--ds-border);
  }
  .ds-app-bar--strong {
    border-bottom-color: var(--ds-border-strong);
  }
  .ds-app-bar__start,
  .ds-app-bar__end,
  .ds-app-bar__page-actions {
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    min-width: 0;
  }
  .ds-app-bar__start {
    flex: 1 1 auto;
  }
  .ds-app-bar__end {
    flex: none;
  }
  /* Page tools sit closer together than the page tools and the app's own actions. */
  .ds-app-bar__page-actions {
    gap: var(--ds-space-1);
  }
  /* 28px icons in a 44px button: aim the badge at the icon's corner, not the hit area's. */
  .ds-app-bar__end > .ds-icon-button .ds-count-anchor {
    --_inset-x: var(--ds-space-1);
    --_inset-y: var(--ds-space-1);
  }
}
</style>
