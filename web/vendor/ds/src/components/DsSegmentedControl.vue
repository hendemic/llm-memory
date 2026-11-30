<script lang="ts">
import type { Component } from "vue";

export interface DsSegmentedItem<V extends string = string> {
  value: V;
  label: string;
  disabled?: boolean;
  /** Count needing attention (pending invites). Shown after the label and added to its name. */
  badge?: number;
  /** A route or URL: makes this a navigation item. Forwarded to `as` / `link`. */
  to?: unknown;
  /** The link component for this item (`RouterLink`, `NuxtLink`, `"a"`); overrides `link`. */
  as?: string | Component;
}
</script>

<script setup lang="ts" generic="T extends string">
import { TabsIndicator, TabsList, TabsRoot, TabsTrigger } from "reka-ui";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { dsCountLabel } from "../count";
import DsCountBadge from "./DsCountBadge.vue";

/**
 * Pill segmented control. Two modes, one look (a wayfinding pill on a track):
 *
 * - **Tabs** (items without `to`): reka Tabs, so arrow keys move between segments and
 *   the selection follows. Pair with reka `TabsContent` in the default slot when the
 *   segments own panels; leave it empty when they only filter.
 * - **Route tabs** (items with `to`): a `<nav>` of links, each a normal tab stop, with
 *   `aria-current="page"` on the active one. Pass the router's link component as `link`
 *   (or per item as `as`). The active item comes from `v-model` when bound; otherwise
 *   from the router itself (the link carrying `aria-current="page"`, which RouterLink
 *   and NuxtLink set on the exact-active route).
 *
 * Too many segments for the width (4+ on a phone) scroll sideways inside the track,
 * with the edges fading where more is hidden. The selected segment scrolls into view.
 *
 * `badge` on an item shows a `DsCountBadge` after its label and adds the count to its
 * accessible name.
 */
const {
  items,
  size = "md",
  link,
  label,
} = defineProps<{
  items: ReadonlyArray<DsSegmentedItem<T>>;
  size?: "sm" | "md";
  /** Link component for route items, e.g. RouterLink or NuxtLink. */
  link?: Component;
  /** Accessible name. Route tabs render a `<nav>`, which should have one. */
  label?: string;
}>();

defineSlots<{ default?: () => unknown }>();

const model = defineModel<T>();

const isNav = computed(() => items.some((i) => i.to !== undefined));
const ariaLabel = (item: DsSegmentedItem<T>) => (item.badge ? dsCountLabel(item.label, item.badge) : undefined);

// reka Tabs can emit an empty value; a segmented control always has a selection.
const tabsModel = computed({
  get: () => model.value,
  set: (v) => {
    if (v) model.value = v;
  },
});

// ── Route tabs ──────────────────────────────────────────────────────────
function linkAttrs(item: DsSegmentedItem<T>) {
  const as = item.as ?? link ?? "a";
  const attrs: Record<string, unknown> =
    as === "a" ? { href: item.to === undefined ? undefined : String(item.to) } : { to: item.to };
  // Bound: this component owns aria-current. Unbound: leave it to the router's link.
  if (model.value !== undefined) attrs["aria-current"] = model.value === item.value ? "page" : undefined;
  if (item.disabled) Object.assign(attrs, { "aria-disabled": "true", tabindex: -1 });
  return { as, attrs };
}
function onLinkClick(event: MouseEvent, item: DsSegmentedItem<T>) {
  if (item.disabled) {
    event.preventDefault();
    return;
  }
  if (model.value !== undefined) model.value = item.value;
}

const list = useTemplateRef<HTMLElement | { $el: HTMLElement }>("list");
const listEl = () => {
  const l = list.value;
  return l instanceof HTMLElement ? l : (l?.$el ?? null);
};
const activeEl = () => listEl()?.querySelector<HTMLElement>('[data-state="active"], [aria-current="page"]') ?? null;

// Route tabs draw their own indicator (TabsIndicator needs a Tabs context) through the
// same custom properties reka sets, so both modes share one indicator style.
const indicator = ref<{ left: number; width: number } | null>(null);
function measureIndicator() {
  const el = activeEl();
  indicator.value = el ? { left: el.offsetLeft, width: el.offsetWidth } : null;
}

// ── Overflow: the track scrolls, clipped edges fade ─────────────────────
const fadeStart = ref(false);
const fadeEnd = ref(false);
function measureOverflow() {
  const el = listEl();
  if (!el) return;
  // A pixel of slack for fractional scroll positions.
  fadeStart.value = el.scrollLeft > 1;
  fadeEnd.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
}
// The fade width in px. Custom properties compute to their declared unit (rem here).
function fadeWidth(el: HTMLElement) {
  const raw = getComputedStyle(el).getPropertyValue("--_fade").trim();
  const n = parseFloat(raw) || 0;
  return raw.endsWith("rem") ? n * parseFloat(getComputedStyle(document.documentElement).fontSize) : n;
}
function revealActive() {
  const el = listEl();
  const active = activeEl();
  if (!el || !active || el.scrollWidth <= el.clientWidth) return;
  const start = active.offsetLeft;
  const end = start + active.offsetWidth;
  // Keep the fade's width clear so the selected segment never sits under it.
  const margin = fadeWidth(el);
  if (start - margin < el.scrollLeft) el.scrollLeft = Math.max(0, start - margin);
  else if (end + margin > el.scrollLeft + el.clientWidth) el.scrollLeft = end + margin - el.clientWidth;
}

function update() {
  measureOverflow();
  if (isNav.value) measureIndicator();
}

let resize: ResizeObserver | undefined;
let mutations: MutationObserver | undefined;
onMounted(() => {
  const el = listEl();
  if (!el) return;
  resize = new ResizeObserver(update);
  resize.observe(el);
  // The router flips aria-current on its links without re-rendering this component.
  mutations = new MutationObserver(() => {
    update();
    revealActive();
  });
  mutations.observe(el, { subtree: true, attributes: true, attributeFilter: ["aria-current", "data-state"] });
  update();
  revealActive();
});
onBeforeUnmount(() => {
  resize?.disconnect();
  mutations?.disconnect();
});
watch(model, async () => {
  await nextTick();
  update();
  revealActive();
});
</script>

<template>
  <TabsRoot
    v-if="!isNav"
    v-model="tabsModel"
    :class="['ds-segmented', `ds-segmented--${size}`]"
    activation-mode="automatic"
  >
    <TabsList
      ref="list"
      class="ds-segmented__list"
      :aria-label="label"
      :data-fade-start="fadeStart ? '' : undefined"
      :data-fade-end="fadeEnd ? '' : undefined"
      @scroll.passive="measureOverflow"
    >
      <TabsIndicator class="ds-segmented__indicator" />
      <TabsTrigger
        v-for="item in items"
        :key="item.value"
        :value="item.value"
        :disabled="item.disabled"
        :aria-label="ariaLabel(item)"
        class="ds-segmented__trigger"
      >
        {{ item.label }}
        <DsCountBadge v-if="item.badge" :count="item.badge" />
      </TabsTrigger>
    </TabsList>
    <slot />
  </TabsRoot>

  <nav v-else :class="['ds-segmented', `ds-segmented--${size}`]" :aria-label="label">
    <div
      ref="list"
      class="ds-segmented__list"
      :data-fade-start="fadeStart ? '' : undefined"
      :data-fade-end="fadeEnd ? '' : undefined"
      @scroll.passive="measureOverflow"
    >
      <span
        v-if="indicator"
        class="ds-segmented__indicator"
        :style="{
          '--reka-tabs-indicator-size': `${indicator.width}px`,
          '--reka-tabs-indicator-position': `${indicator.left}px`,
        }"
        aria-hidden="true"
      />
      <component
        :is="linkAttrs(item).as"
        v-for="item in items"
        :key="item.value"
        v-bind="linkAttrs(item).attrs"
        class="ds-segmented__trigger"
        :data-disabled="item.disabled ? '' : undefined"
        :aria-label="ariaLabel(item)"
        @click="onLinkClick($event, item)"
      >
        {{ item.label }}
        <DsCountBadge v-if="item.badge" :count="item.badge" />
      </component>
    </div>
  </nav>
</template>

<style>
@layer components {
  .ds-segmented {
    display: flex;
    min-width: 0;
    max-width: 100%;
  }
  .ds-segmented__list {
    /* Width of the fade on a clipped edge. */
    --_fade: var(--ds-space-8);
    position: relative;
    display: inline-flex;
    max-width: 100%;
    box-sizing: border-box;
    padding: var(--ds-space-1);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-track);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    /* Some browsers focus the roving-focus container on click; its default ring adds
       a second edge to the track. Focus is shown on the triggers instead. */
    outline: none;
  }
  .ds-segmented__list::-webkit-scrollbar {
    display: none;
  }
  /* Fade whichever edge has segments behind it. The mask fades the track too, which
     is the point: the track visibly carries on past the edge. */
  .ds-segmented__list[data-fade-start] {
    mask-image: linear-gradient(to right, transparent, #000 var(--_fade));
  }
  .ds-segmented__list[data-fade-end] {
    mask-image: linear-gradient(to left, transparent, #000 var(--_fade));
  }
  .ds-segmented__list[data-fade-start][data-fade-end] {
    mask-image: linear-gradient(to right, transparent, #000 var(--_fade), #000 calc(100% - var(--_fade)), transparent);
  }
  .ds-segmented__indicator {
    position: absolute;
    top: var(--ds-space-1);
    bottom: var(--ds-space-1);
    left: 0;
    width: var(--reka-tabs-indicator-size);
    translate: var(--reka-tabs-indicator-position) 0;
    border-radius: var(--ds-radius-pill);
    background: var(--ds-wayfinding);
    transition:
      width var(--ds-duration-base) var(--ds-ease),
      translate var(--ds-duration-base) var(--ds-ease);
  }
  .ds-segmented__trigger {
    position: relative;
    z-index: 1;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    border: 0;
    background: transparent;
    color: var(--ds-text-muted);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    border-radius: var(--ds-radius-pill);
    text-decoration: none;
    cursor: pointer;
    white-space: nowrap;
    transition: color var(--ds-duration-base) var(--ds-ease);
  }
  .ds-segmented--md .ds-segmented__trigger {
    height: var(--ds-control-height-sm);
    padding: 0 var(--ds-space-6);
    font-size: var(--ds-type-body-size);
  }
  .ds-segmented--sm .ds-segmented__trigger {
    height: 1.75rem;
    padding: 0 var(--ds-space-4);
  }
  .ds-segmented__trigger:is([data-state="active"], [aria-current="page"]) {
    color: var(--ds-text-on-wayfinding);
  }
  /* Opacity rather than --ds-text-disabled: in dark mode that token equals the track color. */
  .ds-segmented__trigger[data-disabled] {
    opacity: 0.4;
    cursor: not-allowed;
  }
  /* The ring's width plus offset equals the track's padding, so the scrolling track
     never clips it. */
  .ds-segmented__trigger:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-segmented__indicator {
      transition: none;
    }
  }
}
</style>
