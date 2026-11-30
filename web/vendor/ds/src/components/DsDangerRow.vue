<script setup lang="ts">
import { Info } from "@lucide/vue";
import { useId } from "reka-ui";
import { computed } from "vue";
import DsButton from "./DsButton.vue";

/**
 * One permanent action inside `DsDangerZone`: what it does, and a trailing quiet
 * destructive button. Rows are divided by hairlines.
 *
 * - `blocked-reason` explains why the action isn't available right now ("You're the
 *   sole owner of Home"). The button is disabled and points at the reason with
 *   `aria-describedby`. The line is neutral with a muted icon: nothing is lost by
 *   being blocked, so it isn't danger.
 * - `disabled` greys out the button with no reason shown.
 * - `pending` spins the button while the action runs.
 *
 * The default slot sits under the text for extra detail (the households blocking the
 * action, with links). The `action` slot replaces the button.
 *
 * On narrow containers (under 30rem, measured on the zone, not the viewport) the
 * button moves under the text.
 */
const {
  title,
  description,
  actionLabel,
  blockedReason,
  disabled = false,
  pending = false,
} = defineProps<{
  title: string;
  description?: string;
  actionLabel: string;
  blockedReason?: string;
  disabled?: boolean;
  pending?: boolean;
}>();

const emit = defineEmits<{ action: [] }>();
defineSlots<{ default?: () => unknown; action?: () => unknown }>();

const baseId = useId(undefined, "ds-danger-row");
const reasonId = `${baseId}-reason`;
const descriptionId = `${baseId}-description`;
const describedBy = computed(
  () => [description && descriptionId, blockedReason && reasonId].filter(Boolean).join(" ") || undefined,
);
</script>

<template>
  <div class="ds-danger-row" :data-blocked="blockedReason ? '' : undefined">
    <div class="ds-danger-row__text">
      <span class="ds-danger-row__title">{{ title }}</span>
      <p v-if="description" :id="descriptionId" class="ds-danger-row__description">{{ description }}</p>
      <p v-if="blockedReason" :id="reasonId" class="ds-danger-row__blocked">
        <Info class="ds-danger-row__blocked-icon" :size="16" :stroke-width="1.75" aria-hidden="true" />
        <span>{{ blockedReason }}</span>
      </p>
      <slot />
    </div>
    <div class="ds-danger-row__action">
      <slot name="action">
        <DsButton
          variant="destructive"
          size="sm"
          :disabled="disabled || !!blockedReason"
          :loading="pending"
          :aria-describedby="describedBy"
          @click="emit('action')"
        >
          {{ actionLabel }}
        </DsButton>
      </slot>
    </div>
  </div>
</template>

<style>
@layer components {
  .ds-danger-row {
    --_icon: 1rem;
    display: flex;
    align-items: center;
    gap: var(--ds-space-3) var(--ds-space-4);
    padding: var(--ds-space-4) var(--ds-space-5);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-danger-row + .ds-danger-row {
    border-top: 1px solid var(--ds-border);
  }
  .ds-danger-row__text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: var(--ds-space-1);
    min-width: 0;
  }
  .ds-danger-row__title {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    font-weight: var(--ds-type-body-weight);
  }
  .ds-danger-row__description,
  .ds-danger-row__blocked {
    margin: 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }
  .ds-danger-row__blocked {
    display: flex;
    align-items: flex-start;
    gap: var(--ds-space-1);
    margin-top: var(--ds-space-1);
    color: var(--ds-text);
  }
  /* Centred on the first line, so a wrapped reason keeps the icon beside line one. */
  .ds-danger-row__blocked-icon {
    flex: none;
    width: var(--_icon);
    height: var(--_icon);
    margin-top: calc((1lh - var(--_icon)) / 2);
    color: var(--ds-text-muted);
  }
  .ds-danger-row__action {
    display: flex;
    flex: none;
  }
  @container (width < 30rem) {
    .ds-danger-row {
      flex-direction: column;
      align-items: stretch;
    }
    .ds-danger-row__action {
      justify-content: flex-start;
    }
  }
}
</style>
