import { defineConfig } from 'vitest/config';

// Unit tests for the app's pure modules (no DOM, no Vite plugins).
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
