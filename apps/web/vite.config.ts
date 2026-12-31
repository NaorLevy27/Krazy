import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import pkg from './package.json';
import changes from './src/app/changes.json';

/*
 * The countdown site (github.com/NaorLevy27/krazy-surprize) is built from this app with
 * VITE_COUNTDOWN_ONLY=1 and VITE_DOORS_UNTIL=<the last night already reached>. Then:
 * - FullApp is swapped for an empty stub, so none of Krazy's own screens are on that site;
 * - doors and messages of later nights are cut out of the build, so they can't be found early;
 * - build.json tells the SMS sender (and the server clock) what is live.
 */
declare const process: { env: Record<string, string | undefined> };
const COUNTDOWN = process.env.VITE_COUNTDOWN_ONLY === '1';
const DOORS_UNTIL = process.env.VITE_DOORS_UNTIL ?? '';

/** Which build this is: baked into the app and written to build.json, so an open app can tell it is behind. */
const BUILT_AT = new Date().toISOString();

function countdownGate(): Plugin {
  return {
    name: 'countdown-gate',
    enforce: 'pre',
    resolveId(source, importer) {
      if (COUNTDOWN && source === './FullApp') return this.resolve('./FullAppStub', importer, { skipSelf: true });
      return null;
    },
    // Runs before Vite turns JSON into a module, so it sees (and trims) the raw JSON.
    transform(code, id) {
      if (!COUNTDOWN) return null;
      const path = id.split('?')[0]!;
      if (path.endsWith('/countdown/doors.json')) {
        const doors = JSON.parse(code) as { date: string; hour?: number }[];
        return JSON.stringify(doors.map((d) => (d.date <= DOORS_UNTIL ? d : { date: d.date, hour: d.hour })));
      }
      const night = path.match(/\/countdown\/sms\/(\d{4}-\d{2}-\d{2})\.json$/)?.[1];
      if (night && night > DOORS_UNTIL) return 'null';
      return null;
    },
    generateBundle() {
      const info = { mode: COUNTDOWN ? 'countdown' : 'full', doorsUntil: COUNTDOWN ? DOORS_UNTIL : '9999-12-31', builtAt: BUILT_AT, ...(COUNTDOWN ? {} : { version: changes.version, notes: changes.notes }) };
      this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify(info) });
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(COUNTDOWN ? pkg.version : changes.version),
    __BUILT_AT__: JSON.stringify(BUILT_AT),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  // Relative asset paths: the same build runs at the site root or under /krazy/.
  base: './',
  plugins: [
    countdownGate(),
    react(),
    VitePWA({
      // A new version waits until she taps "refresh" in the update card, so a puzzle is never cut short.
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-32.png', 'brand/logo.webp', 'brand/icon.webp'],
      manifest: {
        name: COUNTDOWN ? 'עוד קצת' : 'Krazy',
        short_name: COUNTDOWN ? 'עוד קצת' : 'Krazy',
        description: COUNTDOWN ? 'חלון אחד בכל ערב, עד 26.12' : 'עולם קטן של אתגרים',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        orientation: 'portrait',
        // Relative, so the app works from any address (a GitHub Pages subfolder, a custom domain).
        start_url: './',
        scope: './',
        background_color: '#0b0726',
        theme_color: '#0b0726',
        icons: [
          { src: 'icons/icon-192.png?v=4', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png?v=4', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png?v=4', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,webp,svg,json}'],
        // Frees a phone whose old version has no update card on the screen it is showing.
        importScripts: ['sw-rescue.js', 'push-sw.js'],
        // build.json says what is live; it must always come from the network.
        globIgnores: ['build.json'],
        // Pictures are asked for as "logo.webp?v=4": the same file, also with no net.
        ignoreURLParametersMatching: [/^v$/, /^utm_/, /^fbclid$/],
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
