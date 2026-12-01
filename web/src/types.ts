export interface Memory {
  id: string;
  content: string;
  tags: string[];
  metadata: Record<string, unknown>;
  core: boolean;
  created_at: string;
  updated_at: string;
  /** Last confirmed still true; null if never reviewed or rewritten. */
  reviewed_at: string | null;
  /** Only on search results. */
  similarity?: number;
}

export interface Topic {
  tag: string;
  count: number;
}

export interface Overview {
  total: number;
  untagged: number;
  topics: Topic[];
  core: { count: number; chars: number; max_count: number; max_chars: number };
}

export type Scope = "all" | "core" | "topical";
export type Order = "newest" | "review";
