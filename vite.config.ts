import fs from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function injectSwPrecachePlugin(): Plugin {
  return {
    name: 'follion-sw-precache',
    apply: 'build',
    async closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const assetsDir = path.join(distDir, 'assets');
      const swPath = path.join(distDir, 'sw.js');

      try {
        const [files, swContent] = await Promise.all([
          fs.readdir(assetsDir),
          fs.readFile(swPath, 'utf8'),
        ]);

        const precacheAssets = files
          .filter(
            (name) =>
              (name.endsWith('.js') || name.endsWith('.css')) &&
              !name.startsWith('xlsx-')
          )
          .sort()
          .map((name) => `/assets/${name}`);

        const updatedSw = swContent.replace(
          'const BUILD_ASSETS = [];',
          `const BUILD_ASSETS = ${JSON.stringify(precacheAssets)};`
        );
        await fs.writeFile(swPath, updatedSw, 'utf8');
      } catch (err) {
        console.warn('Gagal menyuntikkan daftar aset ke dist/sw.js:', err);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), injectSwPrecachePlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
