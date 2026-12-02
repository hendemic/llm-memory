import express, { type ErrorRequestHandler, type Request, type Router } from "express";
import { z } from "zod";
import { lockedFor, recordFailure, recordSuccess } from "../auth/limiter.js";
import { isOwnerPassphrase } from "../auth/provider.js";
import { config } from "../config.js";
import { charLength, CoreLimitError } from "../core.js";
import {
  countMemories,
  createMemory,
  DEFAULT_NAMESPACE,
  deleteMemories,
  deleteMemory,
  listCoreMemories,
  listMemories,
  listTopics,
  markReviewed,
  retagMemories,
  searchMemories,
  updateMemory,
} from "../memories.js";
import { content, metadata, tags } from "../schemas.js";
import { endSession, hasSession, requireSession, sameOriginWrites, startSession } from "./session.js";

// The editor works on the same single pool the MCP endpoint uses.
const namespace = DEFAULT_NAMESPACE;

const id = z.uuid();
// Query strings: tags arrive comma-separated, booleans as text.
const tagList = z
  .string()
  .optional()
  .transform((value) => value?.split(",").map((tag) => tag.trim()).filter(Boolean))
  .pipe(tags.optional())
  .transform((value) => (value?.length ? value : undefined));
const boolFlag = z.enum(["true", "false"]).optional().transform((value) => (value === undefined ? undefined : value === "true"));

// Range ends are ISO timestamps with an offset; `_from` is inclusive, `_to` exclusive.
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value)).optional();
const filterQuery = z
  .object({
    tags: tagList,
    core: boolFlag,
    created_from: instant,
    created_to: instant,
    updated_from: instant,
    updated_to: instant,
    reviewed_from: instant,
    reviewed_to: instant,
    never_reviewed: boolFlag,
  })
  .transform(({ created_from, created_to, updated_from, updated_to, reviewed_from, reviewed_to, never_reviewed, ...rest }) => ({
    ...rest,
    created: { from: created_from, to: created_to },
    updated: { from: updated_from, to: updated_to },
    reviewed: { from: reviewed_from, to: reviewed_to },
    neverReviewed: never_reviewed,
  }));
const listQuery = z
  .object({
    order: z.enum(["newest", "review"]).default("newest"),
    // Overrides `order` when given.
    sort: z.enum(["created", "updated", "reviewed"]).optional(),
    dir: z.enum(["asc", "desc"]).default("desc"),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .transform(({ sort, dir, ...rest }) => ({ ...rest, sort: sort && { field: sort, dir } }));
const searchQuery = z.object({
  q: z.string().trim().min(1).max(8_000),
  limit: z.coerce.number().int().min(1).max(50).default(50),
});
const createBody = z.object({
  content,
  tags: tags.default([]),
  metadata: metadata.default({}),
  core: z.boolean().default(false),
});
const updateBody = z.object({
  content: content.optional(),
  tags: tags.optional(),
  metadata: metadata.optional(),
  core: z.boolean().optional(),
});
const ids = z.array(id).min(1).max(500);
const bulkBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("delete"), ids }),
  z.object({ action: z.literal("retag"), ids, add: tags.default([]), remove: tags.default([]) }),
  z.object({ action: z.literal("review"), ids }),
]);

class NotFound extends Error {}

function memoryId(req: Request): string {
  const parsed = id.safeParse(req.params.id);
  if (!parsed.success) throw new NotFound();
  return parsed.data;
}

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    const where = issue.path.length ? `${issue.path.join(".")}: ` : "";
    res.status(400).json({ error: "invalid_request", message: `${where}${issue.message}` });
  } else if (err instanceof CoreLimitError) {
    res.status(409).json({ error: "core_limit", message: `Core memory limit reached. ${err.reason}` });
  } else if (err instanceof NotFound) {
    res.status(404).json({ error: "not_found", message: "That memory no longer exists." });
  } else if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: "invalid_request", message: "Request body is not valid JSON." });
  } else {
    console.error("Web API error:", err);
    res.status(500).json({ error: "server_error", message: "Something went wrong on the server." });
  }
};

/** JSON API behind the editor UI: owner sign-in with a session cookie, then memory CRUD. */
export function webApiRouter(): Router {
  const router = express.Router();
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.use(sameOriginWrites);

  router.get("/session", async (req, res) => {
    res.json({ authenticated: await hasSession(req) });
  });

  router.post("/login", async (req, res) => {
    const ip = req.ip ?? "unknown";
    const wait = lockedFor(ip);
    if (wait > 0) {
      const minutes = Math.ceil(wait / 60_000);
      res
        .status(429)
        .set("Retry-After", String(Math.ceil(wait / 1000)))
        .json({ error: "locked", message: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` });
      return;
    }
    if (!isOwnerPassphrase(req.body?.passphrase)) {
      await recordFailure(ip);
      res.status(401).json({ error: "bad_passphrase", message: "Incorrect passphrase." });
      return;
    }
    recordSuccess(ip);
    await startSession(res);
    res.json({ authenticated: true });
  });

  router.post("/logout", async (req, res) => {
    await endSession(req, res);
    res.json({ authenticated: false });
  });

  router.use(requireSession);

  // Counts, tags and core usage: everything the page shows besides the memories themselves.
  router.get("/overview", async (_req, res) => {
    const [topics, core] = await Promise.all([listTopics(namespace), listCoreMemories(namespace)]);
    res.json({
      total: topics.total,
      untagged: topics.untagged,
      topics: topics.topics.map(({ tag, count }) => ({ tag, count })),
      core: {
        count: core.length,
        chars: core.reduce((sum, memory) => sum + charLength(memory.content), 0),
        max_count: config.coreLimits.maxCount,
        max_chars: config.coreLimits.maxChars,
      },
    });
  });

  router.get("/memories", async (req, res) => {
    const filter = { ...filterQuery.parse(req.query), namespace };
    const page = listQuery.parse(req.query);
    const [memories, total] = await Promise.all([listMemories({ ...filter, ...page }), countMemories(filter)]);
    res.json({ memories, total });
  });

  // Every filter applies here too; results stay closest first, so there's no sort.
  router.get("/memories/search", async (req, res) => {
    const filter = filterQuery.parse(req.query);
    const { q, limit } = searchQuery.parse(req.query);
    const memories = await searchMemories({ ...filter, namespace, query: q, limit, minSimilarity: 0.2 });
    res.json({ memories, total: memories.length });
  });

  router.post("/memories", async (req, res) => {
    res.status(201).json(await createMemory({ ...createBody.parse(req.body), namespace }));
  });

  router.post("/memories/bulk", async (req, res) => {
    const body = bulkBody.parse(req.body);
    let affected: number;
    if (body.action === "delete") affected = (await deleteMemories(namespace, body.ids)).length;
    else if (body.action === "review") affected = (await markReviewed(namespace, body.ids)).length;
    else affected = await retagMemories({ namespace, ids: body.ids, add: body.add, remove: body.remove });
    res.json({ affected });
  });

  router.patch("/memories/:id", async (req, res) => {
    const memory = await updateMemory({ ...updateBody.parse(req.body), id: memoryId(req), namespace });
    if (!memory) throw new NotFound();
    res.json(memory);
  });

  router.delete("/memories/:id", async (req, res) => {
    if (!(await deleteMemory(namespace, memoryId(req)))) throw new NotFound();
    res.json({ deleted: req.params.id });
  });

  router.use((_req, res) => {
    res.status(404).json({ error: "not_found", message: "No such endpoint." });
  });
  router.use(onError);
  return router;
}
