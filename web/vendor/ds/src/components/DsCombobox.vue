<script setup lang="ts" generic="V extends string | number">
import { Check, Plus } from "@lucide/vue";
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxPortal,
  ComboboxRoot,
} from "reka-ui";
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useTemplateRef, watch } from "vue";
import { usePortalScheme } from "../composables/usePortalScheme";
import {
  type DsComboboxFilter,
  type DsComboboxOption,
  dsComboboxExactMatch,
  dsComboboxFilter,
  dsComboboxOffersCreate,
} from "./combobox";
import DsSpinner from "./DsSpinner.vue";
import { useFieldControl } from "./field";
import "../styles/menu.css";
import "../styles/unfold.css";

defineOptions({ inheritAttrs: false });

/**
 * Type-to-search picker on reka Combobox, with the same chrome as `DsTextField`
 * (edge, sizes, focus edge — never coral). The text box is the query; the model is
 * the chosen option's `value`, or `null`.
 *
 * **Presentation.** By default the list is portaled and *unfolds from the field*: the
 * panel lies over the field, keeps its focused edge and grows from the pill into a
 * container, with the live input showing through its header. It never flips (a flipped
 * panel would need its header at the bottom); instead the list's height is clamped to
 * the room below the field and scrolls. `inline` renders the list in flow under the
 * field instead, for cramped spots (a row inside a dialog, a list) where pushing the
 * content down beats covering it. Either way the field and its list read as one
 * container, like the other select-style fields: inline, the open combobox draws a
 * single focused edge around field and list. Both work inside `DsDialog`: the portaled list is a
 * nested layer, so clicks on it don't count as outside the dialog. Inside a dialog, put
 * focusable `option-actions` in `inline` mode: the dialog traps focus in its own DOM.
 *
 * **Matching.** `filter` decides what matches the query (default: label or any of the
 * option's `keywords`, case-insensitive). An empty query lists everything; the list
 * height is capped and scrolls.
 *
 * **Creating.** Pass `create` to offer "Create "query"" as the last option. It appears
 * only when the query is non-empty, names no existing option, and fewer than
 * `createThreshold` options match (so narrower matches aren't quietly duplicated).
 * `create` may be async: the field shows a spinner and skips its blur cleanup until it
 * settles. Resolve to the new option's value to select it. It should report its own
 * errors; a rejection leaves the typed text in place so the user can retry.
 *
 * **Commit or revert.** Shortly after the field loses focus (120ms, so a click on the
 * list lands first) the text is resolved: an exact label match is selected; empty text
 * sets the model to `null` and emits `clear`; unmatched text reverts to the current
 * selection's label, or — with nothing selected — follows `unmatched`. Call the exposed
 * `commit()` in a submit handler to resolve pending text synchronously.
 *
 * **Keys.** Arrows move through the list and wrap; Enter picks; Enter with the list
 * closed emits `submit`; Escape with the list open closes just the list (not a
 * surrounding dialog or composer); Escape with it closed emits `cancel`.
 *
 * Slots: `leading` (icon), `trailing`, `option` (`{ option, selected }`, the row's
 * label), `option-actions` (`{ option }`, trailing buttons per row, e.g. a kebab
 * `DsMenu`), `edit` (`{ option }`, replaces the row whose value is `editValue`, e.g.
 * an inline rename) and `empty`.
 *
 * It's always a field. For a bare title typed in place that also offers existing
 * values (a heading or group name, no box), use `DsTitleLine` with `suggestions`.
 */
const {
  options,
  placeholder,
  size = "md",
  id,
  invalid = false,
  disabled = false,
  required = false,
  inline = false,
  filter = dsComboboxFilter,
  create,
  createThreshold = 5,
  createLabel = "Create",
  creatingLabel = "Creating…",
  unmatched = "revert",
  emptyText = "No matches",
  autofocus = false,
  openOnFocus = true,
  editValue = null,
} = defineProps<{
  options: ReadonlyArray<DsComboboxOption<V>>;
  placeholder?: string;
  /** `sm` is the dense form for rows and inline editing. */
  size?: "md" | "sm";
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** Render the list in flow under the field instead of unfolding over the page. */
  inline?: boolean;
  filter?: DsComboboxFilter<V>;
  /** Enables the create option. Resolve to the created option's value to select it. */
  create?: (name: string) => V | null | undefined | void | Promise<V | null | undefined | void>;
  /** The create option appears only while fewer than this many options match. */
  createThreshold?: number;
  /** Verb before the query in the create option ("Create "tofu""). */
  createLabel?: string;
  /** Announced while `create` is pending. */
  creatingLabel?: string;
  /**
   * What blur does with text that matches nothing when nothing is selected:
   * `revert` empties the field, `clear` empties it and emits `clear`, `keep` leaves it.
   */
  unmatched?: "revert" | "clear" | "keep";
  emptyText?: string;
  autofocus?: boolean;
  /** Open the list when the field gains focus (it always opens on typing). */
  openOnFocus?: boolean;
  /** The option whose row renders the `edit` slot instead (e.g. mid-rename). */
  editValue?: V | null;
}>();

const model = defineModel<V | null>({ default: null });
/** The text in the field. */
const query = defineModel<string>("query", { default: "" });

const emit = defineEmits<{
  /** An option was picked, or `create` resolved to a new value. */
  select: [value: V];
  /** The field was emptied (or unmatched text dropped, with `unmatched="clear"`). */
  clear: [];
  /** Enter with the list closed: the pick is done, commit the surrounding row. */
  submit: [];
  /** Escape with the list closed: back out of the surrounding row. */
  cancel: [];
}>();

defineSlots<{
  leading?: () => unknown;
  trailing?: () => unknown;
  option?: (props: { option: DsComboboxOption<V>; selected: boolean }) => unknown;
  "option-actions"?: (props: { option: DsComboboxOption<V> }) => unknown;
  edit?: (props: { option: DsComboboxOption<V> }) => unknown;
  empty?: () => unknown;
}>();

// Long enough for a click on the list to land before blur resolves the text.
const BLUR_DELAY = 120;
const CREATE_KEY = "__ds-create__";
const keyOf = (value: V) => `${typeof value}:${value}`;

const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const inputAttrs = computed(() =>
  Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== "class" && key !== "style" && key !== "aria-describedby"),
  ),
);
const control = useFieldControl(() => ({
  id,
  invalid,
  disabled,
  required,
  describedBy: typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : undefined,
}));

// ── Query ↔ selection ─────────────────────────────────────────────────────
const selected = computed(() => options.find((o) => o.value === model.value));
const selectedLabel = computed(() => selected.value?.label ?? "");
// True once the user has typed since the text last matched the selection. Until then
// the field shows the selection's label and the list shows every option.
const dirty = ref(false);
watch(
  selectedLabel,
  (label) => {
    if (!dirty.value) query.value = label;
  },
  { immediate: model.value !== null },
);

const search = computed(() => (dirty.value ? query.value.trim() : ""));
const matches = computed(() => (search.value ? options.filter((o) => filter(o, search.value)) : options));
const offerCreate = computed(
  () => create !== undefined && dsComboboxOffersCreate(options, matches.value.length, search.value, createThreshold),
);
const selectedKey = computed(() => (model.value === null ? "" : keyOf(model.value)));
const navigableKeys = computed(() => [
  ...matches.value.filter((o) => !o.disabled && o.value !== editValue).map((o) => keyOf(o.value)),
  ...(offerCreate.value ? [CREATE_KEY] : []),
]);

// ── Open state and placement ──────────────────────────────────────────────
const open = ref(false);
const creating = ref(false);
const anchor = useTemplateRef<{ $el: HTMLElement }>("anchor");
const fieldEl = computed(() => anchor.value?.$el);
const panel = useTemplateRef<HTMLElement>("panel");
const scheme = usePortalScheme(fieldEl, open);
// A negative side offset equal to the field's height lays the panel over the field.
const overlap = ref(0);

function setOpen(next: boolean) {
  if (next && (control.disabled.value || creating.value)) return;
  if (next && fieldEl.value) overlap.value = -fieldEl.value.offsetHeight;
  open.value = next;
}

// ── Picking, creating, resolving ─────────────────────────────────────────
// A caller may reset the model inside `@select` (an add row clearing itself). That
// can land back on the value it started from, which a watcher wouldn't notice, so
// re-read the selection once the caller has had its turn.
function resyncAfterCaller() {
  void nextTick(() => {
    // A just-created value may not be in `options` yet; keep its typed name until it is.
    if (!dirty.value && (model.value === null || selected.value)) query.value = selectedLabel.value;
  });
}

function pick(option: DsComboboxOption<V>, explicit: boolean) {
  dirty.value = false;
  query.value = option.label;
  setOpen(false);
  if (model.value === option.value && !explicit) return;
  model.value = option.value;
  emit("select", option.value);
  resyncAfterCaller();
}

function clear() {
  dirty.value = false;
  query.value = "";
  model.value = null;
  emit("clear");
}

async function runCreate() {
  const name = query.value.trim();
  if (!name || !create) return;
  setOpen(false);
  creating.value = true;
  try {
    const value = await create(name);
    if (value !== undefined && value !== null) {
      dirty.value = false;
      query.value = name;
      model.value = value;
      emit("select", value);
      resyncAfterCaller();
    }
  } catch {
    // `create` reports its own failure; keeping the text lets the user retry.
  } finally {
    creating.value = false;
  }
}

/** Resolves the typed text now: select an exact match, clear, or revert. */
function commit() {
  window.clearTimeout(blurTimer);
  if (creating.value) return;
  const text = query.value.trim();
  if (!text) return clear();
  const exact = dsComboboxExactMatch(
    options.filter((o) => !o.disabled),
    text,
  );
  if (exact) return pick(exact, false);
  if (selected.value) {
    dirty.value = false;
    query.value = selected.value.label;
    return;
  }
  if (unmatched === "keep") return;
  if (unmatched === "clear") return clear();
  dirty.value = false;
  query.value = "";
}

function onSelect(event: { preventDefault(): void }, option: DsComboboxOption<V>) {
  // Reka would write its own model and close; this component owns both.
  event.preventDefault();
  // Reka emits select for disabled items too (a click still lands on them).
  if (option.disabled) return;
  pick(option, true);
}
function onCreateSelect(event: { preventDefault(): void }) {
  event.preventDefault();
  void runCreate();
}

// ── Blur: commit or revert once focus has really left ─────────────────────
let blurTimer: number | undefined;

// Focus in the field, in the list (row actions, an inline rename), or in a layer
// opened from the list (a row's kebab menu) still counts as being in the combobox.
function focusIsWithin(): boolean {
  const active = document.activeElement;
  if (!(active instanceof Element)) return false;
  const root = fieldEl.value?.parentElement;
  if (root?.contains(active) || panel.value?.contains(active)) return true;
  const ours = panel.value?.closest("[data-dismissable-layer]");
  const theirs = active.closest("[data-dismissable-layer]");
  if (!ours || !theirs) return false;
  const layers = [...document.querySelectorAll("[data-dismissable-layer]")];
  return layers.indexOf(theirs) > layers.indexOf(ours);
}

function scheduleCommit() {
  window.clearTimeout(blurTimer);
  blurTimer = window.setTimeout(() => {
    if (creating.value || focusIsWithin()) return;
    commit();
    setOpen(false);
  }, BLUR_DELAY);
}
function cancelCommit() {
  window.clearTimeout(blurTimer);
}
onBeforeUnmount(cancelCommit);

// ── Keyboard ──────────────────────────────────────────────────────────────
const root = useTemplateRef<{ highlightItem?: (value: string) => void; highlightedElement?: HTMLElement }>("root");
const highlightedKey = () => root.value?.highlightedElement?.dataset.dsKey;

// Capture phase on the field, so these run before reka's own handlers on the input.
function onKeydownCapture(event: KeyboardEvent) {
  if (event.isComposing) return;
  const stop = () => {
    event.preventDefault();
    event.stopPropagation();
  };
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const keys = navigableKeys.value;
    if (!open.value || keys.length === 0) return;
    const down = event.key === "ArrowDown";
    // Reka stops at the ends; the list wraps instead.
    if (highlightedKey() === (down ? keys.at(-1) : keys[0])) {
      stop();
      root.value?.highlightItem?.((down ? keys[0] : keys.at(-1)) ?? "");
    }
  } else if (event.key === "Enter") {
    if (!open.value) {
      stop();
      commit();
      emit("submit");
    } else if (!highlightedKey()) {
      stop();
      commit();
      setOpen(false);
    }
  } else if (event.key === "Escape") {
    if (open.value) {
      // Handled here so the key never reaches a surrounding dialog or composer.
      stop();
      setOpen(false);
    } else {
      emit("cancel");
    }
  }
}

// The whole pill is the hit area, as in DsTextField.
function onFieldPointerDown(event: PointerEvent) {
  const target = event.target;
  if (!(target instanceof Element) || target.closest("input, button, a")) return;
  event.preventDefault();
  fieldEl.value?.querySelector("input")?.focus();
}

defineExpose({
  commit,
  focus: () => fieldEl.value?.querySelector("input")?.focus(),
  close: () => setOpen(false),
});
</script>

<template>
  <ComboboxRoot
    ref="root"
    v-bind="rootAttrs"
    :class="['ds-combobox', inline && 'ds-combobox--inline']"
    :data-unfolded="open && !inline ? '' : undefined"
    :data-inline-open="open && inline ? '' : undefined"
    :data-invalid="control.invalid.value || undefined"
    :model-value="selectedKey"
    :open="open"
    :disabled="control.disabled.value"
    ignore-filter
    :reset-search-term-on-blur="false"
    :reset-search-term-on-select="false"
    :open-on-focus="openOnFocus"
    open-on-click
    @update:open="setOpen"
    @focusout="scheduleCommit"
  >
    <ComboboxAnchor
      ref="anchor"
      :class="['ds-text-field', `ds-text-field--${size}`, 'ds-combobox__field']"
      :data-invalid="control.invalid.value || undefined"
      :data-disabled="control.disabled.value || undefined"
      @pointerdown="onFieldPointerDown"
      @keydown.capture="onKeydownCapture"
    >
      <span v-if="$slots.leading" class="ds-text-field__leading"><slot name="leading" /></span>
      <ComboboxInput
        v-bind="inputAttrs"
        :id="control.id.value"
        v-model="query"
        class="ds-text-field__input"
        :placeholder="placeholder"
        :auto-focus="autofocus"
        :required="control.required.value"
        :aria-invalid="control.invalid.value || undefined"
        :aria-describedby="control.describedBy.value"
        :aria-busy="creating || undefined"
        @input="dirty = true"
        @focus="cancelCommit"
      />
      <span v-if="creating || $slots.trailing" class="ds-text-field__trailing">
        <DsSpinner v-if="creating" size="sm" :label="creatingLabel" />
        <slot name="trailing" />
      </span>
    </ComboboxAnchor>

    <ComboboxPortal :disabled="inline">
      <ComboboxContent
        :class="['ds-combobox__content', !inline && 'ds-unfold__content']"
        :position="inline ? 'inline' : 'popper'"
        side="bottom"
        align="start"
        :side-offset="overlap"
        :avoid-collisions="false"
      >
        <!-- Own element for the theme: reka content doesn't forward arbitrary attrs. -->
        <div
          :class="['ds-combobox__shadow', !inline && 'ds-unfold__shadow']"
          :data-theme="inline ? undefined : scheme"
        >
          <div
            ref="panel"
            :class="['ds-combobox__panel', `ds-combobox__panel--${size}`, !inline && 'ds-unfold__panel']"
            :data-invalid="control.invalid.value || undefined"
            @focusout="scheduleCommit"
          >
            <!-- The live field shows through this gap; the panel's edge wraps it. -->
            <div v-if="!inline" class="ds-combobox__header" aria-hidden="true" />
            <div class="ds-combobox__list ds-unfold__list">
              <template v-for="option in matches" :key="keyOf(option.value)">
                <div
                  v-if="editValue !== null && option.value === editValue && $slots.edit"
                  class="ds-combobox__edit"
                  @keydown.stop
                >
                  <slot name="edit" :option="option" />
                </div>
                <div v-else class="ds-combobox__row">
                  <ComboboxItem
                    :value="keyOf(option.value)"
                    :text-value="option.label"
                    :data-ds-key="keyOf(option.value)"
                    :disabled="option.disabled"
                    class="ds-menu__item ds-combobox__item"
                    @select="(event) => onSelect(event, option)"
                    @mousedown.prevent
                  >
                    <span class="ds-combobox__label">
                      <slot name="option" :option="option" :selected="option.value === model">{{ option.label }}</slot>
                    </span>
                    <ComboboxItemIndicator class="ds-menu__indicator">
                      <Check :size="16" aria-hidden="true" />
                    </ComboboxItemIndicator>
                  </ComboboxItem>
                  <!-- Keys stay here: Enter on a row button must not pick the highlighted option. -->
                  <div v-if="$slots['option-actions']" class="ds-combobox__actions" @keydown.stop>
                    <slot name="option-actions" :option="option" />
                  </div>
                </div>
              </template>
              <ComboboxItem
                v-if="offerCreate"
                :value="CREATE_KEY"
                :text-value="`${createLabel} ${search}`"
                :data-ds-key="CREATE_KEY"
                class="ds-menu__item ds-combobox__item ds-combobox__create"
                @select="onCreateSelect"
                @mousedown.prevent
              >
                <Plus class="ds-combobox__create-icon" :size="16" :stroke-width="2" aria-hidden="true" />
                <span class="ds-combobox__label">
                  <span class="ds-combobox__create-verb">{{ createLabel }}</span> “{{ search }}”
                </span>
              </ComboboxItem>
              <div v-if="matches.length === 0 && !offerCreate" class="ds-combobox__empty">
                <slot name="empty">{{ emptyText }}</slot>
              </div>
            </div>
          </div>
        </div>
      </ComboboxContent>
    </ComboboxPortal>
  </ComboboxRoot>
</template>

<style>
@layer components {
  .ds-combobox {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .ds-combobox__field {
    cursor: text;
  }
  /* Unfolded, the panel draws the edge around field and list as one shape; the field's
     own pill edge would show inside the panel's corners, so it steps back (the width
     stays, so nothing shifts). The repeated class outranks the field's focus and
     invalid rules. */
  .ds-combobox[data-unfolded] > .ds-text-field.ds-combobox__field.ds-combobox__field {
    border-color: transparent;
    background: var(--ds-background);
  }

  /* ── Panel ─────────────────────────────────────────────────────────────── */
  .ds-combobox__panel {
    --_field-height: var(--ds-control-height);
    --_list-max: 15rem;
    box-sizing: border-box;
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-combobox__panel--sm {
    --_field-height: var(--ds-control-height-sm);
  }
  /* unfold.css keys its grow animation on the select's trigger size; hand it the
     combobox's anchor size instead. */
  .ds-combobox__shadow.ds-unfold__shadow {
    --reka-select-trigger-width: var(--reka-combobox-trigger-width);
    --reka-select-trigger-height: var(--reka-combobox-trigger-height);
    /* Deviation from unfold.css: a drop-shadow would be cast through the clear header
       onto the live input. An outer box-shadow is only ever painted outside the border
       box, so the header stays clean. The grow animation's clip hides it until the
       panel has settled. */
    filter: none;
  }
  /* The field is the open control, so the panel keeps its focus edge (never coral). The
     panel itself is clear so the live input shows through its header; the list paints
     the fill. */
  .ds-combobox__panel.ds-unfold__panel {
    --_unfold-edge: var(--ds-ring-width);
    --_unfold-border: var(--ds-border-focus);
    width: var(--reka-combobox-trigger-width);
    min-width: var(--reka-combobox-trigger-width);
    background: transparent;
    box-shadow: var(--ds-shadow-overlay);
  }
  .ds-combobox__panel.ds-unfold__panel[data-invalid] {
    --_unfold-border: var(--ds-danger);
  }
  .ds-combobox__header {
    height: calc(var(--_field-height) - 2 * var(--ds-ring-width));
    pointer-events: none;
  }
  .ds-combobox__list {
    box-sizing: border-box;
    max-height: var(--_list-max);
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--ds-background);
  }
  /* No flip: clamp the list to the room between the field and the viewport edge. */
  .ds-unfold__panel > .ds-combobox__list {
    max-height: min(
      var(--_list-max),
      calc(var(--reka-combobox-content-available-height) - var(--_field-height))
    );
  }

  /* Inline: the list opens in flow and the combobox becomes one container, flat (no
     overlay elevation). The root draws the focused edge around field and list, as the
     unfolded panel does; the field's own edge steps back. The field is pulled out
     over the root's edge by the same width, so its text doesn't move when it opens. */
  .ds-combobox[data-inline-open] {
    border: var(--ds-ring-width) solid var(--ds-border-focus);
    border-radius: var(--ds-radius-container);
    background: var(--ds-background);
  }
  .ds-combobox[data-inline-open][data-invalid] {
    border-color: var(--ds-danger);
  }
  .ds-combobox[data-inline-open] > .ds-text-field.ds-combobox__field.ds-combobox__field {
    margin: calc(-1 * var(--ds-ring-width)) calc(-1 * var(--ds-ring-width)) 0;
    border-color: transparent;
    background: transparent;
  }
  .ds-combobox--inline .ds-combobox__list {
    padding: 0 var(--ds-space-1) var(--ds-space-1);
    background: transparent;
  }

  /* ── Rows ──────────────────────────────────────────────────────────────── */
  .ds-combobox__row {
    display: flex;
    align-items: center;
    gap: var(--ds-space-1);
  }
  .ds-combobox__row > .ds-combobox__item {
    flex: 1;
    min-width: 0;
  }
  .ds-combobox__panel .ds-combobox__item {
    font-size: var(--ds-type-body-size);
    font-weight: var(--ds-type-body-weight);
  }
  /* Rows come and go with every keystroke; re-running the menu's settle-in animation
     on each one would flicker. */
  .ds-combobox__panel .ds-combobox__list .ds-menu__item {
    animation: none;
  }
  .ds-combobox__item[data-disabled] {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .ds-combobox__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ds-combobox__actions {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ds-space-1);
  }
  .ds-combobox__edit {
    padding: var(--ds-space-1) 0;
  }
  .ds-combobox__empty {
    padding: var(--ds-space-2) var(--ds-space-3);
    font-size: var(--ds-type-secondary-size);
    line-height: var(--ds-type-secondary-leading);
    color: var(--ds-text-muted);
  }

  /* Create is an ordinary option row with a plus; no dashed edge (that's reserved for
     the planner's drop cells). */
  .ds-combobox__create {
    justify-content: flex-start;
    gap: var(--ds-space-2);
  }
  .ds-combobox__create-icon {
    flex: none;
    color: var(--ds-icons);
  }
  .ds-combobox__create-verb {
    color: var(--ds-text-muted);
  }
}
</style>
