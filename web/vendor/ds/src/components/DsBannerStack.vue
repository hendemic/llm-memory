<script setup lang="ts">
/**
 * Holds the app's system banners, stacked top to bottom with a divider between each.
 * Order them by severity, most severe first; each banner collapses out of the stack on
 * its own when it closes.
 *
 * - Desktop: put it in `DsAppShell`'s `banner` slot, above the header.
 * - Mobile: put it first in the layout, above `DsAppBar`. It is then the topmost thing
 *   on screen, so set `safe-area` to pad the first open banner below the status bar
 *   (a standalone PWA with `viewport-fit=cover`), letting its band run under the status
 *   bar. With no banner open the stack takes no space. Whatever pads the app bar for the
 *   inset should stand down while a banner is open, e.g.
 *   `.layout:has(.ds-banner-stack .ds-banner__collapse) .ds-app-bar { padding-top: … }`.
 */
const { safeArea = false } = defineProps<{ safeArea?: boolean }>();
</script>

<template>
  <div :class="['ds-banner-stack', safeArea && 'ds-banner-stack--safe-area']">
    <slot />
  </div>
</template>

<style>
@layer components {
  .ds-banner-stack {
    display: flex;
    flex-direction: column;
  }
  /* The first banner that is actually open takes the inset; closed banners render only
     their (empty) live region. */
  .ds-banner-stack--safe-area
    > .ds-banner:has(.ds-banner__collapse):not(.ds-banner:has(.ds-banner__collapse) ~ .ds-banner)
    .ds-banner__inner {
    padding-top: calc(var(--ds-space-1) + env(safe-area-inset-top, 0px));
  }
}
</style>
