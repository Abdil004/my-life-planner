// Собирает приложение в ОДИН html-файл, который открывается двойным щелчком без сервера.
// Запуск: npm run build:single  →  dist-single/my-life-planner-pro.html
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
let html = readFileSync(join(dist, 'index.html'), 'utf8');
const assets = readdirSync(join(dist, 'assets'));

for (const f of assets.filter((x) => x.endsWith('.css'))) {
  const css = readFileSync(join(dist, 'assets', f), 'utf8');
  html = html.replace(new RegExp(`<link[^>]+href="\\./assets/${f.replace('.', '\\.')}"[^>]*>`), () => `<style>${css}</style>`);
}
for (const f of assets.filter((x) => x.endsWith('.js'))) {
  const js = readFileSync(join(dist, 'assets', f), 'utf8').replace(/<\/script/gi, '<\\/script');
  html = html.replace(new RegExp(`<script[^>]+src="\\./assets/${f.replace('.', '\\.')}"[^>]*></script>`), () => `<script type="module">${js}</script>`);
}
const icon = readFileSync(join(dist, 'icon.svg'), 'utf8');
html = html
  .replace(/<link rel="manifest"[^>]*>\s*/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(icon)}">`);

mkdirSync('dist-single', { recursive: true });
writeFileSync('dist-single/my-life-planner-pro.html', html);
console.log(`Готово: dist-single/my-life-planner-pro.html (${Math.round(html.length / 1024)} КБ)`);
