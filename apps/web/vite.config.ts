import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig } from 'vite';

/**
 * The SPA (ADR-006). `pnpm dev` proxies /api to edge from the compose stack
 * (`pnpm stack --profile full up -d --build`); `pnpm dev:mock` answers /api from MSW handlers
 * instead (src/test/msw), so screens can be built without the backend. edge serves the build.
 */
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'mock' ? [msw()] : [])],
  server: {
    port: 5173,
    // Same origin as in production: cookies and SSE work without CORS.
    proxy: mode === 'mock' ? undefined : { '/api': 'http://localhost:8080' },
  },
  build: {
    // edge serves /assets/* as immutable; file names carry a content hash.
    assetsDir: 'assets',
    sourcemap: true,
    // Fonts stay files: edge's CSP allows fonts from 'self' only, not data: URIs.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
}));
