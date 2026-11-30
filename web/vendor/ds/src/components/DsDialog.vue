<script setup lang="ts">
import { X } from "@lucide/vue";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "reka-ui";
import { computed, useSlots, useTemplateRef } from "vue";
import { DS_MEDIA_MD_UP, useMediaQuery } from "../composables/useMediaQuery";
import { usePortalScheme } from "../composables/usePortalScheme";
import DialogReturnFocus from "./DialogReturnFocus";
import DsIconButton from "./DsIconButton.vue";
import "../styles/dialog.css";

/**
 * Responsive dialog (reka Dialog). One template, two layouts:
 *
 * - **modal**: a centred container over a scrim (desktop).
 * - **sheet**: a bottom sheet (phones). It sits above the mobile dock, which stays
 *   usable (the dock's z-index is above overlays), and respects the safe areas. It's
 *   dismissed only by the close button or the backdrop: there's no drag-to-dismiss,
 *   so the body scrolls natively.
 *
 * `layout="auto"` (the default) picks sheet under 48rem and modal from 48rem up; pass
 * `modal` or `sheet` to force one. Write the form once: the same slots render in both.
 *
 * Slots: `title` / `description` (or the props), default (the body, the only part that
 * scrolls), `footer` (pinned actions; equal-width on a sheet), and `trigger` if you want
 * reka to wire an opener. Or just drive `v-model:open`.
 *
 * - `dismissible`: `{ outside, escape }`, both true by default. Forms with unsaved
 *   input should turn both off so only the close button and footer actions close it.
 * - `return-focus`: set false to skip returning focus on close (e.g. a sheet opened by
 *   tapping a card on touch, where a focus ring on the card would look like selection).
 * - `sheet-height`: a fixed sheet height (e.g. `"55dvh"`) instead of fitting content.
 * - `dock-clearance`: how far above the screen bottom the sheet sits. Prefer setting
 *   `--ds-dock-clearance` on `:root` once for the whole app.
 */
defineOptions({ inheritAttrs: false });

const {
  title,
  description,
  layout = "auto",
  size = "md",
  dismissible = {},
  returnFocus = true,
  sheetHeight,
  dockClearance,
  closeLabel = "Close",
  preview = false,
} = defineProps<{
  title?: string;
  description?: string;
  layout?: "auto" | "modal" | "sheet";
  /** Modal width: sm 24rem, md 32rem, lg 40rem. */
  size?: "sm" | "md" | "lg";
  dismissible?: { outside?: boolean; escape?: boolean };
  returnFocus?: boolean;
  sheetHeight?: string;
  dockClearance?: string;
  closeLabel?: string;
  /**
   * Docs only: render the dialog in place, always open, without a portal, scrim or
   * focus trap, so a static page can show what it looks like.
   */
  preview?: boolean;
}>();

defineSlots<{
  trigger?: () => unknown;
  title?: () => unknown;
  description?: () => unknown;
  default?: () => unknown;
  footer?: () => unknown;
}>();

const open = defineModel<boolean>("open", { default: false });
const isOpen = computed(() => preview || open.value);

function onOpenChange(next: boolean) {
  if (!preview) open.value = next;
}

const mdUp = useMediaQuery(DS_MEDIA_MD_UP);
const resolvedLayout = computed(() => (layout === "auto" ? (mdUp.value ? "modal" : "sheet") : layout));

// A hidden element at the dialog's place in the page, to read the theme island it's in.
const anchor = useTemplateRef<HTMLElement>("anchor");
const scheme = usePortalScheme(anchor, open);

const contentStyle = computed(() => ({
  "--_sheet-height": sheetHeight,
  "--ds-dock-clearance": dockClearance,
}));

// With no description, clear reka's aria-describedby rather than point it at nothing.
const slots = useSlots();
const describedBy = computed(() => (description || slots.description ? {} : { "aria-describedby": undefined }));

function onEscapeKeyDown(event: KeyboardEvent) {
  if (preview || dismissible.escape === false) event.preventDefault();
}
function onInteractOutside(event: Event) {
  if (preview || dismissible.outside === false) event.preventDefault();
}
function onOpenAutoFocus(event: Event) {
  if (preview) event.preventDefault();
}
function onCloseAutoFocus(event: Event) {
  if (!returnFocus) event.preventDefault();
}
</script>

<template>
  <!-- Preview (docs only): the same markup rendered in place as plain elements. It must
       not join reka's dismissable-layer stack: an always-open layer that blocks Escape
       and outside clicks would swallow them for every real overlay on the page. -->
  <section
    v-if="preview"
    v-bind="$attrs"
    :class="['ds-dialog', `ds-dialog--${resolvedLayout}`, `ds-dialog--${size}`, 'ds-dialog--preview']"
    :style="contentStyle"
    :data-fixed-height="sheetHeight ? '' : undefined"
    role="group"
    :aria-label="title"
  >
    <header class="ds-dialog__header">
      <div class="ds-dialog__heading">
        <h2 class="ds-dialog__title"><slot name="title">{{ title }}</slot></h2>
        <p v-if="description || $slots.description" class="ds-dialog__description">
          <slot name="description">{{ description }}</slot>
        </p>
      </div>
      <DsIconButton class="ds-dialog__close" :label="closeLabel">
        <X :size="22" :stroke-width="1.75" />
      </DsIconButton>
    </header>
    <div class="ds-dialog__body"><slot /></div>
    <footer v-if="$slots.footer" class="ds-dialog__footer"><slot name="footer" /></footer>
  </section>
  <DialogRoot v-else :open="isOpen" :modal="true" @update:open="onOpenChange">
    <DialogReturnFocus :enabled="returnFocus" />
    <DialogTrigger v-if="$slots.trigger" as-child><slot name="trigger" /></DialogTrigger>
    <span ref="anchor" hidden />
    <DialogPortal>
      <DialogOverlay class="ds-dialog-scrim" :data-theme="scheme" />
      <DialogContent
        v-bind="{ ...describedBy, ...$attrs }"
        :class="[
          'ds-dialog',
          `ds-dialog--${resolvedLayout}`,
          `ds-dialog--${size}`,
        ]"
        :style="contentStyle"
        :data-theme="scheme"
        :data-fixed-height="sheetHeight ? '' : undefined"
        @escape-key-down="onEscapeKeyDown"
        @interact-outside="onInteractOutside"
        @open-auto-focus="onOpenAutoFocus"
        @close-auto-focus="onCloseAutoFocus"
      >
        <header class="ds-dialog__header">
          <div class="ds-dialog__heading">
            <DialogTitle class="ds-dialog__title">
              <slot name="title">{{ title }}</slot>
            </DialogTitle>
            <DialogDescription v-if="description || $slots.description" class="ds-dialog__description">
              <slot name="description">{{ description }}</slot>
            </DialogDescription>
          </div>
          <DialogClose as-child>
            <DsIconButton class="ds-dialog__close" :label="closeLabel">
              <X :size="22" :stroke-width="1.75" />
            </DsIconButton>
          </DialogClose>
        </header>
        <div class="ds-dialog__body"><slot /></div>
        <footer v-if="$slots.footer" class="ds-dialog__footer"><slot name="footer" /></footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
