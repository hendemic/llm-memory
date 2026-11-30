import {
  computed,
  type ComputedRef,
  type MaybeRefOrGetter,
  onScopeDispose,
  type Ref,
  shallowRef,
  toValue,
  watch,
} from "vue";
import { type DsListGroup, type DsRunPosition, dsIndexGroups } from "./listGroups";

export interface UseListSelectionOptions<T, Id extends string, G extends string> {
  /** The rows, grouped and in render order. */
  groups: MaybeRefOrGetter<readonly DsListGroup<T, G>[]>;
  itemKey: (item: T) => Id;
  /**
   * Whether a plain click toggles its row (touch: there are no modifier keys) or
   * replaces the selection with it (desktop). Leave it unset to decide automatically:
   * on a device whose primary pointer is coarse (a phone, a tablet) every click
   * toggles; elsewhere it's decided per click from the pointer that made it, so touch
   * and pen toggle and a mouse replaces (a touchscreen laptop).
   */
  toggleOnTap?: MaybeRefOrGetter<boolean | undefined>;
  /**
   * The list's container. A click on its background (not on a row, a control, or
   * anything marked `data-ds-selection-keep`, such as `DsSelectionBar`) clears.
   */
  root?: Readonly<Ref<HTMLElement | null | undefined>>;
  /** Escape clears the selection. Default `true`. */
  clearOnEscape?: boolean;
  /**
   * How far a Shift range (Shift-click, Shift+Arrow, Shift+Space) reaches.
   * - `group` (default): within one group; a range to a row in another group just
   *   selects that row.
   * - `all`: across groups, in render order, the way a range runs over the headings
   *   of a document. Bound it with `rangeScope`.
   */
  ranges?: "group" | "all";
  /**
   * With `ranges: "all"`, which larger unit each group belongs to (e.g. the grocer
   * of a heading group). A range never reaches from one scope into another: it
   * behaves like a range into another group under `ranges: "group"`. Unset, every
   * group shares one scope.
   */
  rangeScope?: (group: G) => string;
}

export interface DsListSelection<Id extends string = string, G extends string = string> {
  selected: Readonly<Ref<ReadonlySet<Id>>>;
  /** Selected rows that are still in the list. */
  count: ComputedRef<number>;
  /** Where the next Shift range starts. */
  anchor: Readonly<Ref<Id | null>>;
  isSelected: (id: Id) => boolean;
  /** Position in a run of adjacent selected rows; `undefined` when not selected. */
  runPosition: (id: Id) => DsRunPosition | undefined;
  set: (ids: Iterable<Id>) => void;
  toggle: (id: Id) => void;
  clear: () => void;
  /** Selects every row of `group`, or of every group. */
  selectAll: (group?: G) => void;
  /** Moves keyboard focus to a row (and makes it the tab stop). */
  focusRow: (id: Id) => void;
  /**
   * Props for a row's root element: `role="row"`, `aria-selected`, a roving
   * `tabindex` (one tab stop per group) and the click/keyboard handlers. Bind them
   * with `v-bind`. `DsSortableList` does this for you.
   */
  rowAttrs: (id: Id) => Record<string, unknown>;
}

/** Descendants that act on their own and so never select the row they sit in. */
const ROW_CONTROLS =
  'button, a[href], input, select, textarea, label, [role="checkbox"], [role="button"], [data-ds-row-control]';

/** A click that landed on a control inside `row` rather than on the row itself. */
export function dsIsRowControl(target: EventTarget | null, row: Element): boolean {
  if (!(target instanceof Element)) return false;
  const control = target.closest(ROW_CONTROLS);
  return control !== null && control !== row && row.contains(control);
}

// Which pointer made the last press, for browsers whose `click` isn't a PointerEvent.
let lastPointerType = "mouse";
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (e) => (lastPointerType = e.pointerType), { capture: true, passive: true });
}
const clickPointerType = (e: MouseEvent) =>
  ("pointerType" in e && typeof e.pointerType === "string" && e.pointerType) || lastPointerType;

// A coarse primary pointer means a touch device. The pointer type a synthesized
// click reports after a tap isn't reliable on every mobile browser (it can come
// through empty or as "mouse"), and a phone has no modifier keys to replace with
// anyway, so there the form factor decides rather than the event.
const primaryPointerIsCoarse = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

let instances = 0;

/**
 * Multi-selection for grouped lists, kept separate from any "checked" or "done"
 * state the rows also have:
 *
 * - Desktop: a click selects one row, Cmd/Ctrl-click toggles one, Shift-click
 *   selects the range from the anchor (within one group, or across groups with
 *   `ranges: "all"`, bounded by `rangeScope`).
 * - Touch: a tap toggles (always, on a phone or tablet; see `toggleOnTap`).
 * - Keyboard: rows are a roving-tabindex grid, one tab stop per group. Arrow keys
 *   and Home/End move, Shift+Arrow extends, Space toggles (Shift+Space: range),
 *   Cmd/Ctrl+A selects the group.
 * - Escape, and a click on the list background (`root`), clear.
 *
 * Ids that disappear from the groups (deleted, filtered out) drop out of the
 * selection on their own. Before removing the selected item, clear the selection
 * so anything bound to it unmounts first.
 */
export function useListSelection<T, Id extends string, G extends string>(
  options: UseListSelectionOptions<T, Id, G>
): DsListSelection<Id, G> {
  const { itemKey, root, clearOnEscape = true, ranges = "group", rangeScope } = options;
  const scope = `ds-sel-${++instances}`;
  const index = computed(() => dsIndexGroups(options.groups, itemKey));
  const selected = shallowRef<ReadonlySet<Id>>(new Set());
  const anchor: Ref<Id | null> = shallowRef(null);
  const focused: Ref<Id | null> = shallowRef(null);

  // Drop ids that left the list, so counts and runs stay truthful.
  watch(index, (next) => {
    const kept = [...selected.value].filter((id) => next.byId.has(id));
    if (kept.length !== selected.value.size) selected.value = new Set(kept);
    if (anchor.value !== null && !next.byId.has(anchor.value)) anchor.value = null;
  });

  const count = computed(() => [...selected.value].filter((id) => index.value.byId.has(id)).length);
  const isSelected = (id: Id) => selected.value.has(id);

  const runs = computed(() => {
    const out = new Map<Id, DsRunPosition>();
    for (const g of index.value.groups) {
      g.ids.forEach((id, i) => {
        if (!selected.value.has(id)) return;
        const above = i > 0 && selected.value.has(g.ids[i - 1] as Id);
        const below = i < g.ids.length - 1 && selected.value.has(g.ids[i + 1] as Id);
        out.set(id, above && below ? "middle" : above ? "last" : below ? "first" : "single");
      });
    }
    return out;
  });

  const set = (ids: Iterable<Id>) => (selected.value = new Set(ids));
  const clear = () => {
    if (selected.value.size) selected.value = new Set();
    anchor.value = null;
  };
  function toggle(id: Id) {
    const next = new Set(selected.value);
    if (!next.delete(id)) next.add(id);
    selected.value = next;
    anchor.value = id;
  }
  function selectAll(group?: G) {
    const groups = index.value.groups.filter((g) => group === undefined || g.key === group);
    set(groups.flatMap((g) => g.ids));
  }
  /** Replaces the selection with anchor..id; `false` when `ranges` doesn't let them join. */
  function selectRange(from: Id, to: Id): boolean {
    const { byId, flat, groups } = index.value;
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b) return false;
    if (a.group === b.group) {
      const ids = groups.find((g) => g.key === a.group)?.ids ?? [];
      set(ids.slice(Math.min(a.index, b.index), Math.max(a.index, b.index) + 1));
      return true;
    }
    if (ranges === "group") return false;
    const scope = rangeScope?.(a.group);
    if (rangeScope && rangeScope(b.group) !== scope) return false;
    // Groups of another scope sitting between the two ends stay out.
    const span = flat.slice(Math.min(a.flat, b.flat), Math.max(a.flat, b.flat) + 1);
    const inScope = (id: Id) => {
      const group = byId.get(id)?.group;
      return group !== undefined && rangeScope?.(group) === scope;
    };
    set(rangeScope ? span.filter(inScope) : span);
    return true;
  }
  function selectOnly(id: Id) {
    set([id]);
    anchor.value = id;
  }

  function focusRow(id: Id) {
    focused.value = id;
    const el = document.querySelector<HTMLElement>(`[data-ds-sel="${scope}"][data-ds-row-id="${CSS.escape(id)}"]`);
    el?.focus();
  }

  const rowId = (e: Event) => (e.currentTarget as HTMLElement).dataset.dsRowId as Id | undefined;

  function onClick(e: MouseEvent) {
    const id = rowId(e);
    const row = e.currentTarget as HTMLElement;
    if (!id || e.defaultPrevented || dsIsRowControl(e.target, row)) return;
    if (e.shiftKey && anchor.value !== null && selectRange(anchor.value, id)) return;
    const forced = toValue(options.toggleOnTap);
    const tap = forced ?? (primaryPointerIsCoarse() || clickPointerType(e) !== "mouse");
    if (e.metaKey || e.ctrlKey || tap) toggle(id);
    else selectOnly(id);
  }

  function onKeydown(e: KeyboardEvent) {
    const id = rowId(e);
    if (!id || e.target !== e.currentTarget || e.altKey) return;
    const { flat, byId } = index.value;
    const at = byId.get(id)?.flat ?? -1;
    const moveTo = (next: Id | undefined) => {
      if (next === undefined) return;
      e.preventDefault();
      focusRow(next);
      if (!e.shiftKey) return;
      const from = anchor.value ?? id;
      if (!selectRange(from, next)) selectOnly(next);
      else anchor.value = from;
    };
    switch (e.key) {
      case "ArrowDown":
        return moveTo(flat[at + 1]);
      case "ArrowUp":
        return moveTo(flat[at - 1]);
      case "Home":
        return moveTo(flat[0]);
      case "End":
        return moveTo(flat[flat.length - 1]);
      case " ":
        e.preventDefault();
        if (e.shiftKey && anchor.value !== null && selectRange(anchor.value, id)) return;
        return toggle(id);
      case "a":
      case "A":
        if (!(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        return selectAll(byId.get(id)?.group);
    }
  }

  function onFocus(e: FocusEvent) {
    const id = rowId(e);
    if (id && e.target === e.currentTarget) focused.value = id;
  }

  // One tab stop per group: the focused row, else the first selected, else the first.
  const tabStops = computed(() => {
    const stops = new Set<Id>();
    for (const g of index.value.groups) {
      const stop =
        (focused.value !== null && g.ids.includes(focused.value) ? focused.value : undefined) ??
        g.ids.find((id) => selected.value.has(id)) ??
        g.ids[0];
      if (stop !== undefined) stops.add(stop);
    }
    return stops;
  });

  const rowAttrs = (id: Id) => ({
    role: "row",
    "aria-selected": selected.value.has(id) ? "true" : "false",
    tabindex: tabStops.value.has(id) ? 0 : -1,
    "data-ds-sel": scope,
    "data-ds-row-id": id,
    onClick,
    onKeydown,
    onFocus,
  });

  // ── Clearing ───────────────────────────────────────────────────────────
  function onEscape(e: KeyboardEvent) {
    if (e.key === "Escape" && !e.defaultPrevented && selected.value.size) clear();
  }
  function onBackgroundClick(e: MouseEvent) {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(`[data-ds-row-id], [data-ds-selection-keep], ${ROW_CONTROLS}`)) return;
    clear();
  }
  if (clearOnEscape && typeof window !== "undefined") window.addEventListener("keydown", onEscape);
  if (root) {
    watch(
      root,
      (el, prev) => {
        prev?.removeEventListener("click", onBackgroundClick);
        el?.addEventListener("click", onBackgroundClick);
      },
      { immediate: true }
    );
  }
  onScopeDispose(() => {
    if (typeof window !== "undefined") window.removeEventListener("keydown", onEscape);
    root?.value?.removeEventListener("click", onBackgroundClick);
  });

  return {
    selected,
    count,
    anchor,
    isSelected,
    runPosition: (id) => runs.value.get(id),
    set,
    toggle,
    clear,
    selectAll,
    focusRow,
    rowAttrs,
  };
}
