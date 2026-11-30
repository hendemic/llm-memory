<script setup lang="ts">
import { DropdownMenuSeparator } from "reka-ui";

/** Divider between groups of `DsMenu` items (e.g. before the destructive ones). */
</script>

<template>
  <DropdownMenuSeparator class="ds-menu-separator" />
</template>

<style>
@layer components {
  .ds-menu-separator {
    height: 1px;
    margin: var(--ds-space-1) calc(-1 * var(--ds-space-1));
    background: var(--ds-border);
  }
}
</style>
