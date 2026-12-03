// Capturas de la web de presentación (página entera) en varios anchos y en los dos modos.
// node capturas-inicio.mjs <carpeta-salida>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { arrancar } from './servidor-local.mjs';

const salida = path.resolve(process.argv[2] ?? 'capturas-inicio');
fs.mkdirSync(salida, { recursive: true });
const s = await arrancar({ datos: false });
const navegador = await chromium.launch({ channel: 'msedge' });
const problemas = [];
try {
  for (const tema of ['light', 'dark']) {
    for (const ancho of [1440, 768, 375]) {
      const ctx = await navegador.newContext({ colorScheme: tema, viewport: { width: ancho, height: 900 }, locale: 'es-ES' });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => problemas.push(e.message));
      await p.goto(s.base + '/');
      // recorre la página para que carguen las imágenes diferidas
      for (let y = 0; y < 6000; y += 600) await p.evaluate((yy) => scrollTo(0, yy), y);
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForLoadState('networkidle');
      await p.waitForTimeout(900);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problemas.push(`${tema} ${ancho}: desplazamiento horizontal`);
      await p.screenshot({ path: path.join(salida, `inicio-${ancho}-${tema === 'light' ? 'claro' : 'oscuro'}.png`), fullPage: true });
      await ctx.close();
    }
  }
} finally {
  await navegador.close();
  await s.parar();
}
console.log(problemas.length ? `Problemas:\n${problemas.join('\n')}` : 'Sin errores ni desplazamiento horizontal.');
