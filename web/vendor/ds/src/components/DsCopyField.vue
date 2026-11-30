<script setup lang="ts">
import { Check, Copy } from "@lucide/vue";
import { nextTick, onBeforeUnmount, ref, useTemplateRef } from "vue";
import DsButton from "./DsButton.vue";
import DsTextField from "./DsTextField.vue";

/**
 * A read-only value to copy (a connector URL, an invite code): the text field's
 * read-only chrome in monospace, with a Copy button nested in its end.
 *
 * Copying swaps the button to "Copied" for 1.5s (another click restarts the timer),
 * announced through a polite live region. If the clipboard is unavailable or refuses,
 * the field's text is selected instead, so it can be copied by hand — there's no error
 * to dismiss. Focusing the field selects it too. The button is disabled while `value`
 * is empty.
 *
 * Label it with `DsFormField` (or `aria-label`).
 */
defineOptions({ inheritAttrs: false });

const {
  value,
  size = "md",
  copyLabel = "Copy",
  copiedLabel = "Copied",
  id,
} = defineProps<{
  value: string;
  size?: "md" | "sm";
  copyLabel?: string;
  copiedLabel?: string;
  id?: string;
}>();

const emit = defineEmits<{ copy: [value: string] }>();

// How long the "Copied" confirmation stays (the app-wide copy-feedback timing).
const COPIED_MS = 1500;

const copied = ref(false);
const announcement = ref("");
let timer: number | undefined;
const field = useTemplateRef<InstanceType<typeof DsTextField>>("field");

function selectText() {
  field.value?.focus();
  field.value?.select();
}

async function copy() {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    selectText();
    return;
  }
  emit("copy", value);
  copied.value = true;
  // Clear first so a repeat click is announced again.
  announcement.value = "";
  await nextTick();
  announcement.value = copiedLabel;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    copied.value = false;
    announcement.value = "";
  }, COPIED_MS);
}

onBeforeUnmount(() => window.clearTimeout(timer));
</script>

<template>
  <div :class="['ds-copy-field', $attrs.class]" :style="$attrs.style as string">
    <DsTextField
      ref="field"
      v-bind="{ ...$attrs, class: undefined, style: undefined }"
      :id="id"
      :model-value="value"
      class="ds-copy-field__field"
      :size="size"
      readonly
      spellcheck="false"
      @focus="field?.select()"
    >
      <template #trailing>
        <DsButton
          class="ds-field-action ds-copy-field__button"
          variant="ghost"
          :size="size === 'sm' ? 'xs' : 'sm'"
          :disabled="!value"
          :data-copied="copied || undefined"
          @click="copy"
        >
          <template #icon>
            <Check v-if="copied" class="ds-copy-field__check" :size="16" :stroke-width="2" />
            <Copy v-else :size="16" :stroke-width="1.75" />
          </template>
          {{ copied ? copiedLabel : copyLabel }}
        </DsButton>
      </template>
    </DsTextField>
    <span class="ds-copy-field__live" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style>
@layer components {
  .ds-copy-field {
    min-width: 0;
  }
  .ds-copy-field__field .ds-text-field__input {
    font-family: var(--ds-font-mono);
  }
  /* A labelled button, not a square icon: wider than the field's default nested action,
     same height and inset. The min-width keeps "Copy" → "Copied" from nudging the text. */
  .ds-text-field .ds-field-action.ds-copy-field__button {
    --_label-min: 5.5rem;
    width: auto;
    min-width: var(--_label-min);
    padding: 0 var(--ds-space-3);
  }
  /* Copying worked: an outcome, so the check takes success (the text stays neutral). */
  .ds-copy-field__check {
    color: var(--ds-success);
  }
  .ds-copy-field__live {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
