import "../styles/drag-preview.css";

export interface DsDragPreviewContent {
  label: string;
  /** Items carried. Shown as a count pill when more than one. */
  count?: number;
}

/**
 * The resolved `color-scheme` at `el`, for carrying a theme island across a portal.
 * `undefined` means "follow the page", which `<body>` already does.
 */
export function dsResolvedScheme(el: Element | null | undefined): "light" | "dark" | undefined {
  if (!el) return undefined;
  const cs = getComputedStyle(el).colorScheme;
  return cs === "light" || cs === "dark" ? cs : undefined;
}

/**
 * Replaces the browser's ghost with the drag preview pill for an HTML5 drag. Call it
 * from `dragstart`. The pill takes the theme of `source` (the dragged element), so a
 * drag started inside a theme island looks like it belongs there.
 *
 * Works for any drag source, not just `useSortable` rows:
 *
 *   @dragstart="(e) => dsSetDragImage(e, { label: '3 meals', count: 3 })"
 *
 * on a `DsTile` or anything else carrying several items.
 */
export function dsSetDragImage(event: DragEvent, content: DsDragPreviewContent, source?: Element | null) {
  const transfer = event.dataTransfer;
  if (!transfer || typeof document === "undefined") return;
  const pill = document.createElement("div");
  pill.className = "ds-drag-preview ds-drag-preview--image";
  const scheme = dsResolvedScheme(source ?? (event.currentTarget instanceof Element ? event.currentTarget : null));
  if (scheme) pill.dataset.theme = scheme;
  if ((content.count ?? 1) > 1) {
    const count = document.createElement("span");
    count.className = "ds-drag-preview__count";
    count.textContent = String(content.count);
    pill.append(count);
  }
  const label = document.createElement("span");
  label.className = "ds-drag-preview__label";
  label.textContent = content.label;
  pill.append(label);
  document.body.append(pill);
  // The cursor sits over the pill's leading cap.
  const half = pill.offsetHeight / 2;
  transfer.setDragImage(pill, half, half);
  // The browser snapshots synchronously; the element can go on the next task.
  setTimeout(() => pill.remove(), 0);
}
