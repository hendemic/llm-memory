<script setup lang="ts">
import { type AcceptableValue, ListboxItem, Primitive } from "reka-ui";
import { computed, inject, useAttrs } from "vue";
import { dsListKey } from "./listGroupContext";

/**
 * One row of a `DsListGroup`. Slots, left to right: `leading` (an icon or avatar),
 * `title` / `subtitle` (or the props), `meta` (a short muted value, e.g. a role), and
 * `trailing` (actions, a kebab `DsMenu`, a badge).
 *
 * **Interactive rows.** Pass `as="button"` (or `"a"`, or a router-link component) and the
 * row's main area becomes that element, stretched over the whole row. The `trailing`
 * slot is rendered *beside* it, not inside it, and sits above the stretched hit area, so
 * a kebab or an inline "Accept" button never triggers the row: no `@click.stop` needed.
 * Listeners and attributes (`@click`, `to`, `href`) go to the main element. Hover is a
 * `surface-hover` fill; a hovered trailing control suppresses the row's hover.
 *
 * `selected` on an interactive row marks the item whose detail is open (plain selection,
 * the neutral inverse fill, `aria-current`), like `DsCard`. In a selectable group
 * (`DsListGroup selection=…`) the row is a listbox option instead: give it a `value`,
 * and selection comes from the group's `v-model`.
 *
 * - `pending`: not real yet (an invite awaiting an answer). Muted text; in a separated
 *   group the card becomes a dashed outline, the system's "not yet" edge (see
 *   `DsCallout` neutral).
 * - `disabled`: dimmed and inert; an option is skipped by the keyboard.
 *
 * Non-interactive rows can hold interactive trailing content freely. If you attach a
 * click handler to something inside `leading`/`title` of a *static* row yourself, that
 * one does need `.stop` if an ancestor listens for clicks.
 */
defineOptions({ inheritAttrs: false });

const {
  title,
  subtitle,
  meta,
  as,
  value,
  selected = false,
  pending = false,
  disabled = false,
} = defineProps<{
  title?: string;
  subtitle?: string;
  meta?: string;
  /** Makes the row's main area interactive: `"button"`, `"a"`, or a link component. */
  as?: string | object;
  /** Option value, in a selectable group. */
  value?: AcceptableValue;
  /** Interactive rows only: this row's detail is what's open. */
  selected?: boolean;
  pending?: boolean;
  disabled?: boolean;
}>();

defineSlots<{
  leading?: () => unknown;
  title?: () => unknown;
  subtitle?: () => unknown;
  meta?: () => unknown;
  trailing?: () => unknown;
  /** Extra content under the title and subtitle. */
  default?: () => unknown;
}>();

const list = inject(dsListKey, null);
const option = computed(() => list?.selectable() ?? false);
const interactive = computed(() => !option.value && as !== undefined);

const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const mainAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs;
  return rest;
});

const isButton = computed(() => as === "button");
const rowState = computed(() => ({
  "data-pending": pending ? "" : undefined,
  "data-disabled": disabled ? "" : undefined,
}));
</script>

<template>
  <ListboxItem
    v-if="option"
    v-bind="{ ...attrs, ...rowState }"
    as="li"
    class="ds-list-row ds-list-row--option"
    :value="value ?? null"
    :disabled="disabled"
  >
    <span class="ds-list-row__main">
      <span v-if="$slots.leading" class="ds-list-row__leading"><slot name="leading" /></span>
      <span class="ds-list-row__text">
        <span v-if="title || $slots.title" class="ds-list-row__title"><slot name="title">{{ title }}</slot></span>
        <span v-if="subtitle || $slots.subtitle" class="ds-list-row__subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </span>
        <slot />
      </span>
      <span v-if="meta || $slots.meta" class="ds-list-row__meta"><slot name="meta">{{ meta }}</slot></span>
    </span>
    <span v-if="$slots.trailing" class="ds-list-row__trailing"><slot name="trailing" /></span>
  </ListboxItem>

  <li
    v-else
    v-bind="{ ...(interactive ? rootAttrs : attrs), ...rowState }"
    :class="['ds-list-row', interactive && 'ds-list-row--interactive']"
    :data-selected="interactive && selected ? '' : undefined"
  >
    <Primitive
      :as="interactive ? as : 'div'"
      v-bind="interactive ? mainAttrs : {}"
      class="ds-list-row__main"
      :type="isButton ? 'button' : undefined"
      :disabled="isButton && disabled ? true : undefined"
      :aria-disabled="interactive && !isButton && disabled ? 'true' : undefined"
      :aria-current="interactive && selected ? 'true' : undefined"
    >
      <span v-if="$slots.leading" class="ds-list-row__leading"><slot name="leading" /></span>
      <span class="ds-list-row__text">
        <span v-if="title || $slots.title" class="ds-list-row__title"><slot name="title">{{ title }}</slot></span>
        <span v-if="subtitle || $slots.subtitle" class="ds-list-row__subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </span>
        <slot />
      </span>
      <span v-if="meta || $slots.meta" class="ds-list-row__meta"><slot name="meta">{{ meta }}</slot></span>
    </Primitive>
    <div v-if="$slots.trailing" class="ds-list-row__trailing"><slot name="trailing" /></div>
  </li>
</template>

<style>
@layer components {
  .ds-list-row {
    --_min-height: var(--ds-control-height);
    --_pad-y: var(--ds-space-2);
    --_pad-x: var(--ds-space-4);
    --_subtle: var(--ds-text-muted);
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    box-sizing: border-box;
    min-height: var(--_min-height);
    padding: var(--_pad-y) var(--_pad-x);
    background: transparent;
    color: var(--ds-text);
    outline: none;
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-list-group--dense .ds-list-row {
    --_min-height: var(--ds-control-height-sm);
    --_pad-y: var(--ds-space-1);
    --_pad-x: var(--ds-space-3);
  }

  .ds-list-row__main {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--ds-space-3);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: none;
    outline: none;
  }
  .ds-list-row__leading {
    display: inline-flex;
    flex: none;
    align-items: center;
    color: var(--ds-icons);
  }
  .ds-list-row__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .ds-list-row__title {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    font-weight: var(--ds-type-body-weight);
    overflow-wrap: anywhere;
  }
  .ds-list-row__subtitle {
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--_subtle);
    overflow-wrap: anywhere;
  }
  .ds-list-row__meta {
    flex: none;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--_subtle);
    white-space: nowrap;
  }
  /* Above the stretched hit area of an interactive row. */
  .ds-list-row__trailing {
    position: relative;
    z-index: 1;
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-2);
  }

  /* ── Divided group: hairlines, fills clipped by the container ───────────── */
  .ds-list-group--divided .ds-list-row + .ds-list-row {
    border-top: 1px solid var(--ds-border);
  }
  /* The focus ring follows the row's shape, which at the ends is the container's curve. */
  .ds-list-group--divided .ds-list-row:first-child {
    border-top-left-radius: var(--_inner-radius);
    border-top-right-radius: var(--_inner-radius);
  }
  .ds-list-group--divided .ds-list-row:last-child {
    border-bottom-left-radius: var(--_inner-radius);
    border-bottom-right-radius: var(--_inner-radius);
  }

  /* ── Separated group: each row is a tinted card ─────────────────────────── */
  .ds-list-group--separated .ds-list-row {
    /* Transparent until pending, so the dashed edge doesn't shift the content. */
    border: 1px solid transparent;
    border-radius: var(--ds-radius-container);
    background: var(--ds-surface);
  }
  .ds-list-group--separated .ds-list-row[data-pending] {
    border-style: dashed;
    border-color: var(--ds-border-strong);
    background: transparent;
  }

  /* ── Interactive and option rows ────────────────────────────────────────── */
  .ds-list-row--interactive .ds-list-row__main,
  .ds-list-row--option {
    cursor: pointer;
  }
  /* The main element's hit area covers the whole row; trailing controls sit above it. */
  .ds-list-row--interactive .ds-list-row__main::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  @media (hover: hover) {
    .ds-list-row--interactive:not([data-selected], [data-disabled]):has(> .ds-list-row__main:hover),
    .ds-list-row--option:not([data-state="checked"], [data-disabled]):hover {
      background: var(--ds-surface-hover);
    }
  }
  .ds-list-row--interactive:has(> .ds-list-row__main:focus-visible),
  .ds-list-row--option:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
  }
  /* Inside a clipping container the ring is drawn inward, concentric with the row. */
  .ds-list-group--divided .ds-list-row--interactive:has(> .ds-list-row__main:focus-visible),
  .ds-list-group--divided .ds-list-row--option:focus-visible {
    outline-offset: calc(-1 * (var(--ds-ring-width) + var(--ds-ring-offset)));
  }
  .ds-list-group--separated .ds-list-row--interactive:has(> .ds-list-row__main:focus-visible),
  .ds-list-group--separated .ds-list-row--option:focus-visible {
    outline-offset: var(--ds-ring-offset);
  }

  /* Plain selection: the neutral inverse fill. */
  .ds-list-row[data-selected],
  .ds-list-row--option[data-state="checked"] {
    --_subtle: color-mix(in srgb, currentColor 72%, transparent);
    /* Icons in the row (a trailing kebab included) follow the inverse content color. */
    --ds-icons: var(--ds-text-on-inverse);
    background: var(--ds-surface-inverse);
    color: var(--ds-text-on-inverse);
  }
  .ds-list-row:is([data-selected], [data-state="checked"]) .ds-list-row__leading {
    color: inherit;
  }
  /* Two selected rows in a row share one block; their hairline would cut it in two. */
  .ds-list-group--divided .ds-list-row:is([data-selected], [data-state="checked"])
    + .ds-list-row:is([data-selected], [data-state="checked"]) {
    border-top-color: color-mix(in srgb, var(--ds-text-on-inverse) 20%, transparent);
  }

  /* ── Pending and disabled ───────────────────────────────────────────────── */
  .ds-list-row[data-pending] .ds-list-row__title,
  .ds-list-row[data-pending] .ds-list-row__leading {
    color: var(--ds-text-muted);
  }
  .ds-list-row[data-disabled] {
    opacity: 0.4;
  }
  .ds-list-row[data-disabled] .ds-list-row__main {
    cursor: not-allowed;
  }
}
</style>
