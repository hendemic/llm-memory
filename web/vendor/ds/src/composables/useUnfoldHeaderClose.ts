/**
 * Close handlers for an unfolding select's header row (see `styles/unfold.css`).
 *
 * Reka's `SelectTrigger` opens on a *touch* pointerup, and the unfolded panel pins its
 * header exactly over the trigger. The click that the same tap produces then lands on
 * the header, which closes on click, so the panel would shut the instant it opened.
 * These handlers swallow that one click. A later tap on the header begins with its own
 * pointerdown, which re-arms the close. Mouse and keyboard never set the flag: a mouse
 * opens on pointerdown, and its click resolves to an ancestor of trigger and panel.
 *
 * Bind `onTriggerPointerUp` on the trigger and `onHeaderPointerDown` / `onHeaderClick`
 * on the header.
 */
export function useUnfoldHeaderClose(close: () => void) {
  let swallowClick = false;
  return {
    onTriggerPointerUp(event: PointerEvent) {
      if (event.pointerType === "touch") swallowClick = true;
    },
    onHeaderPointerDown() {
      swallowClick = false;
    },
    onHeaderClick() {
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      close();
    },
  };
}
