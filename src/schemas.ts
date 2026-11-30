import { z } from "zod";

// Input shapes shared by the MCP tools and the web editor's API.
export const content = z.string().min(1).max(20_000);
export const tags = z.array(z.string().min(1).max(100)).max(50);
// A "core" key here is a common mistake (often from a stale tool schema) that would silently not take effect.
export const metadata = z
  .record(z.string(), z.unknown())
  .refine((m) => !("core" in m), "Don't put core in metadata; use the top-level core field.");
