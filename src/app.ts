import express, { type Express, type Request, type Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { authRouter, requireMcpAuth, type OwnerAuthProvider } from "./auth/index.js";
import { pool } from "./db.js";
import { DEFAULT_NAMESPACE } from "./memories.js";
import { createServer } from "./server.js";
import { webApiRouter } from "./web/api.js";
import { webStaticRouter } from "./web/static.js";

export function createApp(provider: OwnerAuthProvider): Express {
  const app = express();
  // Railway's edge is one proxy hop; this makes req.ip the client address for rate limits.
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "db_unavailable" });
    }
  });

  app.use(authRouter(provider));

  // The editor: a static page at / and its JSON API, signed in with the owner passphrase.
  app.use("/api", webApiRouter());
  app.use(webStaticRouter());

  // Stateless Streamable HTTP: a fresh server + transport per request, no sessions to track.
  app.post("/mcp", requireMcpAuth(provider), async (req, res) => {
    // One memory pool for now. A per-connector pool would be chosen here, e.g. from req.auth.
    const server = createServer({ namespace: DEFAULT_NAMESPACE });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error("Error handling MCP request:", err);
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
      }
    }
  });

  const methodNotAllowed = (_req: Request, res: Response) => {
    res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
  };
  app.get("/mcp", methodNotAllowed);
  app.delete("/mcp", methodNotAllowed);

  return app;
}
