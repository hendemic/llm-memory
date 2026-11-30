<script setup lang="ts">
import { ToastProvider, ToastViewport } from "reka-ui";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { DS_BREAKPOINT_MD } from "../composables/useMediaQuery";
import { useToaster } from "../composables/useToaster";
import DsToast from "./DsToast.vue";

/**
 * Renders toasts: the `useToaster()` queue, plus any `DsToast` placed in the default
 * slot (toasts driven by app state, like a PWA update prompt). Mount one, near the
 * app root.
 *
 * Placement:
 * - Desktop (48rem up, `DS_BREAKPOINT_MD`): bottom-right.
 * - Mobile (below 48rem): top-center under the safe-area inset, or with
 *   `mobile-placement="bottom"` bottom-center above the dock, clear of the home
 *   indicator. Set `--ds-dock-clearance` on an ancestor to the dock's height plus its
 *   gap and its own bottom safe-area padding; bottom placement takes the larger of
 *   the clearance and the safe-area inset rather than stacking both.
 *
 * Swipe to dismiss follows the placement: right on desktop, up from the top, down
 * from the bottom.
 *
 * The viewport is teleported to `<body>` so it stacks above everything at
 * `--ds-z-toast`; the resolved color scheme where the toaster is mounted is carried
 * across, so a toaster inside a theme island keeps its theme. `contained` skips the
 * teleport and positions the toasts inside the nearest positioned ancestor instead
 * (previews, device frames).
 */
defineOptions({ inheritAttrs: false });

const {
  mobilePlacement = "top",
  label = "Notifications",
  contained = false,
  queue = true,
} = defineProps<{
  mobilePlacement?: "top" | "bottom";
  /** Accessible name of the toast region; reka appends the F8 hotkey hint. */
  label?: string;
  contained?: boolean;
  /** Render the `useToaster()` queue. Turn off for a toaster that only shows slotted toasts. */
  queue?: boolean;
}>();

const { toasts, dismiss } = useToaster();

// Kept in sync with the placement media query in the styles below. Range syntax so
// DS_BREAKPOINT_MD (768px) itself counts as desktop, like the rest of the system.
const mobileQuery = `(width < ${DS_BREAKPOINT_MD})`;
const isMobile = ref(false);
let media: MediaQueryList | undefined;
const onMediaChange = (e: MediaQueryListEvent) => (isMobile.value = e.matches);

const anchor = useTemplateRef<HTMLElement>("anchor");
const scheme = ref<"light" | "dark">();
function readScheme() {
  const cs = anchor.value ? getComputedStyle(anchor.value).colorScheme : "";
  scheme.value = cs === "light" || cs === "dark" ? cs : undefined;
}

onMounted(() => {
  media = window.matchMedia(mobileQuery);
  isMobile.value = media.matches;
  media.addEventListener("change", onMediaChange);
  readScheme();
});
onBeforeUnmount(() => media?.removeEventListener("change", onMediaChange));
// The island's theme can change while the app runs; re-read it whenever a toast shows.
watch(() => toasts.value.length, readScheme);

const swipeDirection = computed(() => {
  if (!isMobile.value) return "right";
  return mobilePlacement === "top" ? "up" : "down";
});

function onOpenChange(id: string, next: boolean) {
  if (!next) dismiss(id);
}
</script>

<template>
  <span ref="anchor" class="ds-toaster__anchor" hidden />
  <ToastProvider :swipe-direction="swipeDirection">
    <slot />
    <template v-if="queue">
      <DsToast
        v-for="t in toasts"
        :key="t.id"
        :open="t.open"
        :tone="t.tone"
        :title="t.title"
        :description="t.description"
        :actions="t.actions"
        :duration="t.duration"
        :dismissible="t.dismissible"
        @update:open="onOpenChange(t.id, $event)"
      />
    </template>
    <Teleport to="body" :disabled="contained">
      <!-- Own element for the theme: ToastViewport's attrs land on its inner list. -->
      <div
        :class="['ds-toaster', `ds-toaster--mobile-${mobilePlacement}`, contained && 'ds-toaster--contained']"
        :data-theme="scheme"
      >
        <ToastViewport class="ds-toaster__viewport" :label="`${label} ({hotkey})`" />
      </div>
    </Teleport>
  </ToastProvider>
</template>

<style>
@layer components {
  .ds-toaster {
    --_width: 22rem;
    --_gutter: var(--ds-space-4);
    position: fixed;
    right: 0;
    bottom: 0;
    z-index: var(--ds-z-toast);
    /* Inherited by the list, so the gaps between toasts don't block the page. */
    pointer-events: none;
  }
  .ds-toaster--contained {
    position: absolute;
  }
  .ds-toaster__viewport {
    --_enter-y: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    box-sizing: border-box;
    width: calc(var(--_width) + 2 * var(--_gutter));
    max-width: 100vw;
    margin: 0;
    padding: var(--_gutter);
    list-style: none;
    outline: none;
  }

  /* Mobile: full width with a small gutter, clear of the notch or the dock.
     48rem = DS_BREAKPOINT_MD; range syntax keeps 768px itself desktop. */
  @media (width < 48rem) {
    .ds-toaster {
      --_gutter: var(--ds-space-3);
      left: 0;
    }
    .ds-toaster__viewport {
      width: 100%;
    }
    .ds-toaster--mobile-top {
      top: 0;
      bottom: auto;
    }
    .ds-toaster--mobile-top .ds-toaster__viewport {
      --_enter-y: -0.5rem;
      /* Newest nearest the edge it arrives from. */
      flex-direction: column-reverse;
      padding-top: calc(var(--_gutter) + env(safe-area-inset-top, 0px));
    }
    /* The dock's clearance already carries its own safe-area padding, so above the
       dock the larger of the two wins instead of stacking both (see DsDialog's sheet
       for the same pattern). Without a dock (clearance 0), the safe area still applies. */
    .ds-toaster--mobile-bottom .ds-toaster__viewport {
      padding-bottom: calc(
        var(--_gutter) + max(var(--ds-dock-clearance, 0px), env(safe-area-inset-bottom, 0px))
      );
    }
  }
}
</style>
