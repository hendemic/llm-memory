<script setup lang="ts">
import { DropdownMenuLabel } from "reka-ui";

/** Non-interactive group heading inside a `DsMenu`. */
</script>

<template>
  <DropdownMenuLabel class="ds-menu-label"><slot /></DropdownMenuLabel>
</template>

<style>
@layer components {
  .ds-menu-label {
    padding: var(--ds-space-2) var(--ds-space-3) var(--ds-space-1);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text-muted);
  }
}
</style>
