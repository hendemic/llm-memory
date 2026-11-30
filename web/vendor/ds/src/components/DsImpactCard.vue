<script setup lang="ts">
import { CircleAlert, Info } from "@lucide/vue";
import { useId } from "reka-ui";

export interface DsImpactLine {
  text: string;
  /**
   * `danger` when the line describes something that will be lost (planned meals
   * removed, templates changed); `neutral` when nothing is lost (someone loses access).
   */
  tone?: "neutral" | "danger";
}

/**
 * What a destructive action will take with it, shown inside a confirm dialog: one card per
 * affected place ("Home"), its consequence lines, and optionally a `DsCappedList` of
 * the affected items in the default slot.
 *
 * The card is a neutral surface: the dialog's solid danger button already says the action
 * is destructive, so the card informs rather than alarms. Following the status-text rule,
 * lines stay neutral text and only their icon takes a tone: a danger icon for a loss, a
 * neutral icon for a consequence that loses nothing. There's no warning color.
 *
 * Stack several cards in a `DsDialog`/`DsConfirmDialog` body; when there could be many,
 * summarise instead ("Used in 7 households") rather than scroll a wall of cards.
 */
const { title, lines = [], titleAs = "h3" } = defineProps<{
  title: string;
  lines?: ReadonlyArray<DsImpactLine>;
  titleAs?: string;
}>();

defineSlots<{ default?: () => unknown; icon?: () => unknown }>();

const titleId = useId(undefined, "ds-impact");
</script>

<template>
  <section class="ds-impact" :aria-labelledby="titleId">
    <header class="ds-impact__header">
      <span v-if="$slots.icon" class="ds-impact__title-icon" aria-hidden="true"><slot name="icon" /></span>
      <component :is="titleAs" :id="titleId" class="ds-impact__title">{{ title }}</component>
    </header>
    <ul v-if="lines.length" class="ds-impact__lines">
      <li v-for="line in lines" :key="line.text" :class="['ds-impact__line', `ds-impact__line--${line.tone ?? 'neutral'}`]">
        <span class="ds-impact__icon" aria-hidden="true">
          <CircleAlert v-if="line.tone === 'danger'" :size="16" :stroke-width="1.75" />
          <Info v-else :size="16" :stroke-width="1.75" />
        </span>
        <span>{{ line.text }}</span>
      </li>
    </ul>
    <div v-if="$slots.default" class="ds-impact__body"><slot /></div>
  </section>
</template>

<style>
@layer components {
  .ds-impact {
    /* The icon box is one text line tall, so icons centre on the first line of a wrapped line. */
    --_line: calc(var(--ds-type-secondary-size) * var(--ds-type-secondary-leading));
    --_icon: 1rem;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    min-width: 0;
    padding: var(--ds-space-3) var(--ds-space-4);
    border-radius: var(--ds-radius-container);
    background: var(--ds-surface);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
  }
  .ds-impact__header {
    display: flex;
    align-items: center;
    gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-impact__title-icon {
    display: inline-flex;
    flex: none;
    color: var(--ds-icons);
  }
  .ds-impact__title {
    margin: 0;
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
    overflow-wrap: anywhere;
  }
  h2.ds-impact__title {
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  .ds-impact__lines {
    color: var(--ds-text-muted);
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .ds-impact__line {
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-2);
  }
  .ds-impact__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    height: max(var(--_line), var(--_icon));
    color: var(--ds-icons);
  }
  .ds-impact__line--danger .ds-impact__icon {
    color: var(--ds-danger);
  }
  /* Items line up under the consequence text, past the icon column. */
  .ds-impact__body {
    padding-left: calc(var(--_icon) + var(--ds-space-2));
  }
  .ds-impact__body .ds-capped-list__list,
  .ds-impact__body .ds-capped-list__more {
    padding-left: var(--ds-space-4);
  }
}
</style>
