/** One choice in a `DsCombobox`. */
export interface DsComboboxOption<V extends string | number = string> {
  value: V;
  label: string;
  /** Extra terms the query also matches (tags, aliases). Never displayed. */
  keywords?: readonly string[];
  disabled?: boolean;
}

export type DsComboboxFilter<V extends string | number = string> = (option: DsComboboxOption<V>, query: string) => boolean;

/** Case-insensitive substring match on the label or any keyword. */
export function dsComboboxFilter<V extends string | number>(option: DsComboboxOption<V>, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return option.label.toLowerCase().includes(q) || (option.keywords ?? []).some((k) => k.toLowerCase().includes(q));
}

/** The option whose label equals `query`, ignoring case and surrounding space. */
export function dsComboboxExactMatch<V extends string | number>(
  options: ReadonlyArray<DsComboboxOption<V>>,
  query: string,
): DsComboboxOption<V> | undefined {
  const q = query.trim().toLowerCase();
  return q ? options.find((o) => o.label.trim().toLowerCase() === q) : undefined;
}

/**
 * Whether to offer "Create {query}". The rule exists to stop vague duplicates: while
 * several narrower matches are still on screen ("Chicken breast", "Chicken thigh", …),
 * creating plain "Chicken" is probably a mistake. Once the query has narrowed the list
 * below `threshold`, creating is the likely intent. Never offered for an empty query or
 * one that already names an option.
 */
export function dsComboboxOffersCreate<V extends string | number>(
  options: ReadonlyArray<DsComboboxOption<V>>,
  matchCount: number,
  query: string,
  threshold: number,
): boolean {
  return query.trim() !== "" && matchCount < threshold && dsComboboxExactMatch(options, query) === undefined;
}
