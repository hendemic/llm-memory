<script setup lang="ts" generic="T extends AcceptableValue = string">
import { type AcceptableValue, ListboxContent, ListboxRoot, useId } from "reka-ui";
import { provide, useSlots } from "vue";
import DsEmptyState from "./DsEmptyState.vue";
import DsSkeletonList from "./DsSkeletonList.vue";
import { dsListKey } from "./listGroupContext";
import { hasRenderedContent } from "./slots";

/**
 * A group of `DsListRow`s: settings rows, members, invites, templates, picker lists.
 *
 * - `variant="divided"` (default): one outlined container, rows separated by hairlines.
 *   Row fills (hover, selected) run edge to edge and are clipped by the container's
 *   curve, so a fill touching the rounded corner takes the container's shape.
 * - `variant="separated"`: each row is its own tinted card, like a stack of `DsCard`s.
 *
 * `label` is a heading above the group and names the list (`aria-labelledby`). Without
 * one, pass `aria-label`.
 *
 * **Selectable lists** (`selection="single" | "multiple"`) are a reka Listbox: rows become
 * options (`aria-selected`), one tab stop with arrow keys, Home/End and typeahead, Space
 * or Enter or a click selects. Bind `v-model` (a value, or an array for `multiple`) and
 * give every row a `value`. Selected is plain selection, the neutral inverse fill, as on
 * `DsCard` and `DsTile`: a picked option isn't orientation or an action. Options can't
 * contain interactive content, so a selectable row's trailing slot is for badges and
 * icons only. A row with its own buttons belongs in a non-selectable list with
 * interactive rows instead.
 *
 * `empty-text` (or the `empty` slot) shows when the default slot renders no rows;
 * `loading` swaps the rows for skeletons and marks the group `aria-busy`.
 */
defineOptions({ inheritAttrs: false });

const {
  label,
  labelAs = "h3",
  variant = "divided",
  density = "comfortable",
  selection,
  emptyText,
  loading = false,
  loadingRows = 3,
  ariaLabel,
} = defineProps<{
  label?: string;
  /** Element for the group label; pick the level that fits the page outline. */
  labelAs?: string;
  variant?: "divided" | "separated";
  density?: "comfortable" | "dense";
  /** Turns the group into a listbox whose rows can be selected. */
  selection?: "single" | "multiple";
  emptyText?: string;
  loading?: boolean;
  loadingRows?: number;
  /** Accessible name when there's no visible `label`. */
  ariaLabel?: string;
}>();

defineSlots<{ default?: () => unknown; label?: () => unknown; empty?: () => unknown }>();

const model = defineModel<T | T[]>();

const labelId = useId(undefined, "ds-list-label");
const slots = useSlots();
const isEmpty = () => !hasRenderedContent(slots.default?.() as never);

provide(dsListKey, {
  variant: () => variant,
  density: () => density,
  selectable: () => selection !== undefined,
});
</script>

<template>
  <div
    v-bind="$attrs"
    :class="['ds-list-group', `ds-list-group--${variant}`, `ds-list-group--${density}`]"
  >
    <component :is="labelAs" v-if="label || $slots.label" :id="labelId" class="ds-list-group__label">
      <slot name="label">{{ label }}</slot>
    </component>

    <div v-if="loading" class="ds-list-group__box" aria-busy="true" :aria-labelledby="label ? labelId : undefined" :aria-label="ariaLabel">
      <DsSkeletonList class="ds-list-group__skeleton" :rows="loadingRows" :divided="variant === 'divided'" />
    </div>

    <div v-else-if="isEmpty()" class="ds-list-group__box ds-list-group__box--empty">
      <slot name="empty">
        <DsEmptyState variant="inline" :title="emptyText" class="ds-list-group__empty" />
      </slot>
    </div>

    <ListboxRoot
      v-else-if="selection"
      v-model="model"
      class="ds-list-group__box"
      :multiple="selection === 'multiple'"
      :selection-behavior="selection === 'multiple' ? 'toggle' : 'replace'"
    >
      <ListboxContent
        as="ul"
        class="ds-list-group__list"
        :aria-labelledby="label ? labelId : undefined"
        :aria-label="ariaLabel"
      >
        <slot />
      </ListboxContent>
    </ListboxRoot>

    <div v-else class="ds-list-group__box">
      <ul class="ds-list-group__list" :aria-labelledby="label ? labelId : undefined" :aria-label="ariaLabel">
        <slot />
      </ul>
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-list-group {
    /* Row fills sit inside the 1px outline, so their corners are the container's inner curve. */
    --_inner-radius: calc(var(--ds-radius-container) - 1px);
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  /* Inset to the row text, so the label reads as the group's heading, not the page's. */
  .ds-list-group__label {
    margin: 0;
    padding-inline: var(--ds-space-4);
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  h2.ds-list-group__label {
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  .ds-list-group--dense .ds-list-group__label {
    padding-inline: var(--ds-space-3);
  }
  .ds-list-group__list {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
    outline: none;
  }

  /* ── Divided ────────────────────────────────────────────────────────────── */
  .ds-list-group--divided .ds-list-group__box {
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    overflow: clip;
  }
  .ds-list-group--divided .ds-list-group__empty,
  .ds-list-group--divided .ds-list-group__skeleton {
    padding-inline: var(--ds-space-4);
  }
  .ds-list-group--divided.ds-list-group--dense .ds-list-group__empty,
  .ds-list-group--divided.ds-list-group--dense .ds-list-group__skeleton {
    padding-inline: var(--ds-space-3);
  }

  /* ── Separated ──────────────────────────────────────────────────────────── */
  .ds-list-group--separated .ds-list-group__list {
    gap: var(--ds-space-2);
  }
  .ds-list-group--separated .ds-list-group__skeleton {
    gap: var(--ds-space-2);
  }
  .ds-list-group--separated .ds-list-group__skeleton .ds-skeleton-list__row {
    padding-inline: var(--ds-space-4);
    border-radius: var(--ds-radius-container);
    background: var(--ds-surface);
  }
  .ds-list-group--separated .ds-list-group__empty {
    padding-inline: var(--ds-space-4);
  }
}
</style>
