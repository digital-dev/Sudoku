import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // Explicit excludes: specifying `exclude` overrides Vitest's built-in
    // defaults, so we re-list them (node_modules, .git — per the installed
    // vitest@4.1.10 defaults) plus dist/ and dist-electron/, which hold
    // compiled build output (including compiled *.test.js artifacts from
    // `npm run build`) that must never be picked up as test suites.
    exclude: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/dist-electron/**'],
  },
});
