import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

/** Генерирует sw.js со списком всех файлов сборки для офлайн-режима. */
function serviceWorker(): Plugin {
  return {
    name: 'mlpp-service-worker',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const assets = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html').map((f) => `./${f}`);
      const src = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8')
        .replace('__BUILD__', Date.now().toString(36))
        .replace('__ASSETS__', JSON.stringify(assets));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { chunkSizeWarningLimit: 1500 },
});
