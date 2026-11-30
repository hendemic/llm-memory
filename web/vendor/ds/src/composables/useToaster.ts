import { readonly, shallowRef } from "vue";

export type DsToastTone = "info" | "success" | "danger";

export interface DsToastAction {
  label: string;
  /** Runs before the toast closes. Every action closes its toast. */
  onClick?: () => void;
  /**
   * How a screen reader user performs this action without the toast (reka announces
   * it in place of the button), e.g. "Reload from the app menu". Defaults to `label`.
   */
  altText?: string;
  variant?: "primary" | "secondary" | "ghost";
}

export interface DsToastOptions {
  tone?: DsToastTone;
  title: string;
  description?: string;
  /** Shorthand for a single action. */
  action?: DsToastAction;
  actions?: readonly DsToastAction[];
  /** Milliseconds before it closes on its own. `0` keeps it until dismissed. Default 5000. */
  duration?: number;
  /** Show the × button. Default true. */
  dismissible?: boolean;
  /**
   * Stable id. Showing a toast with the id of one that's still up replaces it instead of
   * stacking a duplicate (e.g. one "update available" toast however often it fires).
   */
  id?: string;
}

export interface DsToastEntry {
  id: string;
  tone: DsToastTone;
  title: string;
  description?: string;
  actions: readonly DsToastAction[];
  duration: number;
  dismissible: boolean;
  /** False while the toast animates out; the entry is pruned on the next change. */
  open: boolean;
}

export const DS_TOAST_DEFAULT_DURATION = 5000;

// One queue for the app, rendered by the single mounted `DsToaster`. Module state is
// fine on the client; on a server render nothing should push toasts (they come from
// user events and effects that only run in the browser).
const queue = shallowRef<readonly DsToastEntry[]>([]);
let nextId = 0;

function set(next: readonly DsToastEntry[]) {
  queue.value = next;
}

function show(options: DsToastOptions): string {
  const id = options.id ?? `ds-toast-${++nextId}`;
  const entry: DsToastEntry = {
    id,
    tone: options.tone ?? "info",
    title: options.title,
    description: options.description,
    actions: [...(options.action ? [options.action] : []), ...(options.actions ?? [])],
    duration: options.duration ?? DS_TOAST_DEFAULT_DURATION,
    dismissible: options.dismissible ?? true,
    open: true,
  };
  // Closed entries have finished (or are finishing) their exit; drop them here rather
  // than on a timer tied to the animation length.
  set([...queue.value.filter((t) => t.open && t.id !== id), entry]);
  return id;
}

function dismiss(id: string) {
  set(queue.value.map((t) => (t.id === id ? { ...t, open: false } : t)));
}

function clear() {
  set(queue.value.map((t) => ({ ...t, open: false })));
}

/**
 * Imperative toasts, rendered by `DsToaster` (mount it once, near the app root).
 *
 *   const toast = useToaster();
 *   const id = toast.show({ tone: "danger", title: "Couldn't save", action: { label: "Retry", onClick: retry } });
 *   toast.dismiss(id);
 *
 * `info` is a neutral report, `success` a positive outcome and `danger` an error
 * (announced assertively). A toast with `duration: 0` stays until it's dismissed or an
 * action is taken — use that for persistent prompts like "Update available · Reload".
 */
export function useToaster() {
  return {
    show,
    dismiss,
    clear,
    info: (title: string, options?: Omit<DsToastOptions, "title" | "tone">) => show({ ...options, title, tone: "info" }),
    success: (title: string, options?: Omit<DsToastOptions, "title" | "tone">) =>
      show({ ...options, title, tone: "success" }),
    danger: (title: string, options?: Omit<DsToastOptions, "title" | "tone">) =>
      show({ ...options, title, tone: "danger" }),
    /** The live queue, for rendering. Includes toasts animating out (`open: false`). */
    toasts: readonly(queue),
  };
}
