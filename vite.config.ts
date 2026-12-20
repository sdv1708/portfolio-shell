import { resolve } from "node:path";
import { defineConfig } from "vite";

// Pure static build. Output goes to dist/ ready for Cloudflare Workers
// Static Assets. Two pages: the portfolio (index.html) and the original
// terminal (terminal.html). The optional @mlc-ai/web-llm dependency is
// loaded from a CDN at runtime, so it is excluded from the bundle.
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    outDir: "dist",
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        terminal: resolve(__dirname, "terminal.html"),
      },
    },
  },
});
