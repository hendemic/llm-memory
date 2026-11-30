<script setup lang="ts">
import { DropdownMenuItem } from "reka-ui";
import { inject } from "vue";
import { dsMenuKey } from "./menuContext";
import "../styles/menu.css";

/**
 * One action in a `DsMenu`. Leading icon in the `icon` slot, label in the default
 * slot. `destructive` is danger (red text, danger-subtle highlight) for
 * delete/remove/leave; disabled items stay visible and are skipped by the keyboard.
 *
 * `@select` fires after the menu has closed (see `DsMenu`), so it's safe for it to
 * unmount the row or open a dialog. Pass `text-value` when the label isn't plain text,
 * for typeahead.
 */
const {
  destructive = false,
  disabled = false,
  onSelect,
} = defineProps<{
  destructive?: boolean;
  disabled?: boolean;
  /**
   * Declared as a prop (bound with `@select`) so the handler can be handed to the menu
   * and called after this item has unmounted; an emit would be dropped by then.
   */
  onSelect?: () => void;
}>();

const menu = inject(dsMenuKey, null);

function handleSelect() {
  if (!onSelect) return;
  if (menu) menu.runAfterClose(onSelect);
  else onSelect();
}
</script>

<template>
  <DropdownMenuItem
    class="ds-menu__item ds-menu-item"
    :disabled="disabled"
    :data-destructive="destructive ? '' : undefined"
    @select="handleSelect"
  >
    <span v-if="$slots.icon" class="ds-menu-item__icon" aria-hidden="true"><slot name="icon" /></span>
    <span class="ds-menu-item__label"><slot /></span>
  </DropdownMenuItem>
</template>

<style>
@layer components {
  .ds-menu-item {
    justify-content: flex-start;
    text-decoration: none;
  }
  .ds-menu-item__icon {
    display: inline-flex;
    flex: none;
    color: var(--ds-icons);
  }
  .ds-menu-item__label {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ds-menu-item[data-destructive],
  .ds-menu-item[data-destructive] .ds-menu-item__icon {
    color: var(--ds-danger);
  }
  .ds-menu-item[data-destructive][data-highlighted] {
    background: var(--ds-danger-subtle);
  }
  .ds-menu-item[data-disabled] {
    opacity: 0.4;
    cursor: not-allowed;
  }
}
</style>
