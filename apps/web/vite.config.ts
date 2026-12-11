import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import pkg from './package.json';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  // Relative asset paths: the same build runs at the site root or under /krazy/.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // A new version waits until she taps "refresh" in the update card, so a puzzle is never cut short.
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-32.png', 'brand/logo.webp', 'brand/icon.webp'],
      manifest: {
        name: 'Krazy',
        short_name: 'Krazy',
        description: 'עולם קטן של אתגרים',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        orientation: 'portrait',
        // Relative, so the app works from any address (a GitHub Pages subfolder, a custom domain).
        start_url: './',
        scope: './',
        background_color: '#f8f3ef',
        theme_color: '#f8f3ef',
        icons: [
          { src: 'icons/icon-192.png?v=3', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png?v=3', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png?v=3', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,webp,svg,json}'],
        // The app is one bundle of a little over 2 MiB (clue banks, songs, maps): precache it
        // whole so it plays offline. Above the default 2 MiB limit the build fails outright.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  worker: {
    format: 'es',
  },
});
