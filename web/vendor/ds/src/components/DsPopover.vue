<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from "reka-ui";
import { computed, useTemplateRef } from "vue";
import { usePortalScheme } from "../composables/usePortalScheme";
import "../styles/overlay.css";

/**
 * Anchored panel for rich, non-menu content: filters, share options, a calendar.
 * Put the trigger in the `trigger` slot; the default slot gets `{ close }`.
 *
 * Reka handles focus (moved in on open, returned to the trigger on close) and dismissal
 * (Escape, outside click). The panel grows out of the edge that touches the trigger
 * (reka's transform origin) at the overlay elevation, and carries the trigger's theme
 * into the portal. For a list of actions use `DsMenu`, which has menu semantics.
 */
defineOptions({ inheritAttrs: false });

const {
  side = "bottom",
  align = "start",
  modal = false,
  defaultOpen = false,
  label,
} = defineProps<{
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Trap focus and block the page while open. Off by default, like a native popover. */
  modal?: boolean;
  defaultOpen?: boolean;
  /** Accessible name for the panel (role="dialog") when it has no visible heading. */
  label?: string;
}>();

defineSlots<{
  trigger?: (props: { open: boolean }) => unknown;
  default?: (props: { close: () => void }) => unknown;
}>();

const open = defineModel<boolean>("open", { default: false });
if (defaultOpen) open.value = true;

// Open on arrival shouldn't pull focus (and scroll) away from wherever the user is.
let skipInitialFocus = defaultOpen;
function onOpenAutoFocus(event: Event) {
  if (skipInitialFocus) event.preventDefault();
  skipInitialFocus = false;
}
const close = () => (open.value = false);

// Pixel props for reka's positioning: --ds-space-2 from the trigger and the viewport edge.
const SIDE_OFFSET = 8;
const COLLISION_PADDING = 8;

const trigger = useTemplateRef<{ $el: unknown }>("trigger");
const triggerEl = computed(() => (trigger.value?.$el instanceof HTMLElement ? trigger.value.$el : null));
const scheme = usePortalScheme(triggerEl, open);
</script>

<template>
  <PopoverRoot v-model:open="open" :modal="modal">
    <PopoverTrigger ref="trigger" as-child>
      <slot name="trigger" :open="open" />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        class="ds-overlay ds-popover"
        :side="side"
        :align="align"
        :side-offset="SIDE_OFFSET"
        :collision-padding="COLLISION_PADDING"
        @open-auto-focus="onOpenAutoFocus"
        :aria-label="label"
      >
        <!-- Own element for the theme: reka content doesn't forward arbitrary attrs. -->
        <div class="ds-overlay-shadow" :data-theme="scheme">
          <div v-bind="$attrs" class="ds-overlay-panel ds-popover__panel">
            <slot :close="close" />
          </div>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
@layer components {
  .ds-popover__panel {
    --_max-width: 22rem;
    --_origin: var(--reka-popover-content-transform-origin);
    box-sizing: border-box;
    max-width: min(var(--_max-width), calc(100vw - 2 * var(--ds-space-2)));
    max-height: var(--reka-popover-content-available-height);
    overflow: auto;
    padding: var(--ds-space-4);
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
  }
}
</style>
