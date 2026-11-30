import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
let html = await readFile(resolve(dist, 'index.html'), 'utf8');
const script = html.match(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/);
if (!script || !style) throw new Error('No se encontraron los archivos compilados de Vite. Ejecuta npm run build primero.');
let js = await readFile(resolve(dist, script[1].replace(/^\//, '')), 'utf8');
for (const asset of await readdir(resolve(dist, 'assets'))) {
  const extension = asset.split('.').at(-1)?.toLowerCase();
  const mime = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp' }[extension];
  if (mime) {
    const bytes = await readFile(resolve(dist, 'assets', asset));
    js = js.replaceAll(`/assets/${asset}`, `data:${mime};base64,${bytes.toString('base64')}`);
  }
}
const css = await readFile(resolve(dist, style[1].replace(/^\//, '')), 'utf8');
html = html.replace(script[0], () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`);
html = html.replace(style[0], () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`);
await writeFile(resolve(root, 'MyCar.html'), html, 'utf8');
console.log('MyCar.html creado con JavaScript y CSS integrados y tipografías del sistema.');
