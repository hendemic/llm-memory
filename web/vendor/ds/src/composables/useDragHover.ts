import { computed, onScopeDispose, shallowRef } from "vue";

// One pair of document listeners for every instance, rather than a pair per cell.
const resets = new Set<() => void>();
let installed = false;
function install() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  const resetAll = () => resets.forEach((reset) => reset());
  document.addEventListener("drop", resetAll, true);
  document.addEventListener("dragend", resetAll, true);
}

/**
 * Hover and drag-over state for an element that is also a drop target, done the way
 * that survives real browsers (the pattern `DsWeekGrid` established):
 *
 * - Hover comes from pointerenter/leave, not `:hover`: WebKit leaves `:hover` stuck
 *   on a drop target after a drag. Touch never hovers.
 * - Drag-over is depth-counted, because enter/leave fire at every descendant
 *   boundary, and an optimistic re-render mid-drag can swallow a leave.
 * - Any `drop` or `dragend` anywhere on the page resets every instance, which
 *   catches the leaves nobody saw (Safari sends no pointerleave after a drop).
 *
 * Bind the handlers on the element and style from `hovered` / `dragOver`.
 * `accepts` decides whether a drag counts (e.g. by `dataTransfer.types`); refused
 * drags don't arm the target.
 */
export function useDragHover(accepts: (e: DragEvent) => boolean = () => true) {
  const hovered = shallowRef(false);
  const depth = shallowRef(0);
  const dragOver = computed(() => depth.value > 0);

  const reset = () => {
    hovered.value = false;
    depth.value = 0;
  };
  install();
  resets.add(reset);
  onScopeDispose(() => resets.delete(reset));

  return {
    hovered,
    dragOver,
    reset,
    onPointerenter: (e: PointerEvent) => {
      if (e.pointerType !== "touch") hovered.value = true;
    },
    onPointerleave: () => {
      hovered.value = false;
    },
    onDragenter: (e: DragEvent) => {
      if (!accepts(e)) return;
      e.preventDefault();
      depth.value += 1;
    },
    onDragleave: () => {
      if (depth.value > 0) depth.value -= 1;
    },
  };
}
