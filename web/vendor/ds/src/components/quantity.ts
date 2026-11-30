/**
 * Default parse/format for `DsQuantityField`, exported so read-only surfaces can
 * render quantities the same way the field does.
 */

const DECIMAL = /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;
const FRACTION = /^(-)?(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/;
const UNICODE_FRACTIONS: Readonly<Record<string, string>> = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};
/** Denominators tried when formatting as a fraction; beyond eighths, decimals read better. */
const DENOMINATORS = [2, 3, 4, 8] as const;
const FRACTION_TOLERANCE = 0.01;

/**
 * Parses what people type for an amount: "2", "1.5", "1,5", ".5", "1/2", "1 1/2" and
 * the common unicode fractions ("1½"). Returns `null` for blank or unreadable input.
 */
export function parseQuantity(text: string): number | null {
  const normalized = Object.entries(UNICODE_FRACTIONS)
    .reduce((s, [glyph, ascii]) => s.replace(new RegExp(`(\\d)?${glyph}`), (_, d?: string) => (d ? `${d} ${ascii}` : ascii)), text)
    .trim();
  if (!normalized) return null;
  if (DECIMAL.test(normalized)) return Number(normalized.replace(",", "."));

  const match = FRACTION.exec(normalized);
  if (!match) return null;
  const [, sign, whole = "0", num = "", den = ""] = match;
  if (Number(den) === 0) return null;
  const value = Number(whole) + Number(num) / Number(den);
  return sign ? -value : value;
}

/**
 * Formats a quantity for an editable field: up to 2 decimals with trailing zeros
 * dropped, or, with `fractions`, "1 1/2" style when the value is close to a common
 * fraction. Output always round-trips through `parseQuantity`.
 */
export function formatQuantity(value: number, { fractions = false }: { fractions?: boolean } = {}): string {
  if (!Number.isFinite(value)) return "";
  const decimal = String(Math.round(value * 100) / 100);
  if (!fractions) return decimal;

  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const whole = Math.floor(abs);
  const part = abs - whole;
  if (part < FRACTION_TOLERANCE) return `${sign}${whole}`;
  if (1 - part < FRACTION_TOLERANCE) return `${sign}${whole + 1}`;

  const fraction = DENOMINATORS.map((den) => ({ den, num: Math.round(part * den) })).find(
    ({ den, num }) => num > 0 && Math.abs(part - num / den) < FRACTION_TOLERANCE,
  );
  if (!fraction) return decimal;
  const text = `${fraction.num}/${fraction.den}`;
  return `${sign}${whole ? `${whole} ${text}` : text}`;
}
