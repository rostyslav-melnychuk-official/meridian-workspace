import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig, type Plugin } from 'vite';

/** edge from the compose stack: the gateway's public origin in development. */
const EDGE_ORIGIN = 'http://localhost:8080';

/**
 * The SPA (ADR-006). `pnpm dev` proxies /api to edge from the compose stack
 * (`pnpm stack --profile full up -d --build`); `pnpm dev:mock` answers /api from MSW handlers
 * instead (src/test/msw), so screens can be built without the backend. edge serves the build.
 */
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'mock' ? [msw(), mockGoogleSignIn()] : [])],
  server: {
    port: 5173,
    // Same origin as in production: cookies and SSE work without CORS.
    proxy:
      mode === 'mock'
        ? undefined
        : {
            '/api': {
              target: EDGE_ORIGIN,
              changeOrigin: true,
              // The gateway refuses state-changing requests from any origin but its public one
              // (edge); the page runs on :5173, so present the request as edge's.
              configure: (proxy) => {
                proxy.on('proxyReq', (proxyReq) => {
                  if (proxyReq.getHeader('origin')) proxyReq.setHeader('origin', EDGE_ORIGIN);
                });
              },
            },
          },
  },
  build: {
    // edge serves /assets/* as immutable; file names carry a content hash.
    assetsDir: 'assets',
    sourcemap: true,
    // Fonts stay files: edge's CSP allows fonts from 'self' only, not data: URIs.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
}));

/**
 * `pnpm dev:mock` only: sign-in is a page navigation, which MSW doesn't intercept. Answer
 * `/api/auth/google` like the gateway does after a successful sign-in: forget the mock sign-out
 * (src/test/msw/handlers.ts) and go back to `returnTo`.
 */
function mockGoogleSignIn(): Plugin {
  return {
    name: 'meridian:mock-google-sign-in',
    configureServer(server) {
      server.middlewares.use('/api/auth/google', (req, res) => {
        const returnTo = new URL(req.url ?? '/', 'http://localhost').searchParams.get('returnTo');
        const safe = returnTo?.startsWith('/') && !/^\/[/\\]/.test(returnTo) ? returnTo : '/';
        res.statusCode = 302;
        res.setHeader('Set-Cookie', 'meridian-mock-signed-out=; Path=/; Max-Age=0; SameSite=Lax');
        res.setHeader('Location', safe);
        res.end();
      });
    },
  };
}
