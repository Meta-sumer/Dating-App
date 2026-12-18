import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * The console talks to the same API as the app. Proxied in dev rather than
 * pointed at an absolute URL so the browser sees one origin and there is no CORS
 * dance — `server/.env` only allows a fixed list of origins.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: {
      '/api': {
        // Must match PORT in ../server/.env.
        target: 'http://localhost:4010',
        changeOrigin: true,
      },
    },
  },
});
