<script setup lang="ts">
/**
 * The top of a page inside `DsAppShell`'s main pane: title, optional description,
 * and the page's tools (search, filter, the primary create button) in `actions`.
 * `toolbar` is an optional second row for tabs or a segmented scope switch.
 *
 * - **Desktop** (48rem up): title and actions share one row, actions pushed to the end.
 * - **Mobile**: the title is hidden (the app bar and dock already say where you are)
 *   but stays in the DOM as the page's heading for assistive tech. The actions take
 *   the full row, so a search field can fill it. Set `hide-title-below` to `false`
 *   to keep the title visible.
 *
 * `sticky` pins the header to the top of its scroll container (the main pane). It
 * sits at the raised level; the shadow only appears once content scrolls under it,
 * where the browser supports scroll-driven animations.
 */
const {
  title,
  description,
  hideTitleBelow = "md",
  sticky = false,
  divider = true,
  headingAs = "h1",
} = defineProps<{
  title: string;
  description?: string;
  /** Visually hide the title below this breakpoint. `false` keeps it. */
  hideTitleBelow?: "md" | false;
  sticky?: boolean;
  /** Hairline under the header, separating it from the page content. */
  divider?: boolean;
  headingAs?: "h1" | "h2";
}>();

defineSlots<{
  /** Rich title content, in place of the `title` prop. */
  title?: () => unknown;
  actions?: () => unknown;
  toolbar?: () => unknown;
}>();
</script>

<template>
  <header
    :class="[
      'ds-page-header',
      {
        'ds-page-header--sticky': sticky,
        'ds-page-header--divider': divider,
        'ds-page-header--hide-title-below-md': hideTitleBelow === 'md',
      },
    ]"
  >
    <div class="ds-page-header__row">
      <div class="ds-page-header__heading">
        <component :is="headingAs" class="ds-page-header__title">
          <slot name="title">{{ title }}</slot>
        </component>
        <p v-if="description" class="ds-page-header__description">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="ds-page-header__actions"><slot name="actions" /></div>
    </div>
    <div v-if="$slots.toolbar" class="ds-page-header__toolbar"><slot name="toolbar" /></div>
  </header>
</template>

<style>
@layer components {
  .ds-page-header {
    /* Below this the title and the actions no longer share a row; the actions wrap under. */
    --_title-min: 12rem;
    --_pad-x: var(--ds-space-8);
    --_pad-y: var(--ds-space-3);
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-3);
    box-sizing: border-box;
    padding: var(--_pad-y) var(--_pad-x);
    background: var(--ds-background);
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
  }
  .ds-page-header--divider {
    border-bottom: 1px solid var(--ds-border);
  }
  .ds-page-header__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ds-space-3) var(--ds-space-4);
    min-height: var(--ds-control-height);
  }
  .ds-page-header__heading {
    display: flex;
    flex: 1 1 var(--_title-min);
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  .ds-page-header__title {
    margin: 0;
    font-size: var(--ds-type-title-size);
    line-height: var(--ds-type-title-leading);
    font-weight: var(--ds-type-title-weight);
    letter-spacing: var(--ds-type-title-tracking);
  }
  .ds-page-header__description {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-page-header__actions {
    display: flex;
    flex: 0 1 auto;
    align-items: center;
    margin-left: auto;
    gap: var(--ds-space-2);
    min-width: 0;
  }
  .ds-page-header__toolbar {
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    min-width: 0;
  }

  /* ── Sticky: raised level; the shadow fades in as content scrolls under ── */
  .ds-page-header--sticky {
    position: sticky;
    top: 0;
    z-index: var(--ds-z-raised);
  }
  @supports (animation-timeline: scroll()) {
    .ds-page-header--sticky {
      animation: ds-page-header-lift linear both;
      animation-timeline: scroll(nearest block);
      animation-range: 0 var(--ds-space-4);
    }
  }
  @keyframes ds-page-header-lift {
    to {
      box-shadow: var(--ds-shadow-raised);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-page-header--sticky {
      animation: none;
    }
  }

  /* ── Mobile (48rem = DS_BREAKPOINT_MD) ──────────────────────────────────── */
  @media (width < 48rem) {
    .ds-page-header {
      --_pad-x: var(--ds-space-4);
    }
    .ds-page-header__row {
      flex-direction: column;
      align-items: stretch;
    }
    .ds-page-header__heading {
      flex: none;
    }
    .ds-page-header__actions {
      flex: 1 1 auto;
      margin-left: 0;
    }
    /* The actions row is the page's tools; a search field in it takes the slack. */
    .ds-page-header__actions > :is(.ds-search, .ds-text-field) {
      flex: 1 1 auto;
    }
    .ds-page-header--hide-title-below-md .ds-page-header__heading {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    /* Nothing visible left in the row: collapse it, but keep the heading readable. */
    .ds-page-header--hide-title-below-md .ds-page-header__row:not(:has(.ds-page-header__actions)) {
      min-height: 0;
    }
  }
}
</style>
