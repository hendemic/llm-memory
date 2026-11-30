/**
 * Count text for badges: `9+` once `count` passes `max`, so a badge never grows
 * past two glyphs' width.
 */
export function dsFormatCount(count: number, max = 9): string {
  return count > max ? `${max}+` : String(count);
}

/** Default phrasing for {@link dsCountLabel}: "2 need attention". */
export const dsNeedsAttention = (n: number): string => `${n} need${n === 1 ? "s" : ""} attention`;

/**
 * Accessible name for a control that carries a `DsCountBadge`, e.g.
 * `dsCountLabel("Settings", 2)` → "Settings, 2 need attention".
 *
 * `DsCountBadge` is `aria-hidden` when it overlays a control, because text beside a
 * button isn't part of its name. The control's own label must carry the count;
 * this builds it. Returns `label` unchanged when there's nothing to count.
 */
export function dsCountLabel(
  label: string,
  count: number | undefined,
  describe: (n: number) => string = dsNeedsAttention
): string {
  return count ? `${label}, ${describe(count)}` : label;
}
