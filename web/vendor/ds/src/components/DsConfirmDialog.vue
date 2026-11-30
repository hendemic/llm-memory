<script setup lang="ts">
import {
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "reka-ui";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { usePortalScheme } from "../composables/usePortalScheme";
import DsButton from "./DsButton.vue";
import DsFormField from "./DsFormField.vue";
import DsSkeleton from "./DsSkeleton.vue";
import DsTextField from "./DsTextField.vue";
import "../styles/dialog.css";

/**
 * Confirmation (reka AlertDialog, so it's announced as an alert dialog and focus
 * starts on Cancel). The body slot holds anything extra, such as an impact list.
 *
 * **Always a centred modal, on phones too.** It's short, it interrupts on purpose, and
 * a centred alert is the platform convention; a bottom sheet would also sit under the
 * keyboard when `require-text` is focused. On narrow screens the two buttons share the
 * width equally.
 *
 * Flow: the parent owns `v-model:open`. Cancel, Escape and a backdrop click all close it
 * and emit `cancel`. Confirm only emits `confirm`: close it yourself when the work is
 * done, and pass `pending` meanwhile (the confirm button spins, both are disabled, and
 * the dialog can't be dismissed).
 *
 * - `tone="destructive"` makes the confirm button the solid danger fill. This is the one
 *   place `DsButton variant="destructive-solid"` belongs.
 * - `require-text`: type-to-confirm. Confirm stays disabled until the trimmed input
 *   matches exactly (case-sensitive). `require-text-placeholder` shows a placeholder in
 *   the input; it defaults to `require-text` itself. Focus starts in the input.
 * - `loading`: opened before a pre-flight check has finished. The body shows a
 *   placeholder and confirm is disabled until you clear it.
 * - `blocked`: the action can't be taken at all right now (not just pending input), so
 *   the confirm button is hidden rather than shown disabled. Explain why in the body
 *   and leave only Cancel to dismiss.
 */
defineOptions({ inheritAttrs: false });

const {
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  pending = false,
  confirmDisabled = false,
  requireText,
  requireTextLabel,
  requireTextPlaceholder,
  loading = false,
  blocked = false,
} = defineProps<{
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "destructive";
  pending?: boolean;
  confirmDisabled?: boolean;
  requireText?: string;
  /** Label for the type-to-confirm input. Defaults to `Type "<text>" to confirm`. */
  requireTextLabel?: string;
  /** Placeholder for the type-to-confirm input. Defaults to `requireText` itself. */
  requireTextPlaceholder?: string;
  loading?: boolean;
  /** The action can't be taken right now: hides the confirm button instead of disabling it. */
  blocked?: boolean;
}>();

const emit = defineEmits<{ confirm: []; cancel: [] }>();
defineSlots<{ trigger?: () => unknown; default?: () => unknown }>();

const open = defineModel<boolean>("open", { default: false });

const typed = ref("");
watch(open, (next) => next && (typed.value = ""));

const fieldLabel = computed(() => requireTextLabel ?? `Type "${requireText}" to confirm`);
const fieldPlaceholder = computed(() => requireTextPlaceholder ?? requireText);
const matches = computed(() => !requireText || typed.value.trim() === requireText);
const canConfirm = computed(() => !blocked && !confirmDisabled && !loading && matches.value);

function requestCancel() {
  if (pending) return;
  open.value = false;
  emit("cancel");
}
function onOpenChange(next: boolean) {
  if (next) open.value = true;
  else requestCancel();
}
function confirm() {
  if (canConfirm.value && !pending) emit("confirm");
}

function onEscapeKeyDown(event: KeyboardEvent) {
  if (pending) event.preventDefault();
}

const input = useTemplateRef<InstanceType<typeof DsTextField>>("input");
// AlertDialog focuses Cancel on the next tick regardless of preventDefault, so the
// input takes focus one tick after that.
async function onOpenAutoFocus(event: Event) {
  if (!requireText) return;
  event.preventDefault();
  await nextTick();
  await nextTick();
  input.value?.input?.focus({ preventScroll: true });
}

const anchor = useTemplateRef<HTMLElement>("anchor");
const scheme = usePortalScheme(anchor, open);
</script>

<template>
  <AlertDialogRoot :open="open" @update:open="onOpenChange">
    <AlertDialogTrigger v-if="$slots.trigger" as-child><slot name="trigger" /></AlertDialogTrigger>
    <span ref="anchor" hidden />
    <AlertDialogPortal>
      <!-- AlertDialog ignores outside clicks by design; a backdrop tap here means cancel. -->
      <AlertDialogOverlay class="ds-dialog-scrim" :data-theme="scheme" @click="requestCancel" />
      <AlertDialogContent
        v-bind="{ ...(description ? {} : { 'aria-describedby': undefined }), ...$attrs }"
        class="ds-dialog ds-dialog--modal ds-dialog--sm ds-confirm"
        :data-theme="scheme"
        :data-tone="tone"
        @escape-key-down="onEscapeKeyDown"
        @open-auto-focus="onOpenAutoFocus"
      >
        <header class="ds-dialog__header">
          <div class="ds-dialog__heading">
            <AlertDialogTitle class="ds-dialog__title">{{ title }}</AlertDialogTitle>
            <AlertDialogDescription v-if="description" class="ds-dialog__description">
              {{ description }}
            </AlertDialogDescription>
          </div>
        </header>

        <div v-if="loading" class="ds-dialog__body" aria-busy="true">
          <!-- Lines at the description's type size, so the body keeps its height when it loads. -->
          <div class="ds-confirm__placeholder">
            <DsSkeleton />
            <DsSkeleton />
            <DsSkeleton width="60%" />
          </div>
        </div>
        <div v-else-if="$slots.default || requireText" class="ds-dialog__body">
          <slot />
          <DsFormField v-if="requireText" :label="fieldLabel" :disabled="pending">
            <DsTextField
              ref="input"
              v-model="typed"
              :placeholder="fieldPlaceholder"
              autocomplete="off"
              autocapitalize="off"
              autocorrect="off"
              spellcheck="false"
              @keydown.enter.prevent="confirm"
            />
          </DsFormField>
        </div>

        <footer class="ds-dialog__footer ds-dialog__footer--flush ds-dialog__footer--equal-below-md">
          <AlertDialogCancel as-child>
            <DsButton :disabled="pending">{{ cancelLabel }}</DsButton>
          </AlertDialogCancel>
          <DsButton
            v-if="!blocked"
            :variant="tone === 'destructive' ? 'destructive-solid' : 'primary'"
            :loading="pending"
            :disabled="!canConfirm"
            @click="confirm"
          >
            {{ confirmLabel }}
          </DsButton>
        </footer>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>

<style>
@layer components {
  /* Without a body the header sits directly on the footer. */
  .ds-confirm:not(:has(.ds-dialog__body)) .ds-dialog__header {
    padding-bottom: var(--ds-space-5);
  }
  .ds-confirm__placeholder {
    display: flex;
    flex-direction: column;
  }
}
</style>
