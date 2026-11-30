<script setup lang="ts">
import { LoaderCircle } from "@lucide/vue";
import { Primitive } from "reka-ui";
import { computed } from "vue";

/**
 * Text button.
 *
 * - `primary` is action (coral): the button that moves an action forward in its context
 *   (create, submit, confirm, save). More than one can be coral on a screen at once,
 *   each in its own form or panel.
 * - `secondary` is outlined; `ghost` is bare until hovered.
 * - `destructive` is the quiet danger form (red text and border) for delete/remove/leave.
 * - `destructive-solid` is a red fill. Reserve it for the confirm button inside a
 *   destructive `DsConfirmDialog`; everywhere else use `destructive`.
 * - `link` is a bare text link with no padding ("+ Add item", "Resend").
 *
 * Put a leading icon in the `icon` slot. `loading` swaps the content for a spinner at
 * the same width, sets `aria-busy` and blocks clicks. It uses `aria-disabled` rather
 * than `disabled` so a button that was just clicked keeps focus while it works.
 *
 * Links: pass a component to `as` (`:as="RouterLink" to="/x"`, or NuxtLink) and the
 * button renders as that link, never a button nested in an anchor. `disabled` on a
 * link sets `aria-disabled` and cancels the navigation. `as-child` merges the button
 * onto your own single child element instead; the `icon` slot and the loading spinner
 * aren't available then, so put any icon inside the child.
 *
 * `icon-only-below="md"` hides the label visually under 48rem, leaving the icon in a
 * round button. The label stays in the DOM as screen-reader text, so it remains the
 * accessible name; pass `label` only if that name should differ from the visible text.
 *
 * `flush` puts the button's content (its icon, else its label) on the content edge it
 * sits against, in line with the text above and below it: the start padding, the icon
 * nudge and the border hang outside to the left. For ghost buttons that read as text
 * in a column ("+ Add grocer" under a list of headings); the hover fill still shows
 * the whole button.
 */
const {
  variant = "secondary",
  size = "md",
  as = "button",
  asChild = false,
  loading = false,
  block = false,
  disabled = false,
  iconOnlyBelow,
  label,
  flush = false,
} = defineProps<{
  variant?: "primary" | "secondary" | "ghost" | "destructive" | "destructive-solid" | "link";
  size?: "md" | "sm" | "xs";
  as?: string | object;
  asChild?: boolean;
  loading?: boolean;
  block?: boolean;
  disabled?: boolean;
  /** Collapse to icon-only under this breakpoint. Needs an `icon` slot. */
  iconOnlyBelow?: "md";
  /** Accessible name override (aria-label). */
  label?: string;
  /** Content on the content edge: padding, icon nudge and border hang outside. */
  flush?: boolean;
}>();

const isNativeButton = computed(() => !asChild && as === "button");
// Native buttons use the real attribute when disabled; everything else (links, busy
// buttons) is aria-disabled with its clicks cancelled below.
const nativeDisabled = computed(() => isNativeButton.value && disabled);
const ariaDisabled = computed(() => (loading || (disabled && !isNativeButton.value) ? "true" : undefined));

// Capture phase on the element itself runs before the consumer's own click listener,
// so stopping here keeps @click and link navigation from firing.
function guard(event: MouseEvent) {
  if (!loading && !disabled) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
</script>

<template>
  <Primitive
    :as="as"
    :as-child="asChild"
    :type="isNativeButton ? 'button' : undefined"
    :disabled="nativeDisabled || undefined"
    :aria-disabled="ariaDisabled"
    :aria-busy="loading ? 'true' : undefined"
    :aria-label="label"
    :data-loading="loading ? '' : undefined"
    :class="[
      'ds-button',
      `ds-button--${variant}`,
      `ds-button--${size}`,
      {
        'ds-button--block': block,
        'ds-button--icon-only-below-md': iconOnlyBelow === 'md' && $slots.icon,
        'ds-button--flush': flush,
        'ds-button--has-icon': !asChild && !!$slots.icon,
      },
    ]"
    @click.capture="guard"
  >
    <slot v-if="asChild" />
    <template v-else>
      <span v-if="$slots.icon" class="ds-button__icon"><slot name="icon" /></span>
      <span class="ds-button__label"><slot /></span>
      <span v-if="loading" class="ds-button__spinner" aria-hidden="true">
        <LoaderCircle :size="18" :stroke-width="1.75" />
      </span>
    </template>
  </Primitive>
</template>

<style>
@layer components {
  .ds-button {
    /* xs is for dense desktop rows only: it's below the 44px touch target. */
    --_height-xs: 1.75rem;
    /* Start/end padding (per size), the border, and how far the icon pulls into the
       padding. Named so `flush` can hang exactly these outside the content edge. */
    --_pad: var(--ds-space-5);
    --_border: 1px;
    --_icon-nudge: var(--ds-space-1);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    border: var(--_border) solid transparent;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    font-weight: var(--ds-type-body-weight);
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    transition:
      background-color var(--ds-duration-fast) var(--ds-ease),
      text-decoration-color var(--ds-duration-fast) var(--ds-ease),
      filter var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-button__label {
    display: inline-flex;
    align-items: center;
  }
  .ds-button--md {
    --_pad: var(--ds-space-5);
    height: var(--ds-control-height);
    padding: 0 var(--_pad);
  }
  .ds-button--sm {
    --_pad: var(--ds-space-4);
    height: var(--ds-control-height-sm);
    padding: 0 var(--_pad);
  }
  .ds-button--xs {
    --_pad: var(--ds-space-3);
    height: var(--_height-xs);
    padding: 0 var(--_pad);
    gap: var(--ds-space-1);
    font-size: var(--ds-type-secondary-size);
  }
  .ds-button--block {
    display: flex;
    width: 100%;
  }
  .ds-button__icon {
    display: inline-flex;
    margin-left: calc(-1 * var(--_icon-nudge));
  }
  /* Flush: whatever leads (the icon, else the label) starts on the content edge. */
  .ds-button--flush {
    margin-inline-start: calc(-1 * (var(--_pad) + var(--_border)));
  }
  .ds-button--flush.ds-button--has-icon {
    margin-inline-start: calc(-1 * (var(--_pad) - var(--_icon-nudge) + var(--_border)));
  }

  /* ── Variants ───────────────────────────────────────────────────────────── */
  .ds-button--primary {
    background: var(--ds-action);
    color: var(--ds-text-on-action);
  }
  .ds-button--primary:hover:not(:disabled, [aria-disabled="true"]),
  .ds-button--destructive-solid:hover:not(:disabled, [aria-disabled="true"]) {
    filter: brightness(0.95);
  }
  .ds-button--secondary {
    border-color: var(--ds-border-strong);
  }
  .ds-button--secondary:hover:not(:disabled, [aria-disabled="true"]),
  .ds-button--ghost:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--ds-surface-hover);
  }
  .ds-button--destructive {
    border-color: var(--ds-danger);
    color: var(--ds-danger);
  }
  .ds-button--destructive:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--ds-danger-subtle);
  }
  .ds-button--destructive-solid {
    background: var(--ds-danger);
    color: var(--ds-text-on-danger);
  }
  /* Neutral: a link here is "do this small thing" inline in a list or footnote, not
     the panel's committing action, so it isn't wayfinding or coral. The resting
     underline keeps it distinguishable in prose. */
  .ds-button--link {
    --_pad: 0px;
    --_border: 0px;
    --_icon-nudge: 0px;
    height: auto;
    padding: 0;
    border: 0;
    border-radius: 0;
    text-decoration: underline;
    text-decoration-color: var(--ds-border-strong);
    text-underline-offset: 0.2em;
  }
  .ds-button--link:hover:not(:disabled, [aria-disabled="true"]) {
    text-decoration-color: currentColor;
  }

  /* ── States ─────────────────────────────────────────────────────────────── */
  .ds-button:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-button:disabled,
  .ds-button[aria-disabled="true"] {
    opacity: 0.4;
    cursor: not-allowed;
    filter: none;
  }
  /* Busy isn't unavailable: keep full color so the button doesn't flash "disabled". */
  .ds-button[data-loading] {
    opacity: 1;
    cursor: progress;
  }
  .ds-button[data-loading] > .ds-button__icon,
  .ds-button[data-loading] > .ds-button__label {
    visibility: hidden;
  }
  .ds-button__spinner {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .ds-button__spinner svg {
    /* A loop period, not a transition: four base beats per turn. */
    animation: ds-button-spin calc(var(--ds-duration-base) * 4) linear infinite;
  }
  @keyframes ds-button-spin {
    to {
      rotate: 1turn;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-button__spinner svg {
      animation: none;
    }
  }

  /* ── Responsive icon-only (48rem = DS_BREAKPOINT_MD) ────────────────────── */
  @media (width < 48rem) {
    .ds-button--icon-only-below-md {
      padding: 0;
      aspect-ratio: 1;
    }
    .ds-button--icon-only-below-md .ds-button__icon {
      margin-left: 0;
    }
    .ds-button--icon-only-below-md .ds-button__label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
}
</style>
