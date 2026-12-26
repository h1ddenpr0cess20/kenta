import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';

// The engine comes from node_modules (package.json pins it). To play against a checkout of the engine
// instead, `npm install ../madness-engine`: npm links it, and the dev server is let read it where it is.
const engine = (() => {
  try { return realpathSync(resolve('node_modules/madness-engine')); } catch { return null; }
})();

export default defineConfig({
  base: './',
  server: { host: true, fs: { allow: [searchForWorkspaceRoot(process.cwd()), ...(engine ? [engine] : [])] } },
  // The engine is plain modules: served as they are, its workers (`new URL(…, import.meta.url)`) are found.
  optimizeDeps: { exclude: ['madness-engine'] },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
    // Keep the pinned engine cacheable across game updates.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/madness-engine/src/vehicles/boats/')) return 'fleet';
          if (id.endsWith('-gi.json')) return 'uniforms';
          if (id.includes('/node_modules/madness-engine/')) return 'madness';
        },
      },
    },
  },
});
