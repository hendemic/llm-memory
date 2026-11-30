<script setup lang="ts">
import { Plus } from "@lucide/vue";
import { useId } from "reka-ui";

/**
 * A titled group of content. Three layouts:
 *
 * - `outlined` (default): an outlined group with its legend set into the top border
 *   (e.g. a meal slot). `description` and `actions` sit in a line at the top of the box.
 * - `plain`: no outline; a heading with an optional description line and header
 *   `actions` (a settings section: "Households" / "Switch between households…" / Create).
 * - `side-label`: no outline; when the section is at least 40rem wide (a desktop pane) the
 *   heading, description and actions sit in a 12rem gutter column beside the content
 *   (shopping list store groups); narrower, they stack above it, like `plain`. It
 *   responds to its own width (a container query), not the viewport.
 *
 * `legend` is the title in every layout. The outlined layout is a `<fieldset>`; the
 * others are a `<section>` named by a heading (`title-as`, `h2` by default).
 *
 * The `heading` slot replaces the rendered legend/title in every layout (e.g. a
 * `DsInlineEditField` for renaming a group in place), and gets `{ legend }`. `legend`
 * keeps working as the fallback and as the accessible name when the slot isn't used.
 *
 * `headingTone="muted"` is a quieter treatment for system groups that aren't a named,
 * user-owned thing (e.g. an "Unassigned" shopping list group).
 *
 * `headerAttrs` (plain and side-label) are bound on the header alone, for a hook that
 * belongs to the heading but not the body: a drop zone or reveal trigger for just the
 * heading (`useSortable`'s `zoneAttrs` / `revealAttrs`), an insertion marker
 * (`dsInsertMarker`), a test id. Attributes on the component itself go on the root,
 * which spans both. In side-label layout the title's line box is
 * `--ds-type-heading-line`, so something beside the section can sit level with it.
 *
 * `selectable` (outlined only) makes the whole box a tap target for the mobile
 * pattern "tapping a meal slot opens the picker" — `DsWeekGrid`'s `DsDropCell` is its
 * desktop equivalent. `select` fires on any click inside that a consumer doesn't stop
 * (e.g. a `DsCard` inside should `@click.stop` if it does something else), and carries
 * the originating `MouseEvent` for the same reason `DsDropCell`'s does. `addable` adds
 * a subtle dashed "add" affordance at the end of the body, always focusable, that
 * fires its own `add` event instead.
 */
const {
  legend,
  description,
  layout = "outlined",
  titleAs = "h2",
  headingTone = "default",
  selectable = false,
  selected = false,
  addable = true,
  addLabel = "Add to",
  headerAttrs,
} = defineProps<{
  legend: string;
  description?: string;
  layout?: "outlined" | "plain" | "side-label";
  titleAs?: string;
  headingTone?: "default" | "muted";
  /** Makes the outlined box itself a tap target (e.g. a mobile meal slot). */
  selectable?: boolean;
  selected?: boolean;
  /** Show the dashed "add" affordance. Only meaningful when `selectable`. */
  addable?: boolean;
  /** Prefix for the add affordance's name: "Add to" + `legend`. */
  addLabel?: string;
  /** Attributes for the header alone (plain and side-label layouts). */
  headerAttrs?: Record<string, unknown>;
}>();

defineSlots<{
  default?: () => unknown;
  actions?: () => unknown;
  description?: () => unknown;
  heading?: (props: { legend: string }) => unknown;
}>();

const emit = defineEmits<{
  select: [event: MouseEvent];
  add: [event: MouseEvent];
}>();

const titleId = useId(undefined, "ds-section");
const flag = (on: boolean) => (on ? "" : undefined);
</script>

<template>
  <fieldset
    v-if="layout === 'outlined'"
    class="ds-section ds-section--outlined"
    :data-selectable="flag(selectable)"
    :data-selected="flag(selectable && selected)"
    @click="selectable && emit('select', $event)"
  >
    <legend class="ds-section__legend" :data-tone="headingTone !== 'default' ? headingTone : undefined">
      <slot name="heading" :legend="legend">{{ legend }}</slot>
    </legend>
    <div v-if="description || $slots.description || $slots.actions" class="ds-section__intro">
      <p v-if="description || $slots.description" class="ds-section__description">
        <slot name="description">{{ description }}</slot>
      </p>
      <div v-if="$slots.actions" class="ds-section__actions"><slot name="actions" /></div>
    </div>
    <div class="ds-section__body">
      <slot />
      <button
        v-if="selectable && addable"
        type="button"
        class="ds-section__add"
        :aria-label="`${addLabel} ${legend}`"
        @click.stop="emit('add', $event)"
      >
        <Plus :size="18" :stroke-width="1.75" aria-hidden="true" />
      </button>
    </div>
  </fieldset>

  <section v-else :class="['ds-section', `ds-section--${layout}`]" :aria-labelledby="titleId">
    <div class="ds-section__layout">
    <header class="ds-section__header" v-bind="headerAttrs">
      <div class="ds-section__heading">
        <component
          :is="titleAs"
          :id="titleId"
          class="ds-section__title"
          :data-tone="headingTone !== 'default' ? headingTone : undefined"
        >
          <slot name="heading" :legend="legend">{{ legend }}</slot>
        </component>
        <p v-if="description || $slots.description" class="ds-section__description">
          <slot name="description">{{ description }}</slot>
        </p>
      </div>
      <div v-if="$slots.actions" class="ds-section__actions"><slot name="actions" /></div>
    </header>
    <div class="ds-section__body"><slot /></div>
    </div>
  </section>
</template>

<style>
@layer components {
  .ds-section {
    margin: 0;
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-section__description {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
    text-wrap: pretty;
  }
  .ds-section__actions {
    display: inline-flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ds-space-2);
  }
  .ds-section__body {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
  }

  /* ── Outlined ───────────────────────────────────────────────────────────── */
  .ds-section--outlined {
    padding: var(--ds-space-2) var(--ds-space-3) var(--ds-space-3);
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    transition:
      border-color var(--ds-duration-fast) var(--ds-ease),
      background-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-section--outlined[data-selectable] {
    cursor: pointer;
  }
  /* Armed, like DsDropCell's selected cell: action at low emphasis, not plain
     selection — tapping here is "act here" (open the picker), not choosing content. */
  .ds-section--outlined[data-selected] {
    border-color: var(--ds-action);
    background: var(--ds-action-subtle);
  }
  /* The dashed "add" preview at the end of the body, always visible on touch (no
     hover to reveal it from). Sized to the touch target minimum, not a tile's height. */
  .ds-section__add {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 100%;
    min-height: var(--ds-control-height);
    box-sizing: border-box;
    border: 1px dashed var(--ds-action);
    border-radius: var(--ds-radius-container);
    background: transparent;
    color: var(--ds-action);
    cursor: pointer;
  }
  .ds-section__add:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-section--outlined {
      transition: none;
    }
  }
  .ds-section__legend {
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-2);
    padding: 0 var(--ds-space-2);
    margin-left: var(--ds-space-5);
    color: var(--ds-text-faint);
    font-size: var(--ds-type-legend-size);
    line-height: var(--ds-type-legend-leading);
    font-weight: var(--ds-type-legend-weight);
  }
  /* Starts under the legend text, not the box edge. */
  .ds-section__intro {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-3);
    margin-bottom: var(--ds-space-2);
    padding-left: calc(var(--ds-space-5) + var(--ds-space-2));
  }
  .ds-section--outlined .ds-section__body {
    min-height: 6rem;
  }

  /* ── Plain and side-label: a heading block over (or beside) the content ─── */
  /* The side-label layout responds to its own width, not the viewport, so it stacks in
     a narrow pane on a wide screen too. */
  .ds-section--side-label {
    container: ds-section / inline-size;
  }
  .ds-section__layout {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
  }
  .ds-section__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--ds-space-4);
  }
  .ds-section__heading {
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  .ds-section__title {
    margin: 0;
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
    overflow-wrap: anywhere;
  }
  :is(h3, h4).ds-section__title {
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
  }
  /* A system group (e.g. "Unassigned") reads as structural, not a named thing. */
  .ds-section__legend[data-tone="muted"],
  .ds-section__title[data-tone="muted"] {
    color: var(--ds-text-subtle);
  }

  /* Gutter (12rem) plus room for a readable content column. Container queries can't
     read custom properties, so the width is spelled out here. */
  @container ds-section (width >= 40rem) {
    .ds-section--side-label > .ds-section__layout {
      --_gutter: 12rem;
      display: grid;
      grid-template-columns: var(--_gutter) minmax(0, 1fr);
      column-gap: var(--ds-space-6);
      align-items: start;
    }
    /* Actions stay beside the heading in the gutter. Their box is one heading line
       tall and the control overflows it evenly, so it centres on the first line
       however far a long heading wraps. */
    .ds-section--side-label .ds-section__header {
      gap: var(--ds-space-2);
    }
    .ds-section--side-label .ds-section__heading {
      flex: 1;
    }
    .ds-section--side-label .ds-section__actions {
      flex-wrap: nowrap;
      height: var(--ds-type-heading-line);
    }
  }
}
</style>
