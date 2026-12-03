<script setup lang="ts">
import { DsButton, DsFormField, DsIconButton, DsTextArea } from "@hendemic/ds";
import { Check, X } from "@lucide/vue";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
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

const dirty = computed(() => !!edit && edit.draft !== edit.base);
const error = computed(() => edit?.error || (edit && !edit.draft.trim() ? EMPTY_TEXT : ""));

const root = useTemplateRef<HTMLElement>("root");
const display = useTemplateRef<HTMLElement>("display");
const area = useTemplateRef<{ $el: HTMLTextAreaElement }>("area");

// Where in the text a click landed, so the editor opens with the caret there.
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
  if (!node || offset === undefined || node.nodeType !== Node.TEXT_NODE || !display.value?.contains(node)) return undefined;
  return offset;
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
      <p
        ref="display"
        :class="['memory-text__content', long && !expanded && 'memory-text__content--clamped', editHint && 'memory-text__content--editable']"
        @click="emit('text-click', $event, caretAt($event))"
        @dblclick="emit('text-dblclick', $event, caretAt($event))"
      >{{ memory.content }}</p>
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
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: var(--ds-type-body-leading);
}

.memory-text__content--clamped {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  overflow: hidden;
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
</style>
