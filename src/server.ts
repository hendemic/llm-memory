import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { config } from "./config.js";
import { charLength, CoreLimitError } from "./core.js";
import { SERVER_INSTRUCTIONS } from "./instructions.js";
import {
  createMemory,
  deleteMemory,
  listCoreMemories,
  countMemories,
  deleteMemories,
  listMemories,
  markAllReviewed,
  listTopics,
  markReviewed,
  searchMemories,
  updateMemory,
} from "./memories.js";
import { content, metadata, tags } from "./schemas.js";

const CORE_RULE =
  "Set core=true only if the user explicitly asked for this to always be remembered or loaded every session, " +
  "or you asked and they agreed; you may suggest it for lasting, broadly relevant facts.";

const notReviewedInDays = z
  .number()
  .int()
  .min(1)
  .max(36_500)
  .optional()
  .describe("Only memories not reviewed (or, if never reviewed, not created) in the last N days.");

const notReviewedSince = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Not a date: use ISO 8601, e.g. 2026-01-31")
  .optional()
  .describe(
    "Only memories not reviewed (or, if never reviewed, not created) since this ISO 8601 date or date-time, " +
      "e.g. '2026-01-31'. Pass the time a review pass started to list what the pass has not covered yet.",
  );

function reviewFilter(input: { not_reviewed_in_days?: number; not_reviewed_since?: string }) {
  return {
    notReviewedInDays: input.not_reviewed_in_days,
    notReviewedSince: input.not_reviewed_since ? new Date(input.not_reviewed_since) : undefined,
  };
}

function json(value: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function error(message: string): CallToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

// Turns a core cap violation into a tool error Claude can act on; anything else propagates.
async function coreLimited(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof CoreLimitError) return error(err.message);
    throw err;
  }
}

export interface ServerOptions {
  // The memory pool for this request. Chosen by the server (later per connector), never by the model.
  namespace: string;
}

export function createServer({ namespace }: ServerOptions): McpServer {
  const server = new McpServer({ name: "llm-memory", version: "1.0.0" }, { instructions: SERVER_INSTRUCTIONS });

  server.registerTool(
    "load_core_memories",
    {
      title: "Load core memories",
      description:
        "Load the user's core memories: the small set of standing facts and preferences meant to be known in every conversation. " +
        "Call once at the start of every conversation, before replying to the first message, and use the result as background. " +
        "Returns the memories, current usage and limits, and topics: the tags on topical memories with counts, " +
        "so you know what recall (with a tags filter) can find without loading those memories.",
      annotations: { readOnlyHint: true },
      // Claude Code loads this tool upfront instead of behind tool search.
      _meta: { "anthropic/alwaysLoad": true },
    },
    async () => {
      const [memories, topical] = await Promise.all([listCoreMemories(namespace), listTopics(namespace, false)]);
      return json({
        core_memories: memories,
        usage: { count: memories.length, chars: memories.reduce((sum, m) => sum + charLength(m.content), 0) },
        limits: { max_count: config.coreLimits.maxCount, max_chars: config.coreLimits.maxChars },
        topics: topical.topics.map(({ tag, count }) => ({ tag, count })),
        topical_total: topical.total,
      });
    },
  );

  server.registerTool(
    "list_topics",
    {
      title: "List topics",
      description:
        "List the tags in use, with how many memories have each and when one was last updated, most used first. " +
        "An index of what's stored without loading any content; follow up with recall or list_memories using a tags " +
        "filter. load_core_memories already includes this for topical memories, so call it only to refresh mid-conversation " +
        "or to include core memories.",
      inputSchema: {
        core: z
          .boolean()
          .optional()
          .describe("If given, only tags on core (true) or topical (false) memories; otherwise all."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ core }) => json(await listTopics(namespace, core)),
  );

  server.registerTool(
    "remember",
    {
      title: "Remember",
      description:
        "Store a new long-term memory: a durable fact, preference, decision or piece of project context, written as a " +
        "self-contained statement (e.g. \"User prefers TypeScript over Python for new projects\"). Not for ephemeral " +
        "details or secrets. If the fact is already stored, use update_memory instead.",
      inputSchema: {
        content: content.describe("The memory to store. Plain text or Markdown; the editor renders Markdown."),
        tags: tags.default([]).describe("A few short category labels, e.g. ['preference', 'project:foo']."),
        metadata: metadata.default({}).describe("Optional arbitrary JSON metadata."),
        core: z
          .boolean()
          .default(false)
          .describe(`Load this memory in every session instead of only via recall. ${CORE_RULE}`),
      },
    },
    async (args) => coreLimited(async () => json(await createMemory({ ...args, namespace }))),
  );

  server.registerTool(
    "recall",
    {
      title: "Recall",
      description:
        "Semantically search stored memories. Use when past context about the user, their projects or preferences " +
        "could matter, and before asking something they may already have said. Returns the closest matches with a " +
        "similarity score (0-1, higher is closer).",
      inputSchema: {
        query: z.string().min(1).max(8_000).describe("What to search for, in natural language."),
        limit: z.number().int().min(1).max(50).default(5),
        tags: tags.optional().describe("If given, only return memories having at least one of these tags."),
        min_similarity: z.number().min(0).max(1).default(0.2).describe("Drop results below this similarity."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ min_similarity, ...args }) =>
      json(await searchMemories({ ...args, namespace, minSimilarity: min_similarity })),
  );

  server.registerTool(
    "list_memories",
    {
      title: "List memories",
      description:
        "List stored memories, newest first by default. Use for browsing rather than searching. Returns " +
        "{ total, memories }, where total counts every memory matching the filters, not just this page. To audit " +
        "for out-of-date memories, pass order='review' with not_reviewed_since or not_reviewed_in_days and a large " +
        "limit: each record's reviewed_at says when it was last confirmed still true (null if never; its " +
        "created_at then stands in).",
      inputSchema: {
        limit: z.number().int().min(1).max(200).default(20),
        offset: z.number().int().min(0).default(0),
        tags: tags.optional().describe("If given, only return memories having at least one of these tags."),
        core: z.boolean().optional().describe("If given, only core (true) or only topical (false) memories."),
        order: z
          .enum(["newest", "review"])
          .default("newest")
          .describe("'newest': most recently created first. 'review': least recently reviewed first."),
        not_reviewed_in_days: notReviewedInDays,
        not_reviewed_since: notReviewedSince,
      },
      annotations: { readOnlyHint: true },
    },
    async ({ not_reviewed_in_days, not_reviewed_since, ...args }) => {
      const filter = { ...args, namespace, ...reviewFilter({ not_reviewed_in_days, not_reviewed_since }) };
      const [total, memories] = await Promise.all([countMemories(filter), listMemories(filter)]);
      return json({ total, memories });
    },
  );

  server.registerTool(
    "update_memory",
    {
      title: "Update memory",
      description:
        "Change an existing memory by id, e.g. when a stored fact changes, instead of saving a duplicate. Only the " +
        "fields provided change; new content is re-embedded and counts as a review (sets reviewed_at). Also promotes " +
        "a memory to core or demotes it to topical.",
      inputSchema: {
        id: z.uuid(),
        content: content.optional().describe("Replacement text, plain or Markdown."),
        tags: tags.optional().describe("Replaces the existing tags."),
        metadata: metadata.optional().describe("Replaces the existing metadata."),
        core: z
          .boolean()
          .optional()
          .describe(`true promotes to core (loaded every session), false demotes to topical. ${CORE_RULE}`),
      },
      annotations: { idempotentHint: true },
    },
    async (args) =>
      coreLimited(async () => {
        const memory = await updateMemory({ ...args, namespace });
        return memory ? json(memory) : error(`No memory with id ${args.id}`);
      }),
  );

  server.registerTool(
    "mark_reviewed",
    {
      title: "Mark reviewed",
      description:
        "Record that memories were checked and are still accurate, without changing them: sets reviewed_at to now. " +
        "Pass either ids, or all_matching to mark every memory matching a filter in one call. To close out a review " +
        "pass cheaply: fix wrong memories with update_memory (new content also counts as a review) or forget, then " +
        "call this once with all_matching using the same filter you listed with, and except_ids for any memories " +
        "left undecided. With all_matching, only mark memories you have actually read: reuse the listing's filter " +
        "and make sure you paged through its whole total.",
      inputSchema: {
        ids: z.array(z.uuid()).min(1).max(500).optional().describe("Ids of the memories confirmed still accurate."),
        all_matching: z
          .object({
            tags: tags.optional().describe("Only memories having at least one of these tags."),
            core: z.boolean().optional().describe("Only core (true) or only topical (false) memories."),
            not_reviewed_in_days: notReviewedInDays,
            not_reviewed_since: notReviewedSince,
          })
          .strict()
          .optional()
          .describe("Mark every memory matching these filters instead of naming ids. {} means every memory."),
        except_ids: z
          .array(z.uuid())
          .max(500)
          .optional()
          .describe("With all_matching: ids to leave unmarked, e.g. memories still awaiting the user's decision."),
      },
      annotations: { idempotentHint: true },
    },
    async ({ ids, all_matching, except_ids }) => {
      if ((ids === undefined) === (all_matching === undefined)) {
        return error("Pass exactly one of ids or all_matching.");
      }
      if (ids) {
        if (except_ids) return error("except_ids only applies with all_matching.");
        const found = new Set(await markReviewed(namespace, ids));
        return json({ reviewed_count: found.size, not_found: ids.filter((id) => !found.has(id)) });
      }
      const { not_reviewed_in_days, not_reviewed_since, ...rest } = all_matching!;
      const reviewed_count = await markAllReviewed({
        ...rest,
        namespace,
        ...reviewFilter({ not_reviewed_in_days, not_reviewed_since }),
        exceptIds: except_ids,
      });
      return json({ reviewed_count });
    },
  );

  server.registerTool(
    "forget",
    {
      title: "Forget",
      description:
        "Permanently delete memories: one by id, or several at once with ids. Use only when the user wants them " +
        "deleted. Pass exactly one of id or ids.",
      inputSchema: {
        id: z.uuid().optional().describe("The one memory to delete."),
        ids: z.array(z.uuid()).min(1).max(500).optional().describe("Several memories to delete in one call."),
      },
      annotations: { destructiveHint: true, idempotentHint: true },
    },
    async ({ id, ids }) => {
      if ((id === undefined) === (ids === undefined)) return error("Pass exactly one of id or ids.");
      if (id) return (await deleteMemory(namespace, id)) ? json({ deleted: id }) : error(`No memory with id ${id}`);
      const deleted = new Set(await deleteMemories(namespace, ids!));
      return json({ deleted_count: deleted.size, not_found: ids!.filter((each) => !deleted.has(each)) });
    },
  );

  return server;
}
