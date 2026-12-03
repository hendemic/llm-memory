<script setup lang="ts">
import { DsButton, DsFormField, DsIconButton, DsTextArea } from "@hendemic/ds";
import { Check, X } from "@lucide/vue";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { renderMarkdown, sourceOffset } from "../markdown";
import { EMPTY_TEXT, type TextEdit } from "../textEdits";
import type { Memory } from "../types";

const {
  memory,
  edit,
  clamp = true,
  editHint = false,
  focusCaret,
} = defineProps<{
  memory: Memory;
  /** Present while the text is being edited. */
  edit?: TextEdit;
  /** Clamp long text behind "Show more". */
  clamp?: boolean;
  /** Clicking the text edits it here, so show a text cursor. */
  editHint?: boolean;
  /** Set to focus the editor: a caret offset, or null for the end. */
  focusCaret?: number | null;
}>();
const emit = defineEmits<{
  "text-click": [event: MouseEvent, caret: number | undefined];
  "text-dblclick": [event: MouseEvent, caret: number | undefined];
  draft: [value: string];
  save: [];
  discard: [];
  focused: [];
}>();

// Long memories are clamped so the list stays scannable; the full text is one click away.
const CLAMP_CHARS = 420;
const expanded = ref(false);
const long = computed(() => clamp && (memory.content.length > CLAMP_CHARS || memory.content.split("\n").length > 6));
const html = computed(() => renderMarkdown(memory.content));

const dirty = computed(() => !!edit && edit.draft !== edit.base);
const error = computed(() => edit?.error || (edit && !edit.draft.trim() ? EMPTY_TEXT : ""));

const root = useTemplateRef<HTMLElement>("root");
const display = useTemplateRef<HTMLElement>("display");
const area = useTemplateRef<{ $el: HTMLTextAreaElement }>("area");

// Where in the Markdown source a click on the rendered text landed, so the editor opens with the caret there.
type CaretDoc = Document & {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
};
function caretAt(event: MouseEvent): number | undefined {
  const doc = document as CaretDoc;
  let node: Node | undefined;
  let offset: number | undefined;
  if (doc.caretPositionFromPoint) {
    const position = doc.caretPositionFromPoint(event.clientX, event.clientY);
    node = position?.offsetNode;
    offset = position?.offset;
  } else if (doc.caretRangeFromPoint) {
    const range = doc.caretRangeFromPoint(event.clientX, event.clientY);
    node = range?.startContainer;
    offset = range?.startOffset;
  }
  if (!node || offset === undefined || !display.value) return undefined;
  return sourceOffset(memory.content, display.value, node, offset);
}

watch(
  () => [focusCaret, !!edit] as const,
  async ([caret, editing]) => {
    if (caret === undefined || !editing) return;
    await nextTick();
    const el = area.value?.$el;
    if (!el) return;
    el.focus();
    const at = caret ?? el.value.length;
    el.setSelectionRange(at, at);
    emit("focused");
  },
  { immediate: true },
);

// A click on a link follows the link; it isn't a request to edit.
const onLink = (event: MouseEvent) => event.target instanceof Element && !!event.target.closest("a");

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === "Escape") {
    // Backs out of the edit only, not the selection or a surrounding sheet.
    event.preventDefault();
    event.stopPropagation();
    emit("discard");
  } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    emit("save");
  }
}

// An untouched editor closes when focus leaves it; one with changes stays until saved or discarded.
function onFocusOut(event: FocusEvent) {
  if (!edit || edit.saving || dirty.value) return;
  const next = event.relatedTarget;
  if (next instanceof Node && root.value?.contains(next)) return;
  emit("discard");
}
</script>

<template>
  <div ref="root" class="memory-text">
    <div v-if="edit" class="memory-text__editor" @keydown="onKeydown" @focusout="onFocusOut">
      <DsFormField
        label="Memory text"
        hide-label
        :error="error"
        :status="edit.saving ? 'Saving…' : ''"
        status-tone="checking"
      >
        <DsTextArea
          ref="area"
          :model-value="edit.draft"
          :rows="2"
          :max-rows="16"
          :readonly="edit.saving"
          :aria-busy="edit.saving || undefined"
          maxlength="20000"
          @update:model-value="emit('draft', $event)"
        />
      </DsFormField>
      <div v-if="dirty || edit.saving" class="memory-text__actions">
        <DsIconButton size="xs" label="Save changes" :disabled="edit.saving || !edit.draft.trim()" @click="emit('save')">
          <Check :size="16" :stroke-width="2" />
        </DsIconButton>
        <DsIconButton size="xs" label="Discard changes" :disabled="edit.saving" @click="emit('discard')">
          <X :size="16" :stroke-width="2" />
        </DsIconButton>
      </div>
    </div>
    <template v-else>
      <!-- Safe as HTML: rendered with raw HTML off, see markdown.ts. -->
      <div
        ref="display"
        :class="['memory-text__content', 'markdown', long && !expanded && 'memory-text__content--clamped', editHint && 'memory-text__content--editable']"
        @click="onLink($event) || emit('text-click', $event, caretAt($event))"
        @dblclick="onLink($event) || emit('text-dblclick', $event, caretAt($event))"
        v-html="html"
      />
      <DsButton v-if="long" variant="link" size="sm" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? "Show less" : "Show more" }}
      </DsButton>
    </template>
  </div>
</template>

<style>
.memory-text {
  display: grid;
  gap: var(--ds-space-1);
  justify-items: start;
  min-width: 0;
}

.memory-text__content {
  justify-self: stretch;
  min-width: 0;
}

/* Long memories show their first few lines, fading out. */
.memory-text__content--clamped {
  max-height: calc(4.5em * var(--ds-type-body-leading));
  overflow: hidden;
  mask-image: linear-gradient(to bottom, black calc(100% - 1.5em), transparent);
}

.memory-text__content--editable {
  cursor: text;
}

/* The field takes the width; ✓ and × sit at its top right. */
.memory-text__editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--ds-space-1);
  justify-self: stretch;
}

.memory-text__actions {
  display: flex;
  gap: var(--ds-space-1);
  padding-top: var(--ds-space-2);
}

/* Rendered Markdown: type and spacing from the system's tokens. */
.markdown {
  overflow-wrap: anywhere;
  line-height: var(--ds-type-body-leading);
}

.markdown :where(p, ul, ol, pre, blockquote, table, hr, h1, h2, h3, h4, h5, h6) {
  margin: 0;
}

.markdown :where(* + p, * + ul, * + ol, * + pre, * + blockquote, * + table, * + hr) {
  margin-top: var(--ds-space-2);
}

.markdown :where(* + h1, * + h2, * + h3, * + h4, * + h5, * + h6) {
  margin-top: var(--ds-space-3);
}

.markdown :where(h1, h2) {
  font-size: var(--ds-type-heading-size);
  font-weight: var(--ds-type-heading-weight);
  line-height: var(--ds-type-heading-leading);
}

.markdown :where(h3, h4, h5, h6) {
  font-size: var(--ds-type-subheading-size);
  font-weight: var(--ds-type-subheading-weight);
  line-height: var(--ds-type-subheading-leading);
}

.markdown :where(ul, ol) {
  padding-inline-start: var(--ds-space-5);
}

.markdown :where(li > ul, li > ol, li + li) {
  margin-top: var(--ds-space-1);
}

.markdown a {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 0.15em;
  cursor: pointer;
}

.markdown a:focus-visible {
  outline: var(--ds-ring-width) solid var(--ds-focus-ring);
  outline-offset: var(--ds-ring-offset);
}

.markdown code {
  font-family: var(--ds-font-mono);
  font-size: var(--ds-type-secondary-size);
}

.markdown :not(pre) > code {
  padding: 0 var(--ds-space-1);
  border-radius: var(--ds-space-1);
  background: var(--ds-surface);
}

.markdown pre {
  padding: var(--ds-space-2) var(--ds-space-3);
  border: 1px solid var(--ds-border-strong);
  border-radius: var(--ds-space-2);
  overflow-x: auto;
  overflow-wrap: normal;
}

.markdown blockquote {
  padding-inline-start: var(--ds-space-3);
  border-inline-start: 2px solid var(--ds-border-strong);
  color: var(--ds-text-muted);
}

.markdown hr {
  border: 0;
  border-top: 1px solid var(--ds-border-strong);
}

.markdown table {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: var(--ds-type-secondary-size);
}

.markdown :where(th, td) {
  padding: var(--ds-space-1) var(--ds-space-2);
  border: 1px solid var(--ds-border-strong);
  text-align: start;
}

.markdown th {
  font-weight: var(--ds-type-subheading-weight);
}
</style>
