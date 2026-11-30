/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base` relatif : le même build marche en local et sous https://<compte>.github.io/repere/.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: process.env.REPERE_OUT_DIR ?? 'dist',
    emptyOutDir: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
