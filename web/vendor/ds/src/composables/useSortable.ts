import {
  computed,
  type ComputedRef,
  type MaybeRefOrGetter,
  nextTick,
  onScopeDispose,
  type Ref,
  shallowRef,
  toValue,
} from "vue";
import { dsResolvedScheme, dsSetDragImage } from "../components/dragPreview";
import { type DsListGroup, dsIndexGroups } from "./listGroups";
import { type DsListSelection, dsIsRowControl } from "./useListSelection";
import { type DsSortIntent, type DsSortSlot, dsResolveSortIntent, dsSlotAt, dsStepSlot } from "./sortable";

export interface UseSortableOptions<T, Id extends string, G extends string> {
  /** The rows, grouped and in render order. The same source the list renders from. */
  groups: MaybeRefOrGetter<readonly DsListGroup<T, G>[]>;
  itemKey: (item: T) => Id;
  /**
   * Called once per committed drop (or keyboard move) that changes something. Apply
   * it optimistically (`dsApplySortIntent`) and persist it; the list never mutates.
   */
  onIntent: (intent: DsSortIntent<Id, G>) => void;
  /**
   * Dragging a selected row carries the whole selection. Dragging an unselected row
   * carries just that row and clears the selection, so the drag means one thing.
   */
  selection?: Pick<DsListSelection<Id, G>, "selected" | "clear">;
  /** Preview text for a single dragged item. Defaults to `itemsLabel(1)`. */
  labelOf?: (id: Id) => string;
  /** Preview text beside the count for a multi-item drag. Default: "items" / "item". */
  itemsLabel?: (count: number) => string;
  /**
   * What auto-scrolls and is locked during a touch drag. Default: the nearest
   * scrollable ancestor of the pressed row, else the document.
   */
  scrollContainer?: MaybeRefOrGetter<HTMLElement | null | undefined>;
  /** Where a touch drop outside every group lands (at its end), e.g. "unassigned". */
  fallbackGroup?: MaybeRefOrGetter<G | undefined>;
  /**
   * Use HTML5 drag-and-drop (mouse). Default: when the primary pointer is fine and
   * can hover. Touch always uses the long-press path; mobile browsers' own native
   * drag is kept off so the two can't both start.
   */
  nativeDrag?: MaybeRefOrGetter<boolean | undefined>;
  /** Hold time before a touch drag arms. Default 500ms. */
  longPressMs?: number;
  /** Movement that abandons a pending long-press so the page can scroll. Default 8px. */
  moveTolerance?: number;
  /** Distance from the scroll container's edge where a touch drag auto-scrolls. Default 80px. */
  edgeSize?: number;
  /** Auto-scroll speed at the very edge, per frame. Default 12px. */
  maxScrollStep?: number;
  /** A short vibration when a touch drag arms, where supported. Default true. */
  haptics?: boolean;
}

export interface DsSortablePreview<G extends string = string> {
  x: number;
  y: number;
  label: string;
  count: number;
  scheme: "light" | "dark" | undefined;
  /** The group the drag started in: the one list that renders the preview. */
  origin: G;
}

export interface DsSortable<T = unknown, Id extends string = string, G extends string = string> {
  itemKey: (item: T) => Id;
  itemsOf: (group: G) => readonly T[];
  /** The ids in flight, in list order, or `null` when nothing is being dragged. */
  dragging: Readonly<Ref<readonly Id[] | null>>;
  /** The gap under the pointer. */
  target: Readonly<Ref<DsSortSlot<G> | null>>;
  /** What dropping now would commit; `null` for a no-op. The indicator follows this. */
  intent: ComputedRef<DsSortIntent<Id, G> | null>;
  /** The floating touch preview, while a touch drag is armed. */
  preview: Readonly<Ref<DsSortablePreview<G> | null>>;
  /**
   * Groups the current drag has revealed: every group it has targeted, plus any whose
   * `revealAttrs` element it passed over. Empty when nothing is being dragged. Render
   * a group that normally hides (an empty "Uncategorized") while it's in here, so the
   * drag can reach it and it stays put for the rest of the drag.
   */
  revealed: Readonly<Ref<ReadonlySet<G>>>;
  isDragging: (id: Id) => boolean;
  /** Whether the drop indicator belongs in `slot` of `group`. */
  indicatorAt: (group: G, slot: number) => boolean;
  /** Props for each row's root element (drag sources). */
  itemAttrs: (id: Id) => Record<string, unknown>;
  /**
   * Props for each group's container (drop zone). Zones may nest: the innermost zone
   * under the pointer wins, and an outer zone only counts the rows of its own group
   * (wherever they sit inside it), never a nested zone's.
   */
  zoneAttrs: (group: G) => Record<string, unknown>;
  /**
   * Props for an element that reveals `group` (adds it to `revealed`) when a drag
   * passes over it, e.g. the heading a hidden group would show above. Not a drop zone
   * itself; whatever zone it sits in still takes the drop.
   */
  revealAttrs: (group: G) => Record<string, unknown>;
  /** Keyboard move: one step up or down, crossing groups at the ends. */
  step: (id: Id, delta: -1 | 1) => void;
  cancel: () => void;
}

const MIME = "application/x-ds-sortable";
let instances = 0;

function scrollableAncestor(el: Element): HTMLElement {
  const scroller = (function find(node: Element | null): HTMLElement | null {
    if (!node || node === document.body || node === document.documentElement) return null;
    const { overflowY } = getComputedStyle(node);
    const scrolls = (overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight;
    return scrolls && node instanceof HTMLElement ? node : find(node.parentElement);
  })(el.parentElement);
  return scroller ?? (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/**
 * Drag-to-reorder for grouped lists, with cross-group moves and multi-item drags.
 * Emits intent through `onIntent` and never touches data.
 *
 * Desktop (HTML5 drag): the row under the pointer splits at its midpoint into the gap
 * above and below; anywhere else in a group's zone (its empty area, the space below
 * the last row) resolves to the nearest gap, down to "end of group". A multi-item
 * drag uses the drag preview pill ("3 items") as its drag image.
 *
 * Touch: a 500ms long-press arms the drag, and moving more than 8px first cancels
 * it, so scrolling still works. Once armed the scroll container is locked, the
 * device ticks (vibrate), a `DsDragPreview` follows the finger, the container
 * auto-scrolls near its edges, and the click the browser synthesizes on release is
 * swallowed. Mouse pointers never take this path.
 *
 * Either way the drop commits the indicator's gap, so what you see is what lands,
 * and every drop or drag end resets all state. `DsSortableList` renders a group
 * with all of this wired up; for a custom list, bind `zoneAttrs(group)` on the
 * group's container and `itemAttrs(id)` on each row.
 *
 * Zones nest, innermost first: a section can be the zone for its top group while
 * each sub-group inside it is its own zone, and only the section's own space (its
 * heading, the gaps between sub-groups) lands in the top group. A group that hides
 * while empty can be brought back mid-drag through `revealed`: targeting it, or
 * passing over an element bound with `revealAttrs(group)`, reveals it until the drag
 * ends.
 */
export function useSortable<T, Id extends string, G extends string>(
  options: UseSortableOptions<T, Id, G>
): DsSortable<T, Id, G> {
  const {
    itemKey,
    onIntent,
    selection,
    labelOf,
    itemsLabel = (n: number) => (n === 1 ? "item" : "items"),
    longPressMs = 500,
    moveTolerance = 8,
    edgeSize = 80,
    maxScrollStep = 12,
    haptics = true,
  } = options;
  const scope = `ds-sort-${++instances}`;
  const index = computed(() => dsIndexGroups(options.groups, itemKey));
  const itemsOf = (group: G) => toValue(options.groups).find((g) => g.key === group)?.items ?? [];

  const dragging = shallowRef<readonly Id[] | null>(null);
  const draggingSet = computed(() => new Set(dragging.value ?? []));
  const target = shallowRef<DsSortSlot<G> | null>(null);
  const preview = shallowRef<DsSortablePreview<G> | null>(null);
  const revealed = shallowRef<ReadonlySet<G>>(new Set());
  const intent = computed(() =>
    dragging.value && target.value ? dsResolveSortIntent(index.value, dragging.value, target.value) : null
  );

  // Fine pointer + hover = a mouse is the primary input, so HTML5 drag is safe to enable.
  const finePointer = shallowRef(false);
  if (typeof window !== "undefined") {
    const mql = window.matchMedia("(hover: hover) and (pointer: fine)");
    finePointer.value = mql.matches;
    const onChange = (e: MediaQueryListEvent) => (finePointer.value = e.matches);
    mql.addEventListener("change", onChange);
    onScopeDispose(() => mql.removeEventListener("change", onChange));
  }
  const nativeDrag = computed(() => toValue(options.nativeDrag) ?? finePointer.value);

  function reveal(group: G) {
    if (!revealed.value.has(group)) revealed.value = new Set([...revealed.value, group]);
  }
  function setTarget(next: DsSortSlot<G> | null) {
    if (next) reveal(next.group);
    const cur = target.value;
    if (cur === next || (cur && next && cur.group === next.group && cur.slot === next.slot)) return;
    target.value = next;
  }

  const zoneDepth = new Map<G, number>();
  function reset() {
    dragging.value = null;
    target.value = null;
    if (revealed.value.size) revealed.value = new Set();
    zoneDepth.clear();
  }
  function commit() {
    const pending = intent.value;
    reset();
    if (pending) onIntent(pending);
  }

  /** What a drag from `id` carries: the selection if `id` is in it, else just `id`. */
  function carried(id: Id): Id[] {
    const selected = selection?.selected.value;
    if (selected?.has(id)) return index.value.flat.filter((x) => selected.has(x));
    selection?.clear();
    return [id];
  }
  const previewLabel = (ids: readonly Id[]) => {
    const [first] = ids;
    return ids.length === 1 && first !== undefined && labelOf ? labelOf(first) : itemsLabel(ids.length);
  };

  const zoneOf = (el: Element | null) => el?.closest<HTMLElement>(`[data-ds-sortable="${scope}"][data-ds-sort-zone]`);
  const groupOf = (zone: HTMLElement) => zone.dataset.dsSortZone as G;
  // A zone's rows are its own group's, wherever they sit inside it: a nested zone of
  // the same group still counts, one of another group doesn't.
  const rowsIn = (zone: HTMLElement) =>
    Array.from(zone.querySelectorAll(`[data-ds-sortable="${scope}"][data-ds-sort-id]`)).filter((row) => {
      const own = zoneOf(row);
      return own === zone || (own !== null && own !== undefined && groupOf(own) === groupOf(zone));
    });
  const revealOf = (el: Element | null) =>
    el?.closest<HTMLElement>(`[data-ds-sortable="${scope}"][data-ds-sort-reveal]`)?.dataset.dsSortReveal as G | undefined;
  const idOf = (e: Event) => (e.currentTarget as HTMLElement).dataset.dsSortId as Id;

  // ── Row: drag source ─────────────────────────────────────────────────────
  let pressOnControl = false;
  let pressPointer = "mouse";
  function onPointerdownCapture(e: PointerEvent) {
    pressOnControl = dsIsRowControl(e.target, e.currentTarget as Element);
    pressPointer = e.pointerType;
  }
  function onDragstart(e: DragEvent) {
    // Controls inside the row (checkbox, delete) never start a drag, and a touch
    // press belongs to the long-press path even on hybrid devices.
    if (pressOnControl || press || touchActive) {
      e.preventDefault();
      return;
    }
    const row = e.currentTarget as HTMLElement;
    const ids = carried(idOf(e));
    dragging.value = ids;
    const transfer = e.dataTransfer;
    if (!transfer) return;
    transfer.effectAllowed = "move";
    transfer.setData(MIME, ids.join("\n"));
    if (ids.length > 1) dsSetDragImage(e, { label: itemsLabel(ids.length), count: ids.length }, row);
  }
  function onKeydown(e: KeyboardEvent) {
    if (!e.altKey || e.target !== e.currentTarget) return;
    const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    step(idOf(e), delta);
  }
  function onContextmenu(e: Event) {
    // Android opens the context menu on long-press; the press is a drag here.
    if (pressPointer !== "mouse") e.preventDefault();
  }
  function onTouchmove(e: TouchEvent) {
    // A blocking listener on the row itself: the browser has to ask before it scrolls
    // a gesture that started here, so an armed drag can refuse.
    if (touchActive && e.cancelable) e.preventDefault();
  }

  // ── Zone: drop target ────────────────────────────────────────────────────
  function onDragenter(e: DragEvent) {
    if (!dragging.value) return;
    e.preventDefault();
    const group = groupOf(e.currentTarget as HTMLElement);
    zoneDepth.set(group, (zoneDepth.get(group) ?? 0) + 1);
  }
  function onDragover(e: DragEvent) {
    if (!dragging.value) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const zone = e.currentTarget as HTMLElement;
    // The event bubbles out of any zone nested in this one, which has already set the
    // target; only the innermost zone under the pointer counts.
    if (e.target instanceof Element && zoneOf(e.target) !== zone) return;
    setTarget({ group: groupOf(zone), slot: dsSlotAt(rowsIn(zone), e.clientY) });
  }
  function onDragleave(e: DragEvent) {
    if (!dragging.value) return;
    const group = groupOf(e.currentTarget as HTMLElement);
    const depth = (zoneDepth.get(group) ?? 0) - 1;
    if (depth > 0) return void zoneDepth.set(group, depth);
    zoneDepth.delete(group);
    if (target.value?.group === group) setTarget(null);
  }
  function onDrop(e: DragEvent) {
    if (!dragging.value) return;
    e.preventDefault();
    commit();
  }

  // ── Reveal trigger ───────────────────────────────────────────────────────
  function onRevealDrag(e: DragEvent) {
    if (!dragging.value) return;
    const group = (e.currentTarget as HTMLElement).dataset.dsSortReveal as G | undefined;
    if (group !== undefined) reveal(group);
  }

  // ── Touch: long-press drag ───────────────────────────────────────────────
  let press: { pointerId: number; id: Id; x: number; y: number; row: HTMLElement; timer: number } | null = null;
  let touchActive = false;
  let pointer = { x: 0, y: 0 };
  let frame = 0;
  let scroller: HTMLElement | null = null;
  let restore: (() => void) | null = null;
  let suppressClickUntil = 0;

  function onPointerdown(e: PointerEvent) {
    if (e.pointerType === "mouse" || !e.isPrimary || press || touchActive) return;
    const row = e.currentTarget as HTMLElement;
    if (dsIsRowControl(e.target, row)) return;
    press = {
      pointerId: e.pointerId,
      id: idOf(e),
      x: e.clientX,
      y: e.clientY,
      row,
      timer: window.setTimeout(arm, longPressMs),
    };
    document.addEventListener("pointermove", onPointermove, { passive: false });
    document.addEventListener("pointerup", onPointerup);
    document.addEventListener("pointercancel", onPointercancel);
  }

  function arm() {
    if (!press) return;
    const { row, x, y } = press;
    const ids = carried(press.id);
    const origin = index.value.byId.get(press.id)?.group;
    if (origin === undefined) return endTouch();
    touchActive = true;
    dragging.value = ids;
    pointer = { x, y };
    preview.value = { x, y, label: previewLabel(ids), count: ids.length, scheme: dsResolvedScheme(row), origin };

    // Two locks because browsers disagree: cancelling touchmove stops the gesture
    // from becoming a scroll (Chrome, Safari); overflow: hidden stops scrolling where
    // touchmove emulation doesn't fire (Firefox's responsive mode). Auto-scroll uses
    // scrollBy, which overflow: hidden doesn't block.
    scroller = toValue(options.scrollContainer) ?? scrollableAncestor(row);
    const locked = scroller;
    const prevOverflow = locked.style.overflow;
    const prevSelect = document.body.style.userSelect;
    locked.style.overflow = "hidden";
    document.body.style.userSelect = "none";
    document.addEventListener("touchmove", blockTouch, { passive: false });
    restore = () => {
      locked.style.overflow = prevOverflow;
      document.body.style.userSelect = prevSelect;
      document.removeEventListener("touchmove", blockTouch);
    };

    if (haptics) {
      try {
        navigator.vibrate?.(15);
      } catch {
        // Some browsers throw without a user gesture; the tick is optional.
      }
    }
    hitTest();
    frame = requestAnimationFrame(autoScroll);
  }

  function blockTouch(e: TouchEvent) {
    if (e.cancelable) e.preventDefault();
  }

  function hitTest() {
    const hit = document.elementFromPoint(pointer.x, pointer.y);
    const revealing = revealOf(hit);
    if (revealing !== undefined) reveal(revealing);
    const zone = zoneOf(hit);
    if (zone) return setTarget({ group: groupOf(zone), slot: dsSlotAt(rowsIn(zone), pointer.y) });
    const fallback = toValue(options.fallbackGroup);
    setTarget(fallback === undefined ? null : { group: fallback, slot: itemsOf(fallback).length });
  }

  function autoScroll() {
    if (!touchActive || !scroller) return;
    const isPage = scroller === document.scrollingElement || scroller === document.documentElement;
    const rect = isPage ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
    const fromTop = pointer.y - rect.top;
    const fromBottom = rect.bottom - pointer.y;
    const speed = (dist: number) => Math.ceil(maxScrollStep * (1 - Math.max(0, dist) / edgeSize));
    const step = fromTop < edgeSize ? -speed(fromTop) : fromBottom < edgeSize ? speed(fromBottom) : 0;
    if (step) {
      scroller.scrollBy(0, step);
      hitTest();
    }
    frame = requestAnimationFrame(autoScroll);
  }

  function onPointermove(e: PointerEvent) {
    if (!press || e.pointerId !== press.pointerId) return;
    if (!touchActive) {
      const moved = Math.max(Math.abs(e.clientX - press.x), Math.abs(e.clientY - press.y));
      if (moved > moveTolerance) endTouch();
      return;
    }
    e.preventDefault();
    pointer = { x: e.clientX, y: e.clientY };
    const current = preview.value;
    if (current) preview.value = { ...current, x: e.clientX, y: e.clientY };
    hitTest();
  }
  function onPointerup(e: PointerEvent) {
    if (press && e.pointerId !== press.pointerId) return;
    if (touchActive) commit();
    endTouch();
  }
  function onPointercancel(e: PointerEvent) {
    if (press && e.pointerId !== press.pointerId) return;
    if (touchActive) reset();
    endTouch();
  }

  function endTouch() {
    const wasActive = touchActive;
    if (press) clearTimeout(press.timer);
    press = null;
    touchActive = false;
    cancelAnimationFrame(frame);
    restore?.();
    restore = null;
    scroller = null;
    preview.value = null;
    document.removeEventListener("pointermove", onPointermove);
    document.removeEventListener("pointerup", onPointerup);
    document.removeEventListener("pointercancel", onPointercancel);
    // The release synthesizes a click on whatever is under the finger; it isn't one.
    if (wasActive) suppressClickUntil = performance.now() + 100;
  }

  function swallowClick(e: MouseEvent) {
    if (performance.now() > suppressClickUntil) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  // Any drop or drag end anywhere resets: an optimistic re-render can unmount the
  // source before its own dragend fires. `drop` listens in the bubble phase so the
  // zone's handler commits first.
  if (typeof document !== "undefined") {
    document.addEventListener("click", swallowClick, true);
    document.addEventListener("dragend", reset, true);
    document.addEventListener("drop", reset);
  }
  onScopeDispose(() => {
    endTouch();
    document.removeEventListener("click", swallowClick, true);
    document.removeEventListener("dragend", reset, true);
    document.removeEventListener("drop", reset);
  });

  // ── Keyboard ─────────────────────────────────────────────────────────────
  function step(id: Id, delta: -1 | 1) {
    const selected = selection?.selected.value;
    const ids = selected?.has(id) ? index.value.flat.filter((x) => selected.has(x)) : [id];
    const slot = dsStepSlot(index.value, ids, delta);
    const next = slot && dsResolveSortIntent(index.value, ids, slot);
    if (!next) return;
    onIntent(next);
    // Re-rendering moves the row's node, which drops focus; put it back.
    nextTick(() =>
      document
        .querySelector<HTMLElement>(`[data-ds-sortable="${scope}"][data-ds-sort-id="${CSS.escape(id)}"]`)
        ?.focus()
    );
  }

  return {
    itemKey,
    itemsOf,
    dragging,
    target,
    intent,
    preview,
    revealed,
    isDragging: (id) => draggingSet.value.has(id),
    indicatorAt: (group, slot) =>
      intent.value !== null && target.value?.group === group && target.value.slot === slot,
    itemAttrs: (id) => ({
      draggable: nativeDrag.value ? "true" : undefined,
      "data-ds-sortable": scope,
      "data-ds-sort-id": id,
      onPointerdownCapture,
      onPointerdown,
      onDragstart,
      onDragend: reset,
      onKeydown,
      onContextmenu,
      onTouchmove,
    }),
    zoneAttrs: (group) => ({
      "data-ds-sortable": scope,
      "data-ds-sort-zone": group,
      onDragenter,
      onDragover,
      onDragleave,
      onDrop,
    }),
    revealAttrs: (group) => ({
      "data-ds-sortable": scope,
      "data-ds-sort-reveal": group,
      onDragenter: onRevealDrag,
      onDragover: onRevealDrag,
    }),
    step,
    cancel: () => {
      reset();
      endTouch();
    },
  };
}
