<script lang="ts">
/** One value `DsTitleLine` offers under the line. */
export interface DsTitleSuggestion {
  value: string;
  label: string;
}
</script>

<script setup lang="ts">
import { CircleAlert } from "@lucide/vue";
import { useId } from "reka-ui";
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import DsSpinner from "./DsSpinner.vue";

/**
 * A title being typed in place, the way you'd type a heading into a document: a bare
 * line of text in a heading role over a hairline, with no field box and no buttons.
 * Enter commits, Escape cancels, and leaving the line commits or cancels (`blur`).
 * For creating or renaming something inline: a list heading, a group's name. The
 * boxed `DsInlineEditField` (with ✓ and ×) is for settings and forms.
 *
 * With `suggestions` it's also a bare-title combobox: existing values show under the
 * line as an inline listbox, arrows move through them and Enter or a click picks one.
 * The caller filters the list (e.g. against the typed text, exposed through
 * `v-model`); the line only presents it. Use `DsCombobox` when the value is picked in
 * a form field rather than typed as a title.
 *
 * The line doesn't own an open state: mount it where the title goes and unmount it
 * from `onCommit` / `onPick` / `cancel`. It focuses itself on mount. `onCommit` and
 * `onPick` may return `false` (or a promise of it) to stay open, with `error` saying
 * why; while a returned promise is pending the line is busy and ignores input.
 *
 * `inset` (default) lines the text up with a list row's content, for a title among
 * rows; turn it off for a title that sits flush, like a section heading in its own
 * column. Suggestions and the error line follow the same edge.
 *
 * Escape doesn't reach a surrounding list selection, dialog or list (it's consumed),
 * and the line is marked `data-ds-selection-keep`, so clicking in it doesn't clear a
 * selection.
 */
const {
  label,
  placeholder,
  variant = "subheading",
  error,
  blur = "commit",
  suggestions,
  suggestionsLabel,
  busyLabel,
  selectOnMount = false,
  inset = true,
  onCommit,
  onPick,
} = defineProps<{
  /** Accessible name of the input ("Heading name"). */
  label: string;
  placeholder?: string;
  /** The type role the title is set in, matching what it becomes. */
  variant?: "heading" | "subheading";
  /** Shown under the line in danger, and marks it invalid. */
  error?: string;
  /** What leaving the line does when it has text. Empty always cancels. */
  blur?: "commit" | "cancel";
  /** Existing values to offer under the line. Leave unset for a plain title. */
  suggestions?: readonly DsTitleSuggestion[];
  /** Accessible name of the suggestions list. */
  suggestionsLabel?: string;
  /** Announced while a commit or pick is in flight ("Saving…"). */
  busyLabel?: string;
  /** Select the starting text on mount (a rename), rather than placing the caret at its end. */
  selectOnMount?: boolean;
  /** Inset the text like a list row's (default), or sit flush for a title in its own column. */
  inset?: boolean;
  /**
   * The typed title, trimmed and non-empty. Return `false` to stay open. Declared as a
   * prop (bound with `@commit`) so its result can be awaited.
   */
  onCommit?: (text: string) => void | boolean | Promise<void | boolean>;
  /** A suggestion's `value`. Return `false` to stay open. Bound with `@pick`. */
  onPick?: (value: string) => void | boolean | Promise<void | boolean>;
}>();

const text = defineModel<string>({ default: "" });

const emit = defineEmits<{
  /** Escape, or leaving the line empty (or with `blur="cancel"`). */
  cancel: [];
}>();

const uid = useId(undefined, "ds-title-line");
const listId = `${uid}-suggestions`;
const errorId = `${uid}-error`;
const optionId = (i: number) => `${uid}-option-${i}`;

const input = useTemplateRef<HTMLInputElement>("input");
const root = useTemplateRef<HTMLElement>("root");
const pending = ref(false);
// Set once the line has committed, picked or cancelled: its unmount may still fire a
// blur, which mustn't act a second time.
const done = ref(false);
const focused = ref(false);
const activeIndex = ref(-1);

const hasSuggestions = computed(() => suggestions !== undefined);
const expanded = computed(() => focused.value && (suggestions?.length ?? 0) > 0);

watch(
  () => suggestions,
  () => {
    activeIndex.value = -1;
  },
);

onMounted(() => {
  const el = input.value;
  if (!el) return;
  el.focus();
  if (selectOnMount) el.select();
  else el.setSelectionRange(el.value.length, el.value.length);
});

async function settle(result: void | boolean | Promise<void | boolean>): Promise<void> {
  if (!(result instanceof Promise)) {
    if (result !== false) done.value = true;
    return;
  }
  pending.value = true;
  try {
    if ((await result) !== false) done.value = true;
  } catch {
    // The caller reports failures through `error`; keep the text for another try.
  } finally {
    pending.value = false;
  }
}

async function commit() {
  if (pending.value || done.value) return;
  const value = text.value.trim();
  if (!value) return cancel();
  await settle(onCommit?.(value));
}

async function pick(index: number) {
  if (pending.value || done.value) return;
  const option = suggestions?.[index];
  if (!option) return;
  await settle(onPick?.(option.value));
}

function cancel() {
  if (pending.value || done.value) return;
  done.value = true;
  emit("cancel");
}

function move(delta: 1 | -1) {
  const count = suggestions?.length ?? 0;
  if (!count) return;
  const next = activeIndex.value + delta;
  activeIndex.value = next < -1 ? count - 1 : next >= count ? -1 : next;
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  switch (event.key) {
    case "Enter":
      event.preventDefault();
      if (expanded.value && activeIndex.value !== -1) void pick(activeIndex.value);
      else void commit();
      return;
    case "Escape":
      // Only the title backs out, not a selection, dialog or list around it.
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    case "ArrowDown":
    case "ArrowUp":
      if (!expanded.value) return;
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
  }
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget;
  if (next instanceof Node && root.value?.contains(next)) return;
  focused.value = false;
  if (pending.value || done.value) return;
  if (blur === "commit" && text.value.trim()) void commit();
  else cancel();
}
</script>

<template>
  <div
    ref="root"
    class="ds-title-line"
    :data-variant="variant"
    :data-inset="inset ? '' : undefined"
    :data-invalid="error ? '' : undefined"
    data-ds-selection-keep
    @focusout="onFocusOut"
  >
    <div class="ds-title-line__line">
      <input
        ref="input"
        v-model="text"
        class="ds-title-line__input"
        type="text"
        autocomplete="off"
        enterkeyhint="done"
        :aria-label="label"
        :placeholder="placeholder"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        :aria-busy="pending || undefined"
        :readonly="pending"
        :role="hasSuggestions ? 'combobox' : undefined"
        :aria-autocomplete="hasSuggestions ? 'list' : undefined"
        :aria-expanded="hasSuggestions ? expanded : undefined"
        :aria-controls="hasSuggestions ? listId : undefined"
        :aria-activedescendant="expanded && activeIndex !== -1 ? optionId(activeIndex) : undefined"
        @focus="focused = true"
        @keydown="onKeydown"
      />
      <DsSpinner v-if="pending" size="sm" :label="busyLabel" />
    </div>

    <ul
      v-if="hasSuggestions"
      v-show="expanded"
      :id="listId"
      class="ds-title-line__options"
      role="listbox"
      :aria-label="suggestionsLabel"
    >
      <li
        v-for="(option, i) in suggestions"
        :id="optionId(i)"
        :key="option.value"
        class="ds-title-line__option"
        role="option"
        :aria-selected="i === activeIndex"
        :data-highlighted="i === activeIndex ? '' : undefined"
        @mousedown.prevent
        @click="pick(i)"
      >
        {{ option.label }}
      </li>
    </ul>

    <p :id="errorId" class="ds-title-line__error" aria-live="polite">
      <template v-if="error">
        <CircleAlert class="ds-title-line__error-icon" :size="16" :stroke-width="2" aria-hidden="true" />
        <span>{{ error }}</span>
      </template>
    </p>
  </div>
</template>

<style>
@layer components {
  .ds-title-line {
    /* Text inset: a list row's content edge, or flush. */
    --_inset: var(--ds-space-2);
    /* The hairline under the text; it thickens on focus (the field's emphasis, not
       coral: see color.md), and the padding gives back the difference so the text
       doesn't move. */
    --_edge: 1px;
    --_icon: 1rem;
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-title-line:not([data-inset]) {
    --_inset: 0px;
  }
  .ds-title-line__line {
    display: flex;
    align-items: center;
    gap: var(--ds-space-2);
    padding-inline: var(--_inset);
    padding-bottom: calc(var(--ds-ring-width) - var(--_edge));
    border-bottom: var(--_edge) solid var(--ds-border-strong);
    transition: border-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-title-line__line:focus-within {
    --_edge: var(--ds-ring-width);
    border-bottom-color: var(--ds-border-focus);
  }
  .ds-title-line[data-invalid] .ds-title-line__line {
    border-bottom-color: var(--ds-danger);
  }
  .ds-title-line__input {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: var(--ds-space-1) 0;
    border: 0;
    background: transparent;
    color: var(--ds-text);
    caret-color: var(--ds-border-focus);
    font-family: inherit;
    font-size: var(--ds-type-subheading-size);
    line-height: var(--ds-type-subheading-leading);
    font-weight: var(--ds-type-subheading-weight);
    outline: none;
  }
  .ds-title-line[data-variant="heading"] .ds-title-line__input {
    font-size: var(--ds-type-heading-size);
    line-height: var(--ds-type-heading-leading);
    font-weight: var(--ds-type-heading-weight);
  }
  .ds-title-line__input::placeholder {
    color: var(--ds-text-subtle);
    opacity: 1;
  }

  .ds-title-line__options {
    display: flex;
    flex-direction: column;
    margin: var(--ds-space-1) 0 0;
    padding: var(--ds-space-1) 0;
    list-style: none;
  }
  /* The option text lines up with the title's text either way. */
  .ds-title-line__option {
    padding: var(--ds-space-1) var(--ds-space-2);
    margin-inline: calc(var(--_inset) - var(--ds-space-2));
    border-radius: var(--ds-radius-container);
    color: var(--ds-text);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    font-weight: var(--ds-type-body-weight);
    cursor: pointer;
  }
  .ds-title-line__option[data-highlighted] {
    background: var(--ds-surface-hover);
  }
  @media (hover: hover) {
    .ds-title-line__option:hover {
      background: var(--ds-surface-hover);
    }
  }

  .ds-title-line__error {
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-1);
    margin: 0;
    padding-inline: var(--_inset);
    color: var(--ds-danger);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
  }
  .ds-title-line__error:not(:empty) {
    margin-top: var(--ds-space-1);
  }
  .ds-title-line__error-icon {
    flex: none;
    width: var(--_icon);
    height: var(--_icon);
    margin-top: calc((1lh - var(--_icon)) / 2);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-title-line__line {
      transition: none;
    }
  }
}
</style>
