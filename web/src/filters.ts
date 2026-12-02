// Filter rules and sort for the memory list: the builder's model, pill labels, and the API query they become.

export type DateField = "created" | "updated" | "reviewed";
export type RuleField = "tag" | "core" | DateField;
export type DateCondition = "before" | "after" | "between" | "never";

export type Rule =
  | { field: "tag"; tags: string[] }
  | { field: "core"; core: boolean }
  // Dates are the browser's yyyy-mm-dd; `to` is only used by "between".
  | { field: DateField; condition: DateCondition; from: string; to: string };

export const FIELD_LABELS: Record<RuleField, string> = {
  tag: "Tag",
  core: "Core",
  created: "Created",
  updated: "Last edited",
  reviewed: "Last reviewed",
};
export const FIELDS = Object.keys(FIELD_LABELS) as RuleField[];

const isDateFieldName = (value: unknown): value is DateField =>
  value === "created" || value === "updated" || value === "reviewed";

export function newRule(field: RuleField): Rule {
  if (field === "tag") return { field, tags: [] };
  if (field === "core") return { field, core: true };
  return { field, condition: field === "reviewed" ? "before" : "after", from: "", to: "" };
}

export function dateConditions(field: DateField): { value: DateCondition; label: string }[] {
  const base: { value: DateCondition; label: string }[] = [
    { value: "before", label: "is before" },
    { value: "after", label: "is after" },
    { value: "between", label: "is between" },
  ];
  return field === "reviewed" ? [...base, { value: "never", label: "never" }] : base;
}

// A half-typed year ("0002-…") is a valid date to the input but not to a person.
const validDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number(value.slice(0, 4)) >= 1900;

/** Whether the rule filters anything yet. Incomplete rules stay in the builder but are ignored. */
export function isComplete(rule: Rule): boolean {
  if (rule.field === "tag") return rule.tags.length > 0;
  if (rule.field === "core") return true;
  if (rule.condition === "never") return true;
  if (rule.condition === "between") return validDay(rule.from) && validDay(rule.to);
  return validDay(rule.from);
}

// Start of a local calendar day, `offset` days after `day`.
function startOfDay(day: string, offset = 0): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y!, m! - 1, d! + offset);
}

// "between" takes its two days in either order.
function ordered(rule: { from: string; to: string }): [string, string] {
  return rule.from <= rule.to ? [rule.from, rule.to] : [rule.to, rule.from];
}

/**
 * Whole local days, as a half-open range of instants [from, to):
 * before D = up to the start of D; after D = from the start of the day after D;
 * between A and B = from the start of A to the start of the day after B (both days included).
 */
function dayRange(rule: Extract<Rule, { from: string }>): { from?: Date; to?: Date } {
  if (rule.condition === "before") return { to: startOfDay(rule.from) };
  if (rule.condition === "after") return { from: startOfDay(rule.from, 1) };
  const [a, b] = ordered(rule);
  return { from: startOfDay(a), to: startOfDay(b, 1) };
}

const dayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const formatDay = (day: string) => dayFormat.format(startOfDay(day));
const PILL_PREFIX: Record<DateField, string> = { created: "Created", updated: "Edited", reviewed: "Reviewed" };

/** Short label for the rule's toolbar pill. */
export function ruleLabel(rule: Rule): string {
  if (rule.field === "tag") return `Tag: ${rule.tags.join(", ")}`;
  if (rule.field === "core") return rule.core ? "Core" : "Not core";
  const prefix = PILL_PREFIX[rule.field];
  if (rule.condition === "never") return `${prefix}: never`;
  if (rule.condition === "between") {
    const [a, b] = ordered(rule);
    return `${prefix} ${formatDay(a)} to ${formatDay(b)}`;
  }
  return `${prefix} ${rule.condition} ${formatDay(rule.from)}`;
}

/** Query parameters for the complete rules. */
export function ruleParams(rules: Rule[], params = new URLSearchParams()): URLSearchParams {
  for (const rule of rules) {
    if (!isComplete(rule)) continue;
    if (rule.field === "tag") params.set("tags", rule.tags.join(","));
    else if (rule.field === "core") params.set("core", String(rule.core));
    else if (rule.condition === "never") params.set("never_reviewed", "true");
    else {
      const { from, to } = dayRange(rule);
      if (from) params.set(`${rule.field}_from`, from.toISOString());
      if (to) params.set(`${rule.field}_to`, to.toISOString());
    }
  }
  return params;
}

// ── Sort ──────────────────────────────────────────────────────────────────
export interface Sort {
  field: DateField;
  dir: "desc" | "asc";
}
export const DEFAULT_SORT: Sort = { field: "created", dir: "desc" };
export const isDefaultSort = (sort: Sort) => sort.field === DEFAULT_SORT.field && sort.dir === DEFAULT_SORT.dir;
export const DIR_LABELS = { desc: "newest first", asc: "oldest first" } as const;
export const sortLabel = (sort: Sort) => `${FIELD_LABELS[sort.field]}, ${DIR_LABELS[sort.dir]}`;

// ── Remembered per browser ───────────────────────────────────────────────
const STORAGE_KEY = "llm-memory.view";

function validRule(value: unknown): value is Rule {
  if (typeof value !== "object" || value === null) return false;
  const rule = value as Record<string, unknown>;
  if (rule.field === "tag") return Array.isArray(rule.tags) && rule.tags.every((t) => typeof t === "string");
  if (rule.field === "core") return typeof rule.core === "boolean";
  return (
    isDateFieldName(rule.field) &&
    dateConditions(rule.field).some((c) => c.value === rule.condition) &&
    typeof rule.from === "string" &&
    typeof rule.to === "string"
  );
}

export function loadView(): { rules: Rule[]; sort: Sort } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as { rules?: unknown; sort?: Partial<Sort> };
    const rules = Array.isArray(saved.rules) ? saved.rules.filter(validRule) : [];
    // One rule per field.
    const unique = rules.filter((rule, i) => rules.findIndex((r) => r.field === rule.field) === i);
    const sort =
      saved.sort && isDateFieldName(saved.sort.field) && (saved.sort.dir === "asc" || saved.sort.dir === "desc")
        ? { field: saved.sort.field, dir: saved.sort.dir }
        : DEFAULT_SORT;
    return { rules: unique, sort };
  } catch {
    return { rules: [], sort: DEFAULT_SORT };
  }
}

export function saveView(view: { rules: Rule[]; sort: Sort }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(view));
  } catch {
    // Private windows and blocked storage just don't remember.
  }
}
