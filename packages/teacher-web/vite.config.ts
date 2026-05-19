import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// In compose the backend is reachable as http://backend:3000.
// On a developer host without Docker, set BACKEND_URL=http://localhost:3000
// (or run `npm run dev` and let the default kick in).
const BACKEND = process.env.BACKEND_URL || 'http://backend:3000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    allowedHosts: ['lumi.mhd12.dev'],
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api':    { target: BACKEND, changeOrigin: true },
      '/health': { target: BACKEND, changeOrigin: true },
    },
  },
});
