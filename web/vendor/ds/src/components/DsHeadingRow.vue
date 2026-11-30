<script setup lang="ts">
import { useId } from "reka-ui";
import { nextTick, ref, useTemplateRef } from "vue";
import DsTitleLine from "./DsTitleLine.vue";

/**
 * A heading line inside a list (a group label between rows), in the subheading role
 * and aligned with the rows' content. With `editable` and `onRename`, clicking its
 * text renames it in place: the text becomes a `DsTitleLine`, Enter or leaving the
 * line saves, Escape backs out, and focus comes back to the text. Actions (a quiet ⋮
 * `DsIconButton` menu) go in the `actions` slot, which gets `{ edit }` so a "Rename"
 * item can start the same editor; `edit()` is also exposed.
 *
 * `tone="muted"` is a system label that names no user-owned thing ("Uncategorized"):
 * subtle text, never editable.
 *
 * `first` is for the list's first heading when the list sits beside a side-label
 * `DsSection` title: no space above it and one heading line tall
 * (`--ds-type-heading-line`, the box the section gives its title), with its actions
 * overflowing that line evenly, so the two sit level. Its bottom padding keeps the
 * distance from its text to the first row the same as under every other heading.
 *
 * Root attributes fall through, so a caller can mark the line (an insertion point, a
 * reveal trigger, a test id).
 */
const {
  title,
  as = "h3",
  tone = "default",
  editable = false,
  editLabel,
  editHint,
  first = false,
  onRename,
} = defineProps<{
  title: string;
  /** The heading level it renders at; keep it honest to the outline. */
  as?: string;
  tone?: "default" | "muted";
  /** Clicking the text renames it (needs `onRename`). */
  editable?: boolean;
  /** Accessible name of the rename input ("Heading name"). Defaults to the title. */
  editLabel?: string;
  /** Describes what clicking the text does ("Rename"), for assistive tech. */
  editHint?: string;
  /** The list's first heading, level with a side-label section title beside it. */
  first?: boolean;
  /**
   * Saves a new title. Resolves to an error message to keep the editor open (e.g. the
   * name is taken), or `null` once it went through.
   */
  onRename?: (title: string) => Promise<string | null>;
}>();

defineSlots<{
  actions?: (props: { edit: () => void }) => unknown;
}>();

const editing = ref(false);
const draft = ref("");
const error = ref<string | undefined>();
const hintId = useId(undefined, "ds-heading-row-hint");
const root = useTemplateRef<HTMLElement>("root");
const display = useTemplateRef<HTMLButtonElement>("display");

function edit() {
  if (!editable || tone === "muted" || !onRename) return;
  draft.value = title;
  error.value = undefined;
  editing.value = true;
}

async function save(next: string): Promise<boolean> {
  if (next === title) {
    stop();
    return true;
  }
  error.value = (await onRename?.(next)) ?? undefined;
  if (error.value) return false;
  stop();
  return true;
}

function stop() {
  // Enter / Escape leave focus in the editor, which is about to go: put it back on
  // the text. Leaving by clicking elsewhere keeps focus there.
  const active = document.activeElement;
  const refocus = !active || active === document.body || !!root.value?.contains(active);
  editing.value = false;
  if (refocus) void nextTick(() => display.value?.focus());
}

defineExpose({ edit });
</script>

<template>
  <div ref="root" class="ds-heading-row" :data-first="first ? '' : undefined" :data-tone="tone !== 'default' ? tone : undefined">
    <DsTitleLine
      v-if="editing"
      v-model="draft"
      class="ds-heading-row__editor"
      :label="editLabel ?? title"
      :error="error"
      select-on-mount
      @commit="save"
      @cancel="stop"
      @update:model-value="error = undefined"
    />
    <template v-else>
      <component :is="as" class="ds-heading-row__title">
        <button
          v-if="editable && tone !== 'muted' && onRename"
          ref="display"
          type="button"
          class="ds-heading-row__text"
          :aria-describedby="editHint ? hintId : undefined"
          @click="edit"
        >
          {{ title }}
        </button>
        <template v-else>{{ title }}</template>
      </component>
      <span v-if="editHint" :id="hintId" hidden>{{ editHint }}</span>
      <div v-if="$slots.actions" class="ds-heading-row__actions">
        <slot name="actions" :edit="edit" />
      </div>
    </template>
  </div>
</template>

<style>
@layer components {
  /* A control-height line below a space-3 top pad, so headings breathe between rows. */
  .ds-heading-row {
    display: flex;
    align-items: center;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    min-height: var(--ds-control-height);
    padding-top: var(--ds-space-3);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  /* One heading line, the same box DsSection gives its side-label title, so the two
     centre on the same line. The bottom padding keeps the text-to-first-row distance
     equal to every other heading's (those centre in the control-height line). */
  .ds-heading-row[data-first] {
    box-sizing: content-box;
    min-height: var(--ds-type-heading-line);
    padding-top: 0;
    padding-bottom: calc((var(--ds-control-height) - var(--ds-space-3) - var(--ds-type-heading-line)) / 2);
  }
  .ds-heading-row__editor {
    flex: 1;
  }
  .ds-heading-row__title {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding-inline: var(--ds-space-2);
    color: var(--ds-text);
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
    overflow-wrap: anywhere;
  }
  .ds-heading-row[data-tone="muted"] .ds-heading-row__title {
    color: var(--ds-text-subtle);
  }
  /* The text itself is the rename control; it reads as plain heading text. */
  .ds-heading-row__text {
    max-width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    overflow-wrap: anywhere;
    cursor: text;
  }
  .ds-heading-row__text:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-heading-row__actions {
    display: flex;
    flex: none;
    align-items: center;
  }
  .ds-heading-row[data-first] .ds-heading-row__actions {
    height: var(--ds-type-heading-line);
  }
}
</style>
