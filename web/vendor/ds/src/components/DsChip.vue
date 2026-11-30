<script setup lang="ts">
import { computed } from "vue";
import { Plus, X } from "@lucide/vue";
import { VisuallyHidden } from "reka-ui";

/**
 * Pill for a short value: a tag, a scope, a suggestion.
 *
 * - `static` — display only.
 * - `removable` — adds a trailing × (emits `remove`), named "Remove {label}".
 * - `suggestion` — a button that adds this value. Outlined and muted so it reads as
 *   an offer, not a chosen value; hover invites in action at low emphasis.
 * - `creatable` — a button that creates `label` as a new value, shown as "+ label"
 *   on a solid outline (the dashed add edge is reserved for the planner's drop cells).
 *   It invites the same way suggestions do
 *   (action at low emphasis on hover), but stays neutral at rest: a repeatable inline
 *   add isn't the panel's committing action, so it doesn't take the resting coral fill.
 *
 * Suggestion and creatable chips are native buttons: listen with `@click`.
 * For a chip that toggles on and off, use `DsToggleChip` or `DsToggleChipGroup`.
 */
const {
  label,
  variant = "static",
  size = "md",
  disabled = false,
  removeLabel,
  createLabel = "Create",
} = defineProps<{
  label: string;
  variant?: "static" | "removable" | "suggestion" | "creatable";
  size?: "md" | "sm";
  disabled?: boolean;
  /** Accessible name of the × button. Defaults to "Remove {label}". */
  removeLabel?: string;
  /** Screen-reader verb before a creatable chip's label ("Create tofu"). */
  createLabel?: string;
}>();

const emit = defineEmits<{ remove: [] }>();
defineSlots<{ icon?: () => unknown }>();

const interactive = computed(() => variant === "suggestion" || variant === "creatable");
const iconSize = computed(() => (size === "sm" ? 14 : 16));
</script>

<template>
  <component
    :is="interactive ? 'button' : 'span'"
    :type="interactive ? 'button' : undefined"
    :disabled="interactive ? disabled : undefined"
    :data-disabled="disabled ? '' : undefined"
    :class="['ds-chip', `ds-chip--${variant}`, `ds-chip--${size}`]"
  >
    <span v-if="variant === 'creatable'" class="ds-chip__icon">
      <Plus :size="iconSize" :stroke-width="2" aria-hidden="true" />
    </span>
    <span v-else-if="$slots.icon" class="ds-chip__icon"><slot name="icon" /></span>
    <VisuallyHidden v-if="variant === 'creatable'">{{ `${createLabel} ` }}</VisuallyHidden>
    <span class="ds-chip__label">{{ label }}</span>
    <button
      v-if="variant === 'removable'"
      type="button"
      class="ds-chip__remove"
      :disabled="disabled"
      :aria-label="removeLabel ?? `Remove ${label}`"
      @click="emit('remove')"
    >
      <X :size="iconSize - 2" :stroke-width="2" aria-hidden="true" />
    </button>
  </component>
</template>

<style src="./chip.css"></style>
<style>
@layer components {
  .ds-chip--static,
  .ds-chip--removable {
    background: var(--ds-track);
  }
  .ds-chip--removable {
    --_remove-size: calc(var(--_height) - 2 * var(--_inset));
    --_remove-hover: color-mix(in srgb, currentColor 14%, transparent);
    padding-right: calc(var(--_inset) - var(--_edge));
  }
  /* A pill nested in the chip's end, inset equally on every side (concentric). */
  .ds-chip__remove {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex: none;
    width: var(--_remove-size);
    height: var(--_remove-size);
    padding: 0;
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    color: inherit;
    cursor: pointer;
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-chip__remove:hover:not(:disabled) {
    background: var(--_remove-hover);
  }
  /* The ring's outer edge lands on the chip's edge, so it stays concentric. */
  .ds-chip__remove:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: calc(var(--_inset) - var(--ds-ring-width));
  }
  .ds-chip__remove:disabled {
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .ds-chip__remove::before {
      content: "";
      position: absolute;
      inset: calc((var(--_remove-size) - var(--ds-control-height)) / 2);
    }
  }

  /* Offers: neutral outline at rest, action outline on hover (an invitation),
     action tint while pressed. */
  .ds-chip--suggestion {
    border-color: var(--ds-border);
    color: var(--ds-text-muted);
  }
  .ds-chip--creatable {
    border-color: var(--ds-border-strong);
  }
  .ds-chip--suggestion:hover:not(:disabled),
  .ds-chip--creatable:hover:not(:disabled) {
    border-color: var(--ds-action);
    color: var(--ds-text);
  }
  .ds-chip--suggestion:active:not(:disabled),
  .ds-chip--creatable:active:not(:disabled) {
    background: var(--ds-action-subtle);
  }
}
</style>
