<script setup lang="ts">
import { CircleAlert, Info, X } from "@lucide/vue";
import { type Component } from "vue";
import DsButton from "./DsButton.vue";
import DsIconButton from "./DsIconButton.vue";

export type DsBannerTone = "neutral" | "danger";

/**
 * Full-width system banner in the app chrome: offline, server unreachable, live sync
 * paused. It reports the state of the app, not of the content on screen (that's
 * `DsCallout`), and not a one-off event (that's a toast).
 *
 * - `neutral` — a degraded but working state: offline with cached data, sync paused.
 * - `danger` — a failure that loses work if ignored: saves aren't going through.
 *
 * There is deliberately no warning tone: the palette has no warning color, and coral
 * means "doing something". Pick by consequence — if nothing is lost, it's neutral.
 *
 * Visibility is `v-model:open` (default open) so the banner animates in and out; the
 * consumer owns the timing rules (debounce, re-arming after dismissal). `dismissible`
 * adds a close button that sets `open` to false and emits `dismiss`. A single action
 * goes in `action-label` (emits `action`), or anything in the `action` slot.
 *
 * Place banners in a `DsBannerStack`: the shell's `banner` slot on desktop, above
 * `DsAppBar` on mobile.
 */
const {
  tone = "neutral",
  message,
  actionLabel,
  dismissible = false,
  dismissLabel = "Dismiss",
} = defineProps<{
  tone?: DsBannerTone;
  message?: string;
  actionLabel?: string;
  dismissible?: boolean;
  /** Accessible name of the dismiss button; name what's dismissed if it's ambiguous. */
  dismissLabel?: string;
}>();

const open = defineModel<boolean>("open", { default: true });
const emit = defineEmits<{ dismiss: []; action: [] }>();

defineSlots<{
  default?: () => unknown;
  icon?: () => unknown;
  action?: () => unknown;
}>();

const defaultIcons: Record<DsBannerTone, Component> = { neutral: Info, danger: CircleAlert };

function dismiss() {
  open.value = false;
  emit("dismiss");
}
</script>

<template>
  <!-- The live region stays mounted so screen readers announce the banner when it opens. -->
  <div :class="['ds-banner', `ds-banner--${tone}`]" role="status" aria-live="polite">
    <Transition name="ds-banner">
      <div v-if="open" class="ds-banner__collapse">
        <div class="ds-banner__clip">
          <div class="ds-banner__inner">
            <span class="ds-banner__icon" aria-hidden="true">
              <slot name="icon"><component :is="defaultIcons[tone]" :size="18" :stroke-width="1.75" /></slot>
            </span>
            <span class="ds-banner__message"><slot>{{ message }}</slot></span>
            <span v-if="$slots.action || actionLabel" class="ds-banner__action">
              <slot name="action">
                <DsButton size="sm" @click="emit('action')">{{ actionLabel }}</DsButton>
              </slot>
            </span>
            <DsIconButton v-if="dismissible" class="ds-banner__dismiss" :label="dismissLabel" @click="dismiss">
              <X :size="18" :stroke-width="1.75" />
            </DsIconButton>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style>
@layer components {
  .ds-banner {
    display: grid;
    color: var(--ds-text);
    font-family: var(--ds-font-sans);
  }
  /* A grid track that animates between 0fr and 1fr collapses the banner to its real
     height without measuring it. */
  .ds-banner__collapse {
    display: grid;
    grid-template-rows: 1fr;
  }
  .ds-banner__clip {
    min-height: 0;
    overflow: hidden;
  }
  /* As tall as the dismiss button whether or not there is one, so a stack of mixed
     banners has even rows. */
  .ds-banner__inner {
    display: flex;
    align-items: center;
    gap: var(--ds-space-3);
    box-sizing: border-box;
    min-height: calc(var(--ds-control-height) + 2 * var(--ds-space-1) + 1px);
    padding: var(--ds-space-1) var(--ds-space-2) var(--ds-space-1) var(--ds-space-4);
    border-bottom: 1px solid var(--ds-border);
    background: var(--ds-surface);
  }
  .ds-banner__icon {
    display: inline-flex;
    flex: none;
    color: var(--ds-icons);
  }
  .ds-banner__message {
    flex: 1;
    min-width: 0;
    padding: var(--ds-space-2) 0;
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
  }
  .ds-banner__action {
    display: inline-flex;
    flex: none;
  }
  .ds-banner__dismiss {
    flex: none;
  }

  /* Danger tints over the chrome's surface rather than replacing it, so the band still
     reads as part of the app frame. */
  .ds-banner--danger .ds-banner__inner {
    background:
      linear-gradient(var(--ds-danger-subtle), var(--ds-danger-subtle)),
      var(--ds-surface);
  }
  .ds-banner--danger .ds-banner__icon {
    color: var(--ds-danger);
  }

  /* ── Motion ─────────────────────────────────────────────────────────────── */
  .ds-banner-enter-active,
  .ds-banner-leave-active {
    transition:
      grid-template-rows var(--ds-duration-base) var(--ds-ease),
      opacity var(--ds-duration-base) var(--ds-ease);
  }
  .ds-banner-enter-from,
  .ds-banner-leave-to {
    grid-template-rows: 0fr;
    opacity: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-banner-enter-active,
    .ds-banner-leave-active {
      transition: none;
    }
  }
}
</style>
