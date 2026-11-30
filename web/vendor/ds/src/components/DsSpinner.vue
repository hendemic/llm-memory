<script setup lang="ts">
/**
 * Indeterminate progress indicator. Draws in `currentColor`, so it takes the color of
 * whatever it sits in (a button label, muted caption text).
 *
 * With a `label` it is a polite live region that announces the label. Without one it
 * is decorative (`aria-hidden`) — use that when the surrounding control already says
 * it's busy (e.g. a button with `aria-busy` and a "Saving…" label).
 */
const { size = "md", label } = defineProps<{
  size?: "sm" | "md" | "lg";
  label?: string;
}>();
</script>

<template>
  <span
    :class="['ds-spinner', `ds-spinner--${size}`]"
    :role="label ? 'status' : undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <svg class="ds-spinner__svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle class="ds-spinner__track" cx="12" cy="12" r="9" />
      <circle class="ds-spinner__arc" cx="12" cy="12" r="9" pathLength="100" />
    </svg>
    <span v-if="label" class="ds-spinner__label">{{ label }}</span>
  </span>
</template>

<style>
@layer components {
  .ds-spinner {
    --_size: 1.25rem;
    /* One revolution. A loop period, not a transition, so it sits outside the duration tokens. */
    --_period: 800ms;
    display: inline-flex;
    flex: none;
    width: var(--_size);
    height: var(--_size);
    color: inherit;
  }
  .ds-spinner--sm {
    --_size: 1rem;
  }
  .ds-spinner--lg {
    --_size: 1.5rem;
  }
  .ds-spinner__svg {
    width: 100%;
    height: 100%;
    animation: ds-spinner-rotate var(--_period) linear infinite;
  }
  .ds-spinner__track,
  .ds-spinner__arc {
    stroke: currentColor;
    stroke-width: 2.5;
  }
  .ds-spinner__track {
    opacity: 0.2;
  }
  /* A quarter-circle arc; round caps match Lucide's stroke style. */
  .ds-spinner__arc {
    stroke-dasharray: 25 100;
    stroke-linecap: round;
  }
  .ds-spinner__label {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @keyframes ds-spinner-rotate {
    to {
      rotate: 360deg;
    }
  }
  /* A static arc: still reads as "working" next to its label, without motion. */
  @media (prefers-reduced-motion: reduce) {
    .ds-spinner__svg {
      animation: none;
    }
  }
}
</style>
