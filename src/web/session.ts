import { createHash, randomBytes } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import { config } from "../config.js";
import { pool } from "../db.js";

// Editor sign-in sessions. Only the sha256 of the cookie value is stored, like the OAuth tokens.
const COOKIE = "llm_memory_session";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const secure = config.publicUrl.startsWith("https://");

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

function cookieAttributes(maxAgeSeconds: number): string {
  // Strict: the cookie never rides along on a request another site started.
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;
}

function readCookie(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === COOKIE) return value.join("=");
  }
  return undefined;
}

export async function startSession(res: Response): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await pool.query("DELETE FROM web_sessions WHERE expires_at < now()");
  await pool.query("INSERT INTO web_sessions (token_hash, expires_at) VALUES ($1, $2)", [
    hash(token),
    new Date(Date.now() + TTL_MS),
  ]);
  res.append("Set-Cookie", `${COOKIE}=${token}; ${cookieAttributes(TTL_MS / 1000)}`);
}

export async function endSession(req: Request, res: Response): Promise<void> {
  const token = readCookie(req);
  if (token) await pool.query("DELETE FROM web_sessions WHERE token_hash = $1", [hash(token)]);
  res.append("Set-Cookie", `${COOKIE}=; ${cookieAttributes(0)}`);
}

export async function hasSession(req: Request): Promise<boolean> {
  const token = readCookie(req);
  if (!token) return false;
  const { rowCount } = await pool.query("SELECT 1 FROM web_sessions WHERE token_hash = $1 AND expires_at > now()", [
    hash(token),
  ]);
  return (rowCount ?? 0) > 0;
}

export const requireSession: RequestHandler = async (req, res, next) => {
  if (await hasSession(req)) return next();
  res.status(401).json({ error: "unauthenticated", message: "Sign in to continue." });
};

/**
 * Rejects state-changing requests that a page on another origin started. SameSite=Strict already
 * keeps the cookie off those; this also covers sign-in, which has no cookie to withhold.
 */
export const sameOriginWrites: RequestHandler = (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") return next();
  const origin = req.headers.origin;
  let host: string | undefined;
  try {
    host = origin ? new URL(origin).host : undefined;
  } catch {
    host = undefined;
  }
  if (host && host === req.headers.host) return next();
  res.status(403).json({ error: "cross_origin", message: "Cross-origin request refused." });
};
