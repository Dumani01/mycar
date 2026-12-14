import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const baseUrl = process.env.MYCAR_BASE_URL || 'http://127.0.0.1:5173';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });

try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      for (const view of ['bienvenida', 'acceso', 'registro', 'documento legal', '404']) {
        if (view === 'acceso') await page.getByRole('button', { name: 'Acceder' }).click();
        if (view === 'registro') await page.getByRole('button', { name: 'Crear cuenta' }).first().click();
        if (view === 'documento legal') {
          await page.getByRole('button', { name: /Leer términos/i }).click();
          assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Cerrar documento');
        }
        if (view === '404') await page.goto(new URL('/404', baseUrl).href, { waitUntil: 'domcontentloaded' });

        const result = await new AxeBuilder({ page }).analyze();
        const violations = result.violations.map(({ id, nodes }) => `${id}: ${nodes.map(node => node.target.join(' ')).join(', ')}`);
        assert.deepEqual(violations, [], `${view} a ${width}px tiene errores de accesibilidad`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${view} a ${width}px desborda horizontalmente`);
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${view} a ${width}px desborda con texto al 200 %`);
        if (view === '404') {
          const gap = await page.evaluate(() => {
            const heading = document.querySelector('h1');
            const art = document.querySelector('[aria-hidden="true"].motion-reduce\\:hidden');
            return art.getBoundingClientRect().top - heading.getBoundingClientRect().bottom;
          });
          assert.ok(gap >= 0, 'La ilustración 404 cubre el título al ampliar texto');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          assert.equal(await page.locator('[aria-hidden="true"].motion-reduce\\:hidden').evaluate(element => getComputedStyle(element).display), 'none');
        }
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
        console.log(`${view} ${width}px: axe PASS, sin desbordamiento`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
