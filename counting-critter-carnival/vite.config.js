import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

function versionServiceWorker() {
  return {
    name: 'version-service-worker',
    closeBundle() {
      const root = resolve('dist');
      const sw = join(root, 'sw.js');
      const files = [];
      const walk = (dir) => readdirSync(dir).forEach((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (path !== sw) files.push(path);
      });
      walk(root);
      const hash = createHash('sha256');
      files.sort().forEach((path) => hash.update(relative(root, path)).update(readFileSync(path)));
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__BUILD_CACHE_VERSION__', hash.digest('hex').slice(0, 12)));
    },
  };
}

// Relative base so the built `dist` folder works from any sub-path or static host.
// Override with `VITE_BASE=/my-repo/ npm run build` if an absolute base is required.
export default defineConfig({
  base: process.env.VITE_BASE || './',
  plugins: [versionServiceWorker()],
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  optimizeDeps: { entries: ['index.html'] },
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
});
