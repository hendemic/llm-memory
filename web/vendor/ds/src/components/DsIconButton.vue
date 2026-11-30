<script setup lang="ts">
import { Primitive } from "reka-ui";
import DsCountBadge from "./DsCountBadge.vue";

/**
 * Icon-only or icon-over-label button. Put the icon component in the default slot.
 * `action` is the coral floating action button — reserve it for the one primary
 * create action on a screen.
 *
 * Sizes set the hit area: `md` 44px, `sm` 36px, `xs` 24px (row kebabs). Recommended
 * icons are 24–28px, 20px and 16px. On touch screens `sm` and `xs` extend an invisible
 * hit area to 44px, so leave that much room between neighbours.
 *
 * `pressed` makes it a toggle (`aria-pressed`). A toggled tool is plain selection,
 * not orientation or action, so it takes the same neutral inverse fill as a selected
 * toggle chip. Leave `pressed` undefined on ordinary buttons so they don't announce
 * as toggles.
 *
 * `current` marks the button as your current location (e.g. the app bar's Settings
 * gear while on `/settings`), whether it's a plain button or rendered `as` a link.
 * That's orientation, not a toggle, so it's wayfinding-filled and exposed as
 * `aria-current="page"` rather than `aria-pressed`. Don't set both.
 *
 * `dot` marks a hidden state that's worth knowing about (filters applied behind a
 * collapsed control). It's visual only: say it in `label` too ("Filters, applied").
 * For a count, wrap the button in `DsCountBadge`.
 *
 * `tone="quiet"` is for secondary controls repeated down a list, such as the ⋮ menu on
 * every row or heading: the icon rests at `--ds-text-subtle` so a column of them
 * doesn't outweigh the quiet text beside it, and returns to `--ds-icons` on hover,
 * keyboard focus and while its menu is open. Plain variant only.
 */
const {
  variant = "plain",
  size = "md",
  label,
  showLabel = false,
  pressed = undefined,
  current = false,
  dot = false,
  tone = "default",
  as = "button",
} = defineProps<{
  variant?: "plain" | "action";
  /** `quiet`: subtle at rest, full icon color on hover, focus and open. */
  tone?: "default" | "quiet";
  size?: "md" | "sm" | "xs";
  /** Always required: used as aria-label when not shown visually. */
  label: string;
  showLabel?: boolean;
  pressed?: boolean;
  /** You're currently at this button's destination. See the class doc above. */
  current?: boolean;
  dot?: boolean;
  as?: string | object;
}>();
</script>

<template>
  <Primitive
    :as="as"
    :type="as === 'button' ? 'button' : undefined"
    :class="[
      'ds-icon-button',
      `ds-icon-button--${variant}`,
      `ds-icon-button--${size}`,
      !showLabel && 'ds-icon-button--icon-only',
      variant === 'plain' && tone === 'quiet' && 'ds-icon-button--quiet',
    ]"
    :aria-label="showLabel ? undefined : label"
    :aria-pressed="pressed"
    :aria-current="current ? 'page' : undefined"
    :data-current="current ? '' : undefined"
  >
    <DsCountBadge v-if="dot" dot class="ds-icon-button__icon"><slot /></DsCountBadge>
    <span v-else class="ds-icon-button__icon"><slot /></span>
    <span v-if="showLabel" class="ds-icon-button__label">{{ label }}</span>
  </Primitive>
</template>

<style>
@layer components {
  .ds-icon-button {
    --_size: var(--ds-control-height);
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--ds-space-1);
    box-sizing: border-box;
    min-width: var(--_size);
    min-height: var(--_size);
    padding: 0;
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: var(--ds-icons);
    font-family: var(--ds-font-sans);
    cursor: pointer;
    text-decoration: none;
    transition:
      transform var(--ds-duration-fast) var(--ds-ease),
      background-color var(--ds-duration-fast) var(--ds-ease),
      color var(--ds-duration-fast) var(--ds-ease),
      opacity var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-icon-button--sm {
    --_size: var(--ds-control-height-sm);
  }
  .ds-icon-button--xs {
    --_size: 1.5rem;
  }
  /* Touch: small buttons keep a 44px target without growing visually. */
  @media (pointer: coarse) {
    .ds-icon-button--sm::before,
    .ds-icon-button--xs::before {
      content: "";
      position: absolute;
      inset: calc((var(--_size) - var(--ds-control-height)) / 2);
    }
  }
  .ds-icon-button:active {
    transform: scale(0.94);
  }
  .ds-icon-button:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-icon-button:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .ds-icon-button__icon {
    display: inline-flex;
  }
  .ds-icon-button__label {
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text);
  }
  @media (hover: hover) {
    .ds-icon-button--plain.ds-icon-button--icon-only:hover:not(:disabled, [aria-pressed="true"], [data-current]) {
      background: var(--ds-surface-hover);
    }
  }
  /* Toggled on: plain selection, the neutral inverse fill. */
  .ds-icon-button--plain[aria-pressed="true"] {
    background: var(--ds-text);
    color: var(--ds-background);
  }
  .ds-icon-button--plain[aria-pressed="true"] .ds-icon-button__label {
    color: inherit;
  }
  /* Current location: orientation, so wayfinding rather than the toggle's neutral fill. */
  .ds-icon-button--plain[data-current] {
    background: var(--ds-wayfinding);
    color: var(--ds-text-on-wayfinding);
  }
  .ds-icon-button--plain[data-current] .ds-icon-button__label {
    color: inherit;
  }
  /* Quiet: subtle at rest; any sign of interaction (hover, focus, its menu open)
     brings the icon back to full strength. Subtle is below AA, so it can't stay
     there while someone is using it. */
  .ds-icon-button--quiet {
    color: var(--ds-text-subtle);
  }
  .ds-icon-button--quiet:is(:hover, :focus-visible, [data-state="open"], [aria-expanded="true"]) {
    color: var(--ds-icons);
  }
  .ds-icon-button--action {
    width: var(--_size);
    height: var(--_size);
    background: var(--ds-action);
    color: var(--ds-text-on-action);
    /* Raised level. No dark-mode border: the coral fill already separates it. */
    z-index: var(--ds-z-raised);
    box-shadow: var(--ds-shadow-raised);
  }
}
</style>
