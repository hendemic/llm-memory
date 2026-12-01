import type { Memory, Order, Overview, Scope } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let onSignedOut: () => void = () => {};
/** Called when a request finds the session gone, so the app can show the sign-in page. */
export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "network", "Couldn't reach the server.");
  }
  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return data as T;
  const problem = (data ?? {}) as { error?: string; message?: string };
  const error = new ApiError(response.status, problem.error ?? "error", problem.message ?? `Request failed (${response.status}).`);
  if (response.status === 401 && error.code === "unauthenticated") onSignedOut();
  throw error;
}

export interface MemoryFilter {
  query: string;
  scope: Scope;
  tags: string[];
  /** Ignored while searching: results come back closest first. */
  order: Order;
}

function filterParams(filter: MemoryFilter): URLSearchParams {
  const params = new URLSearchParams();
  if (filter.tags.length) params.set("tags", filter.tags.join(","));
  if (filter.scope !== "all") params.set("core", String(filter.scope === "core"));
  return params;
}

export interface MemoryPage {
  memories: Memory[];
  total: number;
}

export interface MemoryInput {
  content: string;
  tags: string[];
  metadata: Record<string, unknown>;
  core: boolean;
}

export const api = {
  session: () => request<{ authenticated: boolean }>("GET", "/session"),
  login: (passphrase: string) => request<{ authenticated: boolean }>("POST", "/login", { passphrase }),
  logout: () => request<{ authenticated: boolean }>("POST", "/logout"),
  overview: () => request<Overview>("GET", "/overview"),
  list(filter: MemoryFilter, limit: number, offset: number) {
    const params = filterParams(filter);
    params.set("order", filter.order);
    params.set("limit", String(limit));
    params.set("offset", String(offset));
    return request<MemoryPage>("GET", `/memories?${params}`);
  },
  search(filter: MemoryFilter) {
    const params = filterParams(filter);
    params.set("q", filter.query);
    return request<MemoryPage>("GET", `/memories/search?${params}`);
  },
  create: (input: MemoryInput) => request<Memory>("POST", "/memories", input),
  update: (id: string, changes: Partial<MemoryInput>) => request<Memory>("PATCH", `/memories/${id}`, changes),
  remove: (id: string) => request<{ deleted: string }>("DELETE", `/memories/${id}`),
  bulkDelete: (ids: string[]) => request<{ affected: number }>("POST", "/memories/bulk", { action: "delete", ids }),
  markReviewed: (ids: string[]) => request<{ affected: number }>("POST", "/memories/bulk", { action: "review", ids }),
  bulkRetag: (ids: string[], add: string[], remove: string[]) =>
    request<{ affected: number }>("POST", "/memories/bulk", { action: "retag", ids, add, remove }),
};

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
