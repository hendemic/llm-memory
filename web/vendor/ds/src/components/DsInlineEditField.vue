<script setup lang="ts">
import { Check, CircleAlert, Pencil, X } from "@lucide/vue";
import { useId } from "reka-ui";
import { nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import DsIconButton from "./DsIconButton.vue";
import DsSpinner from "./DsSpinner.vue";
import DsTextField from "./DsTextField.vue";
import DsTitleLine from "./DsTitleLine.vue";

/**
 * Text that turns into a dense input for a quick rename, with labelled ✓ and ×
 * buttons. Enter saves, Escape cancels (without closing a surrounding dialog or
 * list); entering edit mode focuses the input and selects its text; leaving it returns
 * focus to wherever editing started (e.g. the menu trigger that chose "Rename").
 *
 * The default slot is the display mode and gets `{ edit, value }`, so it can wrap a
 * heading with its own "Rename" trigger. Without it, the value renders as a button
 * that starts editing. Drive the mode with `v-model:editing`, or call `edit()`.
 *
 * Saving: the draft is trimmed; empty drafts can't be saved unless `allow-empty`, and
 * an unchanged draft just closes. `@save` gets the draft and may return `false` (or a
 * promise of it) to stay open — set `error` then, e.g. "That name is taken". While a
 * returned promise is pending the buttons are busy and further saves are ignored.
 * Otherwise the model takes the draft and editing ends. `@draft` reports typing, so
 * the caller can clear a stale `error`.
 *
 * `blur` chooses what losing focus does: `none` (default; only the buttons and keys
 * act), `save` or `cancel`.
 *
 * `appearance="title"` drops the box and the buttons for the document feel: the text
 * is retyped in place as a bare `DsTitleLine` in `titleVariant`'s role (heading by
 * default), flush with the display text it replaces. With no buttons, leaving the line
 * has to do something, so `blur="none"` saves there, and an empty draft cancels
 * (`allow-empty` doesn't apply).
 */
const {
  label,
  placeholder,
  error,
  blur = "none",
  allowEmpty = false,
  editLabel = "Rename",
  saveLabel = "Save",
  cancelLabel = "Cancel",
  savingLabel = "Saving…",
  autofocus = true,
  appearance = "field",
  titleVariant = "heading",
  onSave,
} = defineProps<{
  /** Accessible name of the input ("Store name"). */
  label: string;
  placeholder?: string;
  /** Shown under the input in danger, and marks it invalid. */
  error?: string;
  blur?: "save" | "cancel" | "none";
  allowEmpty?: boolean;
  /** Verb for the default display button's name ("Rename Costco"). */
  editLabel?: string;
  saveLabel?: string;
  cancelLabel?: string;
  savingLabel?: string;
  /** Focus and select the input when editing starts. */
  autofocus?: boolean;
  /** `field`: a boxed input with ✓ and × (default). `title`: a bare `DsTitleLine`. */
  appearance?: "field" | "title";
  /** The title's type role in `appearance="title"`. */
  titleVariant?: "heading" | "subheading";
  /**
   * Declared as a prop (bound with `@save`) so its result can be awaited: `false`
   * keeps the editor open.
   */
  onSave?: (value: string) => void | boolean | Promise<void | boolean>;
}>();

const model = defineModel<string>({ default: "" });
const editing = defineModel<boolean>("editing", { default: false });
const emit = defineEmits<{ cancel: []; draft: [value: string] }>();

defineSlots<{ default?: (props: { edit: () => void; value: string }) => unknown }>();

const draft = ref(model.value);
const pending = ref(false);
const errorId = useId(undefined, "ds-inline-edit-error");
const editor = useTemplateRef<HTMLElement>("editor");
const field = useTemplateRef<InstanceType<typeof DsTextField>>("field");
const root = useTemplateRef<HTMLElement>("root");
let returnTo: HTMLElement | null = null;

function edit() {
  editing.value = true;
}

async function onEditStart() {
  const active = document.activeElement;
  returnTo = active instanceof HTMLElement && active !== document.body ? active : null;
  draft.value = model.value;
  if (!autofocus) return;
  await nextTick();
  field.value?.focus();
  field.value?.select();
}
async function onEditEnd() {
  await nextTick();
  // The opener may have been re-rendered with the display (a heading's kebab); fall back
  // to the display's first control.
  const fallback = root.value?.querySelector<HTMLElement>("button, a[href], input, [tabindex]:not([tabindex='-1'])");
  (returnTo?.isConnected ? returnTo : fallback)?.focus();
  returnTo = null;
}
watch(editing, (next) => (next ? onEditStart() : onEditEnd()));
// Mounted straight into edit mode (e.g. a row that swaps itself for the editor).
onMounted(() => editing.value && onEditStart());

function close() {
  pending.value = false;
  editing.value = false;
}

async function save() {
  if (pending.value) return;
  const value = draft.value.trim();
  if (!value && !allowEmpty) return;
  if (value === model.value) return close();
  await apply(value);
}

/** Hands `value` to `onSave` and, unless it declines, takes it and closes. */
async function apply(value: string): Promise<boolean> {
  const result = onSave?.(value);
  if (result instanceof Promise) {
    pending.value = true;
    try {
      if ((await result) === false) return false;
    } catch {
      // The caller reports failures (via `error`); stay open so the draft isn't lost.
      return false;
    } finally {
      pending.value = false;
    }
  } else if (result === false) return false;
  model.value = value;
  close();
  return true;
}

// The title line trims, cancels when empty and shows its own busy state.
async function commitTitle(value: string): Promise<boolean> {
  if (value === model.value) {
    close();
    return true;
  }
  return apply(value);
}

function cancel() {
  if (pending.value) return;
  draft.value = model.value;
  close();
  emit("cancel");
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === "Enter") {
    event.preventDefault();
    void save();
  } else if (event.key === "Escape") {
    // Only the edit backs out, not the dialog, list or composer around it.
    event.preventDefault();
    event.stopPropagation();
    cancel();
  }
}

function onFocusOut(event: FocusEvent) {
  if (blur === "none" || pending.value) return;
  const next = event.relatedTarget;
  if (next instanceof Node && editor.value?.contains(next)) return;
  if (blur === "save") void save();
  else cancel();
}

function onDraft(value: string) {
  draft.value = value;
  emit("draft", value);
}

defineExpose({ edit, save, cancel });
</script>

<template>
  <div ref="root" class="ds-inline-edit" :data-editing="editing || undefined">
    <DsTitleLine
      v-if="editing && appearance === 'title'"
      :model-value="draft"
      :label="label"
      :placeholder="placeholder"
      :error="error"
      :variant="titleVariant"
      :inset="false"
      :blur="blur === 'cancel' ? 'cancel' : 'commit'"
      :busy-label="savingLabel"
      select-on-mount
      :on-commit="commitTitle"
      @update:model-value="onDraft"
      @cancel="cancel"
    />
    <div v-else-if="editing" ref="editor" class="ds-inline-edit__editor" @keydown="onKeydown" @focusout="onFocusOut">
      <div class="ds-inline-edit__row">
        <DsTextField
          ref="field"
          :model-value="draft"
          class="ds-inline-edit__field"
          size="sm"
          :aria-label="label"
          :placeholder="placeholder"
          :invalid="!!error"
          :aria-describedby="error ? errorId : undefined"
          :aria-busy="pending || undefined"
          @update:model-value="onDraft"
        >
          <template v-if="pending" #trailing><DsSpinner size="sm" :label="savingLabel" /></template>
        </DsTextField>
        <DsIconButton
          size="xs"
          :label="saveLabel"
          :disabled="pending || (!allowEmpty && !draft.trim())"
          @click="save"
        >
          <Check :size="16" :stroke-width="2" />
        </DsIconButton>
        <DsIconButton size="xs" :label="cancelLabel" :disabled="pending" @click="cancel">
          <X :size="16" :stroke-width="2" />
        </DsIconButton>
      </div>
      <p :id="errorId" class="ds-inline-edit__error" aria-live="polite">
        <template v-if="error">
          <CircleAlert class="ds-inline-edit__error-icon" :size="16" :stroke-width="2" aria-hidden="true" />
          <span>{{ error }}</span>
        </template>
      </p>
    </div>
    <slot v-else :edit="edit" :value="model">
      <button
        type="button"
        class="ds-inline-edit__display"
        :aria-label="`${editLabel} ${model}`"
        @click="edit"
      >
        <span class="ds-inline-edit__text">{{ model || placeholder }}</span>
        <Pencil class="ds-inline-edit__pencil" :size="14" :stroke-width="1.75" aria-hidden="true" />
      </button>
    </slot>
  </div>
</template>

<style>
@layer components {
  .ds-inline-edit {
    --_icon: 1rem;
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-inline-edit__row {
    display: flex;
    align-items: center;
    gap: var(--ds-space-1);
  }
  .ds-inline-edit__field {
    flex: 1;
  }
  .ds-inline-edit__error {
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-1);
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-danger);
  }
  .ds-inline-edit__error:not(:empty) {
    margin-top: var(--ds-space-1);
  }
  .ds-inline-edit__error-icon {
    flex: none;
    width: var(--_icon);
    height: var(--_icon);
    margin-top: calc((1lh - var(--_icon)) / 2);
  }

  /* Display: the text itself is the button; the pencil offers the edit on hover and
     keyboard focus (never hover-only). */
  .ds-inline-edit__display {
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-2);
    max-width: 100%;
    padding: 0;
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: text;
  }
  .ds-inline-edit__text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ds-inline-edit__pencil {
    flex: none;
    color: var(--ds-icons);
    opacity: 0;
    transition: opacity var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-inline-edit__display:hover .ds-inline-edit__pencil,
  .ds-inline-edit__display:focus-visible .ds-inline-edit__pencil {
    opacity: 1;
  }
  @media (hover: none) {
    .ds-inline-edit__pencil {
      opacity: 1;
    }
  }
  .ds-inline-edit__display:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-inline-edit__pencil {
      transition: none;
    }
  }
}
</style>
