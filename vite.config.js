import { defineConfig } from 'vite';

// Relative base so the built `dist` folder works from any sub-path or static host.
// Override with `VITE_BASE=/my-repo/ npm run build` if an absolute base is required.
export default defineConfig({
  base: process.env.VITE_BASE || './',
  server: { port: 5173 },
  preview: { port: 4173 },
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
});
