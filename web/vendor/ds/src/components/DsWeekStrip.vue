<script setup lang="ts">
import { type ComponentPublicInstance, computed, onBeforeUnmount, ref, useTemplateRef, watch } from "vue";
import { ToggleGroupItem, ToggleGroupRoot } from "reka-ui";

/** Calendar date as `YYYY-MM-DD`. Kept as a plain string so no timezone ever shifts it. */
export type IsoDate = string;

/**
 * Single-row day picker (week view). Built on reka ToggleGroup for roving focus.
 *
 * Day states: `today` is marked in wayfinding; the selected day is a text-colored
 * fill; selected + today fills with wayfinding. Each day's accessible name is its long
 * date ("Tuesday, May 12"), not the raw ISO string.
 *
 * `sticky` pins the strip to the top of its scroll container (as a raised bar with its
 * own background and divider) while the day's content scrolls under it. Pair it with
 * `fade-before`: an element, or a selector, for the first section that isn't about the
 * selected day (e.g. a pool of unscheduled items). As that element comes up within
 * `fade-lead` px of the bottom of the scroll container, the strip fades out and stops
 * taking taps, so it doesn't hang over content it doesn't control. It stays hidden
 * while that element is on screen or scrolled past, and fades back in on the way up.
 * Keyboard focus inside a faded strip shows it again.
 */
const {
  days,
  today,
  locale = "en-US",
  disabled = [],
  sticky = false,
  fadeBefore,
  fadeLead = 250,
} = defineProps<{
  days: ReadonlyArray<IsoDate>;
  today?: IsoDate;
  locale?: string;
  disabled?: ReadonlyArray<IsoDate>;
  sticky?: boolean;
  /** Only with `sticky`. An element or a CSS selector (resolved against the document). */
  fadeBefore?: HTMLElement | string | null;
  /** How far (px) above the bottom of the scroll container the fade triggers. */
  fadeLead?: number;
}>();

const model = defineModel<IsoDate>({ required: true });

// Parsed as UTC and formatted in UTC so the label always matches the string.
const weekdayFmt = computed(() => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }));
const longFmt = computed(
  () => new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
);
const cells = computed(() =>
  days.map((iso) => {
    const date = new Date(`${iso}T00:00:00Z`);
    return {
      iso,
      weekday: weekdayFmt.value.format(date),
      day: date.getUTCDate(),
      long: longFmt.value.format(date),
    };
  })
);

// ── Sticky auto-fade ──────────────────────────────────────────────────────────
const rootRef = useTemplateRef<ComponentPublicInstance>("root");
const faded = ref(false);
let observer: IntersectionObserver | undefined;

/** The container the strip sticks in, which is also what "on screen" means for it. */
function scrollContainer(el: Element): Element | null {
  for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
    if (/auto|scroll|overlay/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

function resolveTarget(): Element | null {
  if (typeof fadeBefore === "string") return document.querySelector(fadeBefore);
  return fadeBefore ?? null;
}

watch(
  [() => sticky, () => fadeBefore, () => fadeLead, () => rootRef.value?.$el as Element | undefined],
  ([isSticky, , lead, el]) => {
    observer?.disconnect();
    observer = undefined;
    faded.value = false;
    const target = resolveTarget();
    if (!isSticky || !target || !(el instanceof Element)) return;
    // A negative bottom margin shrinks the root from below, so the target "intersects"
    // once it's `lead` px inside the container: the strip releases ahead of it rather
    // than clinging on until it's directly underneath.
    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        // Intersecting, or already scrolled above the root: either way it's in view or past.
        faded.value = entry.boundingClientRect.top < (entry.rootBounds?.bottom ?? window.innerHeight);
      },
      { root: scrollContainer(el), rootMargin: `0px 0px -${lead}px 0px` }
    );
    observer.observe(target);
  },
  { flush: "post", immediate: true }
);
onBeforeUnmount(() => observer?.disconnect());

// ToggleGroup "single" lets a click on the active item clear it; a day picker always has a day.
function onUpdate(value: unknown) {
  if (typeof value === "string" && value) model.value = value;
}
</script>

<template>
  <ToggleGroupRoot
    ref="root"
    type="single"
    :model-value="model"
    :class="['ds-week-strip', { 'ds-week-strip--sticky': sticky }]"
    :data-faded="sticky && faded ? '' : undefined"
    :loop="false"
    @update:model-value="onUpdate"
  >
    <ToggleGroupItem
      v-for="cell in cells"
      :key="cell.iso"
      :value="cell.iso"
      :disabled="disabled.includes(cell.iso)"
      class="ds-week-strip__day"
      :data-today="cell.iso === today ? '' : undefined"
      :aria-label="cell.long"
    >
      <span class="ds-week-strip__weekday">{{ cell.weekday }}</span>
      <span class="ds-day">{{ cell.day }}</span>
    </ToggleGroupItem>
  </ToggleGroupRoot>
</template>

<style>
@layer components {
  .ds-week-strip {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    font-family: var(--ds-font-sans);
  }
  /* Raised level (a sticky bar), separated by its divider rather than a shadow: it sits
     flush under the app bar at rest, where a shadow would read as a second edge. */
  .ds-week-strip--sticky {
    position: sticky;
    top: 0;
    z-index: var(--ds-z-raised);
    padding: var(--ds-space-2) var(--ds-space-3);
    border-bottom: 1px solid var(--ds-border);
    background: var(--ds-background);
    transition: opacity var(--ds-duration-base) var(--ds-ease);
  }
  /* :focus-visible, not :focus-within: a tapped day keeps focus, and that mustn't pin
     the strip on screen. Keyboard focus does bring it back. */
  .ds-week-strip--sticky[data-faded]:not(:has(:focus-visible)) {
    opacity: 0;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-week-strip--sticky {
      transition: none;
    }
  }
  .ds-week-strip__day {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--ds-space-2);
    padding: var(--ds-space-1) 0;
    border: 0;
    background: transparent;
    color: var(--ds-text);
    font-family: inherit;
    cursor: pointer;
  }
  .ds-week-strip__day:focus-visible {
    outline: none;
  }
  .ds-week-strip__day:focus-visible .ds-day {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-week-strip__weekday {
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
  }

  /* Day number — also usable standalone for month grids. */
  .ds-day {
    display: inline-grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: var(--ds-radius-pill);
    font-size: var(--ds-type-body-size);
    font-variant-numeric: tabular-nums;
    transition:
      background-color var(--ds-duration-base) var(--ds-ease),
      color var(--ds-duration-base) var(--ds-ease);
  }
  /* Today is orientation (wayfinding). Selection is a neutral high-contrast fill so
     it never competes with today or with action. */
  [data-today] > .ds-day {
    color: var(--ds-wayfinding);
  }
  [data-state="on"] > .ds-day {
    background: var(--ds-text);
    color: var(--ds-background);
  }
  [data-state="on"][data-today] > .ds-day {
    background: var(--ds-wayfinding);
    color: var(--ds-text-on-wayfinding);
  }
  [data-disabled] > .ds-day,
  .ds-week-strip__day[data-disabled] {
    color: var(--ds-text-disabled);
    cursor: not-allowed;
  }
}
</style>
