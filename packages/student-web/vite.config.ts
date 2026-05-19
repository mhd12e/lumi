import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['fonts/*.woff2', 'fonts/*.woff'],
      manifest: {
        name: 'Lumi Student Portal',
        short_name: 'Lumi',
        description: 'Your lessons, your way - adaptive learning for every student',
        theme_color: '#F97316',
        background_color: '#FFFBF5',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /\/api\/me\/lessons/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'lessons-api',
              expiration: { maxEntries: 50, maxAgeSeconds: 86400 },
            },
          },
          {
            urlPattern: /\/api\/me\/lessons\/.+/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'lesson-content',
              expiration: { maxEntries: 50, maxAgeSeconds: 86400 },
            },
          },
          {
            urlPattern: /\.wav$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 604800 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    allowedHosts: ['student-lumi.mhd12.dev'],
    port: 5174,
    host: '0.0.0.0',
    proxy: (() => {
      const target = process.env.BACKEND_URL || 'http://backend:3000';
      return {
        '/api':    { target, changeOrigin: true },
        '/health': { target, changeOrigin: true },
      };
    })(),
  },
});
