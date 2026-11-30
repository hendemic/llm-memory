<script setup lang="ts">
import { type DateValue, getLocalTimeZone, parseDate, today as todayIn } from "@internationalized/date";
import { CalendarDays, ChevronLeft, ChevronRight } from "@lucide/vue";
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarHeading,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from "reka-ui";
import { computed, ref, useTemplateRef } from "vue";
import { usePortalScheme } from "../composables/usePortalScheme";
import DsButton from "./DsButton.vue";
import DsIconButton from "./DsIconButton.vue";
import type { IsoDate } from "./DsWeekStrip.vue";
import "../styles/unfold.css";

/**
 * Steps a date range back and forth (e.g. the planner's week). The consumer
 * owns the range and formats `label`; this only emits intent. `showToday`
 * adds a jump-back button, disabled while the range already contains today.
 *
 * **Calendar**: pass `week-start` (the first day of the week on screen) and the label
 * becomes a button that opens a month calendar. Picking any day emits `pick` with the
 * start of that day's week (`week-starts-on`, Sunday by default), so a click anywhere
 * in a week means "this week". The calendar unfolds out of the label pill, which it
 * repeats as its header. In it, the week on screen is plain selection (the neutral
 * inverse fill, as one pill across the row); today is wayfinding; hovering a row
 * previews the week a click would pick.
 */
const {
  label,
  showToday = false,
  atToday = false,
  prevLabel = "Previous",
  nextLabel = "Next",
  weekStart,
  weekStartsOn = 0,
  today,
  locale = "en-US",
  calendarLabel = "Choose a week",
} = defineProps<{
  label: string;
  showToday?: boolean;
  /** The current range contains today, so "Today" has nothing to do. */
  atToday?: boolean;
  prevLabel?: string;
  nextLabel?: string;
  /** First day of the week on screen. Enables the calendar. */
  weekStart?: IsoDate;
  /** 0 = Sunday … 6 = Saturday. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Marks today in the calendar. Defaults to the device's local date. */
  today?: IsoDate;
  locale?: string;
  /** Accessible name for the calendar trigger and grid. */
  calendarLabel?: string;
}>();

const emit = defineEmits<{ prev: []; next: []; today: []; pick: [weekStart: IsoDate] }>();

const open = ref(false);

// The week that contains `date`, as its first day.
function weekOf(date: DateValue): DateValue {
  const weekday = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
  return date.subtract({ days: (weekday - weekStartsOn + 7) % 7 });
}

const calendarValue = computed(() => (weekStart ? parseDate(weekStart) : undefined));
const todayIso = computed(() => today ?? todayIn(getLocalTimeZone()).toString());

function onPick(value: DateValue | undefined) {
  if (!value) return;
  emit("pick", weekOf(value).toString());
  open.value = false;
}

const isSelectedWeek = (dates: ReadonlyArray<DateValue>) => !!weekStart && dates.some((d) => d.toString() === weekStart);

// The panel's top edge sits on the trigger's top edge: a negative offset of its height.
const trigger = useTemplateRef<HTMLElement>("trigger");
const overlap = ref(0);
function onOpenChange(next: boolean) {
  if (next && trigger.value) overlap.value = -trigger.value.offsetHeight;
  open.value = next;
}
const scheme = usePortalScheme(trigger, open);

// The calendar puts focus on the selected day itself.
const preventAutoFocus = (event: Event) => event.preventDefault();
</script>

<template>
  <div class="ds-date-stepper" role="group" :aria-label="label">
    <DsIconButton :label="prevLabel" @click="emit('prev')">
      <ChevronLeft :size="22" :stroke-width="1.75" />
    </DsIconButton>

    <PopoverRoot v-if="weekStart" :open="open" @update:open="onOpenChange">
      <PopoverTrigger as-child>
        <button
          ref="trigger"
          type="button"
          class="ds-date-stepper__label ds-date-stepper__row ds-date-stepper__trigger"
          :aria-label="`${label}. ${calendarLabel}`"
        >
          <CalendarDays :size="16" :stroke-width="1.75" aria-hidden="true" />
          <span aria-live="polite">{{ label }}</span>
        </button>
      </PopoverTrigger>
      <PopoverPortal>
        <!-- Collision flipping is off: a flipped panel would need its header at the bottom. -->
        <PopoverContent
          class="ds-unfold__content ds-date-stepper__content"
          side="bottom"
          align="center"
          :side-offset="overlap"
          :avoid-collisions="false"
          :aria-label="calendarLabel"
          @open-auto-focus="preventAutoFocus"
        >
          <!-- Own element for the theme: PopoverContent doesn't forward arbitrary attrs. -->
          <div class="ds-unfold__shadow" :data-theme="scheme">
            <div class="ds-unfold__panel ds-unfold__panel--center ds-date-stepper__panel">
              <!-- Visual continuation of the trigger; the calendar carries the semantics. -->
              <div
                class="ds-date-stepper__label ds-date-stepper__row ds-date-stepper__header"
                aria-hidden="true"
                @click="onOpenChange(false)"
              >
                <CalendarDays :size="16" :stroke-width="1.75" />
                <span>{{ label }}</span>
              </div>
              <CalendarRoot
                v-slot="{ weekDays, grid }"
                class="ds-calendar"
                :model-value="calendarValue"
                :week-starts-on="weekStartsOn"
                :locale="locale"
                :calendar-label="calendarLabel"
                weekday-format="short"
                fixed-weeks
                prevent-deselect
                initial-focus
                @update:model-value="onPick"
              >
                <CalendarHeader class="ds-calendar__header">
                  <CalendarPrev as-child>
                    <DsIconButton size="sm" label="Previous month">
                      <ChevronLeft :size="18" :stroke-width="1.75" />
                    </DsIconButton>
                  </CalendarPrev>
                  <CalendarHeading class="ds-calendar__heading" />
                  <CalendarNext as-child>
                    <DsIconButton size="sm" label="Next month">
                      <ChevronRight :size="18" :stroke-width="1.75" />
                    </DsIconButton>
                  </CalendarNext>
                </CalendarHeader>
                <CalendarGrid v-for="month in grid" :key="month.value.toString()" class="ds-calendar__grid">
                  <CalendarGridHead>
                    <CalendarGridRow>
                      <CalendarHeadCell v-for="day in weekDays" :key="day" class="ds-calendar__weekday">
                        {{ day }}
                      </CalendarHeadCell>
                    </CalendarGridRow>
                  </CalendarGridHead>
                  <CalendarGridBody>
                    <CalendarGridRow
                      v-for="(dates, i) in month.rows"
                      :key="i"
                      class="ds-calendar__week"
                      :data-selected-week="isSelectedWeek(dates) ? '' : undefined"
                    >
                      <CalendarCell
                        v-for="date in dates"
                        :key="date.toString()"
                        :date="date"
                        class="ds-calendar__cell"
                        :data-ds-today="date.toString() === todayIso ? '' : undefined"
                      >
                        <CalendarCellTrigger :day="date" :month="month.value" class="ds-calendar__day" />
                      </CalendarCell>
                    </CalendarGridRow>
                  </CalendarGridBody>
                </CalendarGrid>
              </CalendarRoot>
            </div>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
    <span v-else class="ds-date-stepper__label ds-date-stepper__row" aria-live="polite">
      <CalendarDays :size="16" :stroke-width="1.75" aria-hidden="true" />
      {{ label }}
    </span>

    <DsIconButton :label="nextLabel" @click="emit('next')">
      <ChevronRight :size="22" :stroke-width="1.75" />
    </DsIconButton>
    <DsButton v-if="showToday" size="sm" :disabled="atToday" @click="emit('today')">Today</DsButton>
  </div>
</template>

<style>
@layer components {
  .ds-date-stepper {
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-1);
  }
  .ds-date-stepper__label {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--ds-space-2);
    min-width: 10rem;
    font-family: var(--ds-font-sans);
    font-size: var(--ds-type-body-size);
    font-weight: var(--ds-type-body-weight);
    font-variant-numeric: tabular-nums;
    color: var(--ds-text);
  }
  /* Shared by the trigger and the panel header so the two line up to the pixel. */
  .ds-date-stepper__row {
    box-sizing: border-box;
    height: var(--ds-control-height);
    padding: 0 var(--ds-space-4);
  }
  /* A ghost pill: bare until hovered. The transparent border matches the panel's edge,
     so the header row inside the panel sits exactly where the trigger's content did. */
  .ds-date-stepper__trigger {
    border: 1px solid transparent;
    border-radius: var(--ds-radius-pill);
    background: transparent;
    cursor: pointer;
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  @media (hover: hover) {
    .ds-date-stepper__trigger:hover {
      background: var(--ds-surface-hover);
    }
  }
  .ds-date-stepper__trigger:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  .ds-date-stepper .ds-button {
    margin-left: var(--ds-space-2);
  }

  /* ── Calendar panel (unfold mechanics in styles/unfold.css) ─────────────── */
  .ds-date-stepper__content {
    --reka-select-trigger-width: var(--reka-popover-trigger-width);
    --reka-select-trigger-height: var(--reka-popover-trigger-height);
    outline: none;
  }
  .ds-date-stepper__header {
    display: flex;
    height: calc(var(--ds-control-height) - 2px);
    cursor: pointer;
  }
  .ds-calendar {
    --_cell: 2.25rem;
    display: flex;
    flex-direction: column;
    gap: var(--ds-space-2);
    padding: 0 var(--ds-space-3) var(--ds-space-3);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-calendar__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ds-space-2);
  }
  .ds-calendar__heading {
    font-size: var(--ds-type-body-size);
    font-weight: var(--ds-type-body-weight);
  }
  /* Separate borders: radii on cells are ignored in the collapsed model. */
  .ds-calendar__grid {
    border-collapse: separate;
    border-spacing: 0;
  }
  .ds-calendar__weekday {
    width: var(--_cell);
    padding-bottom: var(--ds-space-1);
    font-size: var(--ds-type-secondary-size);
    font-weight: var(--ds-type-secondary-weight);
    color: var(--ds-text-muted);
  }
  .ds-calendar__cell {
    padding: 0;
    text-align: center;
  }
  .ds-calendar__day {
    display: inline-grid;
    place-items: center;
    width: var(--_cell);
    height: var(--_cell);
    border-radius: var(--ds-radius-pill);
    font-size: var(--ds-type-body-size);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    outline: none;
  }
  .ds-calendar__day[data-outside-view] {
    color: var(--ds-text-muted);
  }
  .ds-calendar__day:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: calc(-1 * var(--ds-ring-width));
  }

  /* A week is one pill across its row: the cells' fills meet, and the row's end cells
     take the round ends. Days are pills of the same height inside it. */
  .ds-calendar__week > .ds-calendar__cell:first-child {
    border-radius: var(--ds-radius-pill) 0 0 var(--ds-radius-pill);
  }
  .ds-calendar__week > .ds-calendar__cell:last-child {
    border-radius: 0 var(--ds-radius-pill) var(--ds-radius-pill) 0;
  }
  /* Hover previews the week a click would pick. */
  @media (hover: hover) {
    .ds-calendar__week:hover:not([data-selected-week]) > .ds-calendar__cell {
      background: var(--ds-surface-hover);
    }
  }
  /* The week on screen: plain selection, the neutral inverse fill. */
  .ds-calendar__week[data-selected-week] > .ds-calendar__cell {
    background: var(--ds-surface-inverse);
    color: var(--ds-text-on-inverse);
  }
  .ds-calendar__week[data-selected-week] .ds-calendar__day[data-outside-view] {
    color: inherit;
    opacity: 0.6;
  }
  /* Today is orientation: wayfinding text, or a wayfinding day inside the selected week. */
  .ds-calendar__cell[data-ds-today] > .ds-calendar__day {
    color: var(--ds-wayfinding);
  }
  .ds-calendar__week[data-selected-week] > .ds-calendar__cell[data-ds-today] > .ds-calendar__day {
    background: var(--ds-wayfinding);
    color: var(--ds-text-on-wayfinding);
  }
  .ds-calendar__day[data-disabled] {
    color: var(--ds-text-disabled);
    cursor: not-allowed;
  }
}
</style>
