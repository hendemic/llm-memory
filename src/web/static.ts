import { existsSync } from "node:fs";
import path from "node:path";
import express, { type Router } from "express";

// Built by `npm run build:web`. Both src/web (tsx) and dist/web (node) sit two levels below the repo root.
const WEB_DIST = path.resolve(import.meta.dirname, "../../web/dist");

const PAGE_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; " +
    "frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-cache",
};

/** Serves the editor UI at `/`. The page itself holds no data; everything comes from /api. */
export function webStaticRouter(): Router {
  const router = express.Router();
  if (!existsSync(path.join(WEB_DIST, "index.html"))) {
    console.warn(`Editor UI not built (${WEB_DIST} missing); run "npm run build:web" to serve it.`);
    return router;
  }
  router.get("/", (_req, res) => {
    // `root` keeps a dot-directory above the checkout (a worktree under .claude/) from tripping the dotfile guard.
    res.set(PAGE_HEADERS).sendFile("index.html", { root: WEB_DIST });
  });
  // Vite fingerprints everything under /assets, so it can be cached for good.
  router.use(
    "/assets",
    express.static(path.join(WEB_DIST, "assets"), { immutable: true, maxAge: "1y", fallthrough: false, index: false }),
  );
  return router;
}
