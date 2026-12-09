import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],

    // ── Dev server ────────────────────────────────────────────────────────────
    server: {
      port: 5173,
      // Proxy /api calls to the Express backend during development so the
      // browser never sees a CORS preflight for same-origin paths.
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:5000',
          changeOrigin: true,
          secure: false,
        },
      },
    },

    // ── Production preview server ─────────────────────────────────────────────
    preview: {
      port: 4173,
    },

    // ── Build ────────────────────────────────────────────────────────────────
    build: {
      outDir: 'dist',
      // Emit a sourcemap in production so errors are debuggable without
      // exposing the full source — use 'hidden' to keep it off the CDN.
      sourcemap: mode === 'production' ? 'hidden' : true,
      rollupOptions: {
        output: {
          // Split vendor bundle for better long-term caching.
          // Vite 8 (rolldown) requires manualChunks to be a function.
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (
                id.includes('react') ||
                id.includes('react-dom') ||
                id.includes('react-router')
              ) {
                return 'vendor';
              }
            }
          },
        },
      },
    },
  };
});
