<script setup lang="ts">
import { CircleAlert, Plus } from "@lucide/vue";
import { useId } from "reka-ui";
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from "vue";
import DsButton from "./DsButton.vue";

/**
 * A collapsed "+ Add item" trigger that expands in place into a row of fields with
 * submit and cancel ("+ Add grocer", "Save week as template").
 *
 * `appearance` picks what the collapsed trigger looks like:
 * - `heading` (default): ghost text in the heading role (no underline), so it reads as
 *   the next group's heading. `tone="muted"` dims it to match a system group's muted
 *   heading (e.g. `DsSection heading-tone="muted"`, "Unassigned").
 * - `row`: a ghost `DsChecklistRow` — same height, inset and label column, with a "+"
 *   where the checkbox sits, dimmed — for adding to a checklist from its end.
 * Fields and buttons are the normal (md) size, like every other form; `size="sm"` is
 * for a composer inside a dense row.
 *
 * Put the fields in the default slot; it gets `{ submit, close }` so a field can submit
 * on its own (e.g. a combobox's `@submit`). The row is a `<form>`, so Enter in a plain
 * input submits. Opening focuses the first field; Escape — and, unless
 * `close-on-outside` is off, a click outside — closes it and returns focus to the link.
 * Portaled layers opened from inside (a select's list, a menu) don't count as outside.
 *
 * `@submit` may return `false` (or a promise of it) when it didn't go through; show
 * why in `error`. While a returned promise or the `pending` prop is active, the submit
 * button is busy and further submits are ignored, so a double press can't add twice.
 * After a successful submit the composer closes — or, in `batch` mode, stays open and
 * refocuses the first field for the next entry. It doesn't own the field values: clear
 * them in your submit handler.
 *
 * The `help` slot adds a muted line under the row.
 *
 * For the trigger alone, opening something other than this form (a `DsTitleLine` typed
 * in place, say), use `DsAddLine`: the same trigger, sharing this one's styles.
 */
const {
  triggerLabel,
  appearance = "heading",
  tone = "default",
  submitLabel = "Add",
  cancelLabel = "Cancel",
  size = "md",
  batch = false,
  pending = false,
  submitDisabled = false,
  error,
  closeOnOutside = true,
  onSubmit,
} = defineProps<{
  /** The collapsed trigger's text ("Add item"). */
  triggerLabel: string;
  /** How the collapsed trigger reads: a heading (default) or a ghost checklist row. */
  appearance?: "heading" | "row";
  /** `muted` dims a heading trigger to a system group's muted heading. */
  tone?: "default" | "muted";
  submitLabel?: string;
  cancelLabel?: string;
  /** Button size; match the fields in the row (md by default, like other forms). */
  size?: "sm" | "md";
  /** Stay open after each submit for rapid entry. */
  batch?: boolean;
  /** The caller's own busy flag (e.g. a mutation in flight). */
  pending?: boolean;
  submitDisabled?: boolean;
  error?: string;
  closeOnOutside?: boolean;
  /** Declared as a prop (bound with `@submit`) so its result can be awaited. */
  onSubmit?: () => void | boolean | Promise<void | boolean>;
}>();

const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{ close: [] }>();

defineSlots<{
  default?: (props: { submit: () => Promise<void>; close: () => void }) => unknown;
  help?: () => unknown;
}>();

const working = ref(false);
const busy = computed(() => pending || working.value);
const root = useTemplateRef<HTMLElement>("root");
const trigger = useTemplateRef<{ $el: HTMLElement }>("trigger");
const fields = useTemplateRef<HTMLElement>("fields");
const errorId = useId(undefined, "ds-composer-error");
const helpId = useId(undefined, "ds-composer-help");

function focusFirstField() {
  const first = fields.value?.querySelector<HTMLElement>(
    "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex='-1'])",
  );
  first?.focus();
}

watch(open, async (next) => {
  await nextTick();
  if (next) focusFirstField();
});

function close() {
  if (!open.value) return;
  open.value = false;
  emit("close");
  void nextTick(() => trigger.value?.$el.focus());
}

// Wait out the caller's `pending` too, so success is judged once the work is done.
function settled() {
  if (!pending) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const stop = watch(
      () => pending,
      (p) => {
        if (p) return;
        stop();
        resolve();
      },
    );
  });
}

async function submit() {
  if (busy.value || submitDisabled) return;
  working.value = true;
  try {
    const result = await onSubmit?.();
    await nextTick();
    await settled();
    if (result === false || error) return;
  } catch {
    // The caller reports failures through `error`; keep the entry for another try.
    return;
  } finally {
    working.value = false;
  }
  if (batch) {
    await nextTick();
    focusFirstField();
  } else {
    close();
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

// Outside clicks close it, except in layers that are portaled out of it (a select's
// list, a kebab menu): those are later layers that don't contain this composer.
function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target;
  if (!(target instanceof Element) || root.value?.contains(target)) return;
  const layer = target.closest("[data-dismissable-layer]");
  if (layer && root.value && !layer.contains(root.value)) return;
  close();
}
watch(
  () => open.value && closeOnOutside,
  (listen) => {
    if (listen) document.addEventListener("pointerdown", onDocumentPointerDown);
    else document.removeEventListener("pointerdown", onDocumentPointerDown);
  },
  { immediate: true },
);
onBeforeUnmount(() => document.removeEventListener("pointerdown", onDocumentPointerDown));

defineExpose({ open: () => (open.value = true), close, submit });
</script>

<template>
  <div ref="root" class="ds-composer" :data-open="open || undefined">
    <DsButton
      v-if="!open"
      ref="trigger"
      variant="ghost"
      :class="['ds-composer__trigger', `ds-composer__trigger--${appearance}`]"
      :flush="appearance === 'heading'"
      :data-tone="appearance === 'heading' && tone === 'muted' ? 'muted' : undefined"
      @click="open = true"
    >
      <template #icon><Plus :size="appearance === 'row' ? 20 : 18" :stroke-width="appearance === 'row' ? 1.75 : 2" /></template>
      {{ triggerLabel }}
    </DsButton>
    <form
      v-else
      class="ds-composer__form"
      :aria-describedby="[error ? errorId : '', $slots.help ? helpId : ''].filter(Boolean).join(' ') || undefined"
      novalidate
      @submit.prevent="submit"
      @keydown="onKeydown"
    >
      <div class="ds-composer__row">
        <div ref="fields" class="ds-composer__fields">
          <slot :submit="submit" :close="close" />
        </div>
        <div class="ds-composer__actions">
          <DsButton type="submit" variant="primary" :size="size" :loading="busy" :disabled="submitDisabled">
            {{ submitLabel }}
          </DsButton>
          <DsButton variant="ghost" :size="size" :disabled="busy" @click="close">{{ cancelLabel }}</DsButton>
        </div>
      </div>
      <p :id="errorId" class="ds-composer__error" aria-live="polite">
        <template v-if="error">
          <CircleAlert class="ds-composer__error-icon" :size="16" :stroke-width="2" aria-hidden="true" />
          <span>{{ error }}</span>
        </template>
      </p>
      <p v-if="$slots.help" :id="helpId" class="ds-composer__help"><slot name="help" /></p>
    </form>
  </div>
</template>

<style>
@layer components {
  .ds-composer {
    --_icon: 1rem;
    min-width: 0;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  /* The trigger's appearances live in add-line.css, shared with DsAddLine. */

  .ds-composer__form {
    display: flex;
    flex-direction: column;
    margin: 0;
  }
  /* Top-aligned: an inline list opening under a field grows that field's column, and
     the buttons mustn't slide down beneath the pointer. */
  .ds-composer__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--ds-space-2);
  }
  /* Normal-size fields need room: below ~24rem the buttons wrap under them rather than
     squeezing the first field. */
  .ds-composer__fields {
    display: flex;
    flex: 1 1 24rem;
    align-items: flex-start;
    gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-composer__actions {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-1);
  }
  .ds-composer__error,
  .ds-composer__help {
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-1);
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
  }
  .ds-composer__error {
    color: var(--ds-danger);
  }
  .ds-composer__error:not(:empty),
  .ds-composer__help {
    margin-top: var(--ds-space-2);
  }
  .ds-composer__help {
    color: var(--ds-text-muted);
  }
  .ds-composer__error-icon {
    flex: none;
    width: var(--_icon);
    height: var(--_icon);
    margin-top: calc((1lh - var(--_icon)) / 2);
  }
}
</style>
<style src="./add-line.css"></style>
