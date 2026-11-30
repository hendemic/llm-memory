export interface Memory {
  id: string;
  content: string;
  tags: string[];
  metadata: Record<string, unknown>;
  core: boolean;
  created_at: string;
  updated_at: string;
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
