<script setup lang="ts">
import { DropdownMenuContent, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from "reka-ui";
import { computed, provide, useTemplateRef, watch } from "vue";
import { usePortalScheme } from "../composables/usePortalScheme";
import { dsMenuKey } from "./menuContext";
import "../styles/menu.css";
import "../styles/overlay.css";

/**
 * Action menu (reka DropdownMenu): `role="menu"`, roving focus, typeahead and
 * Escape/outside-click dismissal come from reka. Put the trigger (usually a kebab
 * `DsIconButton`) in the `trigger` slot and `DsMenuItem` / `DsMenuLabel` /
 * `DsMenuSeparator` in the default slot.
 *
 * **Items act after the menu closes.** A `DsMenuItem`'s `@select` runs once the menu
 * has finished closing and focus is back on the trigger, not on click. The row that
 * owns the menu may unmount as a result of the action (delete), and an action that
 * opens a dialog then records the trigger, not a vanished item, as its focus return.
 *
 * The panel grows out of the trigger-side corner (reka's transform origin) and
 * carries the trigger's theme into the portal.
 */
defineOptions({ inheritAttrs: false });

const {
  side = "bottom",
  align = "end",
  modal = true,
  defaultOpen = false,
} = defineProps<{
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Modal menus block the page while open (the default). */
  modal?: boolean;
  defaultOpen?: boolean;
}>();

defineSlots<{ trigger?: (props: { open: boolean }) => unknown; default?: () => unknown }>();

const open = defineModel<boolean>("open", { default: false });
if (defaultOpen) open.value = true;

// Open on arrival shouldn't pull focus (and scroll) away from wherever the user is.
let skipInitialFocus = defaultOpen;
function onOpenAutoFocus(event: Event) {
  if (skipInitialFocus) event.preventDefault();
  skipInitialFocus = false;
}

// Pixel props for reka's positioning: --ds-space-1 gap, --ds-space-2 from the viewport edge.
const SIDE_OFFSET = 4;
const COLLISION_PADDING = 8;

const trigger = useTemplateRef<{ $el: unknown }>("trigger");
const triggerEl = computed(() => (trigger.value?.$el instanceof HTMLElement ? trigger.value.$el : null));
const scheme = usePortalScheme(triggerEl, open);

let pending: (() => void) | undefined;
watch(open, (next) => next && (pending = undefined));
provide(dsMenuKey, { runAfterClose: (action) => (pending = action) });

// Fires after the close animation, when the content unmounts. Return focus first,
// then run the chosen item's action.
function onCloseAutoFocus(event: Event) {
  const action = pending;
  pending = undefined;
  if (!action) return;
  event.preventDefault();
  triggerEl.value?.focus();
  action();
}
</script>

<template>
  <DropdownMenuRoot v-model:open="open" :modal="modal">
    <DropdownMenuTrigger ref="trigger" as-child>
      <slot name="trigger" :open="open" />
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        class="ds-overlay ds-menu"
        :side="side"
        :align="align"
        :side-offset="SIDE_OFFSET"
        :collision-padding="COLLISION_PADDING"
        @open-auto-focus="onOpenAutoFocus"
        @close-auto-focus="onCloseAutoFocus"
      >
        <!-- Own element for the theme: reka content doesn't forward arbitrary attrs. -->
        <div class="ds-overlay-shadow" :data-theme="scheme">
          <div v-bind="$attrs" class="ds-overlay-panel ds-menu__panel">
            <slot />
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<style>
@layer components {
  .ds-menu__panel {
    --_min-width: 12rem;
    --_origin: var(--reka-dropdown-menu-content-transform-origin);
    display: flex;
    flex-direction: column;
    min-width: var(--_min-width);
    max-height: var(--reka-dropdown-menu-content-available-height);
    overflow-y: auto;
    padding: var(--ds-space-1);
  }
}
</style>
