import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import tsconfigPaths from 'vite-tsconfig-paths'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  build: {
    // Keep font files out of the CSS as base64: inlining bloats the
    // render-blocking stylesheet. Fonts load on demand instead.
    assetsInlineLimit: (filePath: string) =>
      /\.(woff2?|ttf|otf)$/.test(filePath) ? false : undefined,
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})