import type pg from "pg";
import { config } from "./config.js";
import { checkCoreBudget, type CoreEntry } from "./core.js";
import { pool, withTransaction } from "./db.js";
import { embed, toVectorLiteral } from "./embeddings.js";

// The memory pool every request uses for now. The server, never the model, picks the namespace.
export const DEFAULT_NAMESPACE = "default";

export interface Memory {
  id: string;
  content: string;
  tags: string[];
  metadata: Record<string, unknown>;
  core: boolean;
  created_at: Date;
  updated_at: Date;
  // Last confirmed still true: set by markReviewed and by content rewrites. Null if neither has happened.
  reviewed_at: Date | null;
  similarity?: number;
}

const COLUMNS = "id, content, tags, metadata, core, created_at, updated_at, reviewed_at";

// A memory never reviewed counts as last checked when it was written.
const LAST_CHECKED = "COALESCE(reviewed_at, created_at)";

export type MemoryOrder = "newest" | "review";

// The editor's sort: a date column and a direction. "reviewed" sorts by LAST_CHECKED.
export type SortField = "created" | "updated" | "reviewed";
export interface MemorySort {
  field: SortField;
  dir: "asc" | "desc";
}

const SORT_COLUMN: Record<SortField, string> = {
  created: "created_at",
  updated: "updated_at",
  reviewed: LAST_CHECKED,
};

// Half-open range: from <= value < to. Either end may be missing.
export interface DateRange {
  from?: Date;
  to?: Date;
}

// Shared by listing, counting and search so a page and its total always agree.
export interface MemoryFilter {
  namespace: string;
  tags?: string[];
  core?: boolean;
  // Only memories last checked more than this many days ago.
  notReviewedInDays?: number;
  // Only memories last checked before this moment.
  notReviewedSince?: Date;
  created?: DateRange;
  updated?: DateRange;
  // The real reviewed_at: never-reviewed memories fall outside any range.
  reviewed?: DateRange;
  neverReviewed?: boolean;
}

const FILTER_SQL = `namespace = $1
       AND ($2::text[] IS NULL OR tags && $2::text[])
       AND ($3::boolean IS NULL OR core = $3::boolean)
       AND ($4::int IS NULL OR ${LAST_CHECKED} < now() - make_interval(days => $4::int))
       AND ($5::timestamptz IS NULL OR ${LAST_CHECKED} < $5::timestamptz)
       AND ($6::timestamptz IS NULL OR created_at >= $6::timestamptz)
       AND ($7::timestamptz IS NULL OR created_at < $7::timestamptz)
       AND ($8::timestamptz IS NULL OR updated_at >= $8::timestamptz)
       AND ($9::timestamptz IS NULL OR updated_at < $9::timestamptz)
       AND ($10::timestamptz IS NULL OR reviewed_at >= $10::timestamptz)
       AND ($11::timestamptz IS NULL OR reviewed_at < $11::timestamptz)
       AND ($12::boolean IS NULL OR NOT $12::boolean OR reviewed_at IS NULL)`;

// Statements number their own parameters after the filter's: param(1) is $13.
const FILTER_PARAMS = 12;
const param = (n: number) => `$${FILTER_PARAMS + n}`;

function filterParams(filter: MemoryFilter): unknown[] {
  return [
    filter.namespace,
    filter.tags ?? null,
    filter.core ?? null,
    filter.notReviewedInDays ?? null,
    filter.notReviewedSince ?? null,
    filter.created?.from ?? null,
    filter.created?.to ?? null,
    filter.updated?.from ?? null,
    filter.updated?.to ?? null,
    filter.reviewed?.from ?? null,
    filter.reviewed?.to ?? null,
    filter.neverReviewed ?? null,
  ];
}

// Serializes core-budget checks per namespace (two-key advisory lock, separate from the migration lock).
const CORE_LOCK_ID = 727_002;

// Held until the transaction ends, so check-then-write on the core set can't race.
async function lockCore(client: pg.PoolClient, namespace: string): Promise<void> {
  await client.query("SELECT pg_advisory_xact_lock($1, hashtext($2))", [CORE_LOCK_ID, namespace]);
}

// Throws CoreLimitError if `content` would not fit alongside the other core memories. Call under lockCore.
async function assertCoreRoom(
  client: pg.PoolClient,
  namespace: string,
  content: string,
  excludeId: string | null,
): Promise<void> {
  const { rows } = await client.query<CoreEntry>(
    `SELECT id, content FROM memories
     WHERE namespace = $1 AND core AND ($2::uuid IS NULL OR id <> $2::uuid)
     ORDER BY created_at`,
    [namespace, excludeId],
  );
  checkCoreBudget(rows, content, config.coreLimits);
}

export async function createMemory(input: {
  namespace: string;
  content: string;
  tags: string[];
  metadata: Record<string, unknown>;
  core: boolean;
}): Promise<Memory> {
  const embedding = toVectorLiteral(await embed(input.content));
  const insert = async (db: pg.Pool | pg.PoolClient) => {
    const { rows } = await db.query<Memory>(
      `INSERT INTO memories (namespace, content, embedding, tags, metadata, core)
       VALUES ($1, $2, $3::vector, $4, $5, $6)
       RETURNING ${COLUMNS}`,
      [input.namespace, input.content, embedding, input.tags, input.metadata, input.core],
    );
    return rows[0];
  };
  if (!input.core) return insert(pool);
  return withTransaction(async (client) => {
    await lockCore(client, input.namespace);
    await assertCoreRoom(client, input.namespace, input.content, null);
    return insert(client);
  });
}

// Filters apply before the limit, so a narrow filter still gets its closest matches.
export async function searchMemories(
  input: MemoryFilter & { query: string; limit: number; minSimilarity: number },
): Promise<Memory[]> {
  const embedding = await embed(input.query);
  // Cosine distance (<=>) ranges 0..2; similarity = 1 - distance.
  const { rows } = await pool.query<Memory>(
    `SELECT * FROM (
       SELECT ${COLUMNS}, 1 - (embedding <=> ${param(1)}::vector) AS similarity
       FROM memories
       WHERE ${FILTER_SQL}
       ORDER BY embedding <=> ${param(1)}::vector
       LIMIT ${param(2)}
     ) ranked
     WHERE similarity >= ${param(3)}`,
    [...filterParams(input), toVectorLiteral(embedding), input.limit, input.minSimilarity],
  );
  return rows;
}

export async function listMemories(
  input: MemoryFilter & { limit: number; offset: number; order?: MemoryOrder; sort?: MemorySort },
): Promise<Memory[]> {
  const { rows } = await pool.query<Memory>(
    `SELECT ${COLUMNS} FROM memories
     WHERE ${FILTER_SQL}
     ORDER BY ${orderBy(input)}
     LIMIT ${param(1)} OFFSET ${param(2)}`,
    [...filterParams(input), input.limit, input.offset],
  );
  return rows;
}

// `sort` wins over `order`. Ties break on created_at, then id, so pages never overlap.
function orderBy(input: { order?: MemoryOrder; sort?: MemorySort }): string {
  // "review": least recently checked first, so the memories most likely to be out of date lead.
  if (!input.sort) return input.order === "review" ? `${LAST_CHECKED}, created_at` : "created_at DESC";
  const dir = input.sort.dir === "asc" ? "ASC" : "DESC";
  const tail = `created_at ${dir}, id ${dir}`;
  return input.sort.field === "created" ? tail : `${SORT_COLUMN[input.sort.field]} ${dir}, ${tail}`;
}

export async function countMemories(input: MemoryFilter): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM memories WHERE ${FILTER_SQL}`,
    filterParams(input),
  );
  return rows[0].count;
}

// Oldest first, so the always-loaded set reads in a stable order.
export async function listCoreMemories(namespace: string): Promise<Memory[]> {
  const { rows } = await pool.query<Memory>(
    `SELECT ${COLUMNS} FROM memories WHERE namespace = $1 AND core ORDER BY created_at`,
    [namespace],
  );
  return rows;
}

export interface Topic {
  tag: string;
  count: number;
  last_updated: Date;
}

// Bounds the response; tags past this are the least used.
const MAX_TOPICS = 200;

// Distinct tags with memory counts, most used first: an index of what's stored without the content.
export async function listTopics(
  namespace: string,
  core?: boolean,
): Promise<{ topics: Topic[]; untagged: number; total: number }> {
  const [topics, totals] = await Promise.all([
    pool.query<Topic>(
      `SELECT tag, count(*)::int AS count, max(updated_at) AS last_updated
       FROM memories, unnest(tags) AS tag
       WHERE namespace = $1 AND ($2::boolean IS NULL OR core = $2::boolean)
       GROUP BY tag
       ORDER BY count DESC, tag
       LIMIT $3`,
      [namespace, core ?? null, MAX_TOPICS],
    ),
    pool.query<{ total: number; untagged: number }>(
      `SELECT count(*)::int AS total, (count(*) FILTER (WHERE cardinality(tags) = 0))::int AS untagged
       FROM memories
       WHERE namespace = $1 AND ($2::boolean IS NULL OR core = $2::boolean)`,
      [namespace, core ?? null],
    ),
  ]);
  return { topics: topics.rows, ...totals.rows[0] };
}

export async function updateMemory(input: {
  namespace: string;
  id: string;
  content?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
  core?: boolean;
}): Promise<Memory | null> {
  const embedding = input.content === undefined ? null : toVectorLiteral(await embed(input.content));
  const update = async (db: pg.Pool | pg.PoolClient) => {
    const { rows } = await db.query<Memory>(
      `UPDATE memories SET
         content    = COALESCE($3, content),
         embedding  = COALESCE($4::vector, embedding),
         tags       = COALESCE($5, tags),
         metadata   = COALESCE($6, metadata),
         core       = COALESCE($7::boolean, core),
         -- Rewriting the content is itself a review.
         reviewed_at = CASE WHEN $3::text IS NULL THEN reviewed_at ELSE now() END,
         updated_at = now()
       WHERE id = $1 AND namespace = $2
       RETURNING ${COLUMNS}`,
      [
        input.id,
        input.namespace,
        input.content ?? null,
        embedding,
        input.tags ?? null,
        input.metadata ?? null,
        input.core ?? null,
      ],
    );
    return rows[0] ?? null;
  };

  // Only promoting, or rewriting a memory that is already core, can grow the core set.
  const mayGrowCore = input.core === true || (input.core === undefined && input.content !== undefined);
  if (!mayGrowCore) return update(pool);

  return withTransaction(async (client) => {
    await lockCore(client, input.namespace);
    const { rows } = await client.query<{ core: boolean; content: string }>(
      "SELECT core, content FROM memories WHERE id = $1 AND namespace = $2 FOR UPDATE",
      [input.id, input.namespace],
    );
    const current = rows[0];
    if (!current) return null;
    if (input.core ?? current.core) {
      await assertCoreRoom(client, input.namespace, input.content ?? current.content, input.id);
    }
    return update(client);
  });
}

export async function deleteMemory(namespace: string, id: string): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM memories WHERE id = $1 AND namespace = $2", [id, namespace]);
  return (rowCount ?? 0) > 0;
}

export async function deleteMemories(namespace: string, ids: string[]): Promise<string[]> {
  const { rows } = await pool.query<{ id: string }>(
    "DELETE FROM memories WHERE namespace = $1 AND id = ANY($2::uuid[]) RETURNING id",
    [namespace, ids],
  );
  return rows.map((row) => row.id);
}

// Tags don't feed the embedding, so retagging needs no re-embed. Added tags keep their order and aren't duplicated.
export async function retagMemories(input: {
  namespace: string;
  ids: string[];
  add: string[];
  remove: string[];
}): Promise<number> {
  const { rowCount } = await pool.query(
    `UPDATE memories SET
       tags = ARRAY(
         SELECT tag FROM unnest(tags || $3::text[]) WITH ORDINALITY AS t(tag, position)
         WHERE tag <> ALL($4::text[])
         GROUP BY tag
         ORDER BY min(position)
       ),
       updated_at = now()
     WHERE namespace = $1 AND id = ANY($2::uuid[])`,
    [input.namespace, input.ids, input.add, input.remove],
  );
  return rowCount ?? 0;
}

// Stamps memories as confirmed still true. Leaves updated_at alone: nothing about the memory changed.
export async function markReviewed(namespace: string, ids: string[]): Promise<string[]> {
  const { rows } = await pool.query<{ id: string }>(
    "UPDATE memories SET reviewed_at = now() WHERE namespace = $1 AND id = ANY($2::uuid[]) RETURNING id",
    [namespace, ids],
  );
  return rows.map((row) => row.id);
}

// Stamps every memory matching the filter, minus the exceptions: the cheap way to close out a review pass.
export async function markAllReviewed(input: MemoryFilter & { exceptIds?: string[] }): Promise<number> {
  const { rowCount } = await pool.query(
    `UPDATE memories SET reviewed_at = now()
     WHERE ${FILTER_SQL} AND NOT (id = ANY(${param(1)}::uuid[]))`,
    [...filterParams(input), input.exceptIds ?? []],
  );
  return rowCount ?? 0;
}
