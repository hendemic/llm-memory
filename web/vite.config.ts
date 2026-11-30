import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const ds = fileURLToPath(new URL("./vendor/ds/src", import.meta.url));

export default defineConfig({
  plugins: [vue()],
  resolve: {
    // The design system is vendored for now (see vendor/ds/README.md). Imports use the package
    // name, so switching to the published @hendemic/ds only means deleting these aliases.
    alias: [
      { find: /^@hendemic\/ds$/, replacement: `${ds}/index.ts` },
      { find: /^@hendemic\/ds\//, replacement: `${ds}/` },
    ],
  },
  server: {
    port: 5173,
    // `npm run dev` at the repo root serves the API.
    proxy: { "/api": "http://localhost:3000" },
  },
});
