<script setup lang="ts">
/**
 * Desktop application chrome. The header and nav rail sit on the surface tone;
 * content lives in a flat, outlined main pane (and an optional side pane) inset
 * from the chrome — the page reads as a sheet laid inside the app frame.
 *
 * Mobile doesn't use this: its chrome is the app bar + floating `DsDock`.
 * Fills its container's height; give the parent a height (e.g. 100dvh).
 *
 * The `banner` slot (a `DsBannerStack` of system banners) runs full width above the
 * header, edge to edge. It takes no space while every banner in it is closed.
 *
 * Respects safe-area insets (an installed PWA on iPad is "desktop" width but still has
 * them): the shell pads itself clear of the notch/status bar and home indicator, so the
 * header, nav rail and panes never sit under them. The insets are 0 outside
 * `viewport-fit=cover`, so this has no visual effect there.
 */
defineSlots<{
  banner?: () => unknown;
  "header-start"?: () => unknown;
  "header-end"?: () => unknown;
  nav?: () => unknown;
  default?: () => unknown;
  aside?: () => unknown;
}>();
</script>

<template>
  <div :class="['ds-shell', $slots.aside && 'ds-shell--aside', $slots.banner && 'ds-shell--banner']">
    <div v-if="$slots.banner" class="ds-shell__banner"><slot name="banner" /></div>
    <header class="ds-shell__header">
      <div class="ds-shell__header-start"><slot name="header-start" /></div>
      <div class="ds-shell__header-end"><slot name="header-end" /></div>
    </header>
    <div class="ds-shell__nav"><slot name="nav" /></div>
    <main class="ds-shell__main"><slot /></main>
    <aside v-if="$slots.aside" class="ds-shell__aside"><slot name="aside" /></aside>
  </div>
</template>

<style>
@layer components {
  .ds-shell {
    --_aside-width: 22rem;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas:
      "header header"
      "nav main";
    gap: var(--ds-space-2);
    height: 100%;
    box-sizing: border-box;
    /* Safe-area insets are 0 outside viewport-fit=cover, so this is a no-op there. */
    padding: env(safe-area-inset-top, 0px) calc(var(--ds-space-2) + env(safe-area-inset-right, 0px))
      calc(var(--ds-space-2) + env(safe-area-inset-bottom, 0px)) env(safe-area-inset-left, 0px);
    background: var(--ds-surface);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
  }
  .ds-shell--aside {
    grid-template-columns: auto minmax(0, 1fr) var(--_aside-width);
    grid-template-areas:
      "header header header"
      "nav main aside";
  }
  .ds-shell--banner {
    grid-template-rows: auto auto minmax(0, 1fr);
    grid-template-areas:
      "banner banner"
      "header header"
      "nav main";
  }
  .ds-shell--banner.ds-shell--aside {
    grid-template-areas:
      "banner banner banner"
      "header header header"
      "nav main aside";
  }
  /* Edge to edge: cancel the shell's left/right padding (including the safe-area
     insets folded into it) and the row gap below, so the header's own top padding is
     the only space under the banners (and an empty stack adds nothing). Top isn't
     cancelled: banners still clear the status bar/notch like everything else. */
  .ds-shell__banner {
    grid-area: banner;
    min-width: 0;
    margin: 0 calc(-1 * (var(--ds-space-2) + env(safe-area-inset-right, 0px))) calc(-1 * var(--ds-space-2))
      calc(-1 * env(safe-area-inset-left, 0px));
  }
  .ds-shell__header {
    grid-area: header;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-4);
    padding: var(--ds-space-2) var(--ds-space-2) 0 var(--ds-space-4);
  }
  .ds-shell__header-start,
  .ds-shell__header-end {
    display: flex;
    align-items: center;
    gap: var(--ds-space-4);
  }
  .ds-shell__nav {
    grid-area: nav;
    display: flex;
    min-height: 0;
    padding-left: var(--ds-space-2);
  }
  /* Panes are flat containers: outlined, never shadowed (see elevation rules). */
  .ds-shell__main,
  .ds-shell__aside {
    min-width: 0;
    min-height: 0;
    overflow: auto;
    border: 1px solid var(--ds-border);
    border-radius: var(--ds-radius-container);
    background: var(--ds-background);
  }
  .ds-shell__main {
    grid-area: main;
  }
  .ds-shell__aside {
    grid-area: aside;
  }
}
</style>
