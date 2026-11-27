/*
 * File: vite.config.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Configures Vite with React, Tailwind CSS v4, relative base path ("./") for
 *              zero-config GitHub Pages hosting, and Vitest test environment settings.
 */
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative base ensures assets resolve properly on GitHub Pages subpaths (e.g. /repo-name/)
  // Author: Nipuna Lakruwan | Date: 2026-11-27
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          qr: ['qrcode', 'jsqr'],
          ui: ['lucide-react'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
