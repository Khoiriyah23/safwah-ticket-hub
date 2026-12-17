import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

// One ID per build: baked into the app AND published as /version.json, so a
// running tab can tell when a newer deploy exists.
const BUILD_ID = process.env.CF_PAGES_COMMIT_SHA?.slice(0, 12) ?? String(Date.now());

function emitVersionFile(): Plugin {
  return {
    name: "emit-version-json",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version: BUILD_ID }),
      });
    },
  };
}

export default defineConfig({
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(BUILD_ID),
  },
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
    emitVersionFile(),
  ],
  build: {
    // Keep font files out of the CSS as base64: inlining bloats the
    // render-blocking stylesheet. Fonts load on demand instead.
    assetsInlineLimit: (filePath: string) =>
      /\.(woff2?|ttf|otf)$/.test(filePath) ? false : undefined,
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
});
