// Capturas de la pantalla Lienzos en Edge, en claro y oscuro. node capturas-lienzo.mjs <carpeta-salida>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { arrancar, USUARIO, CLAVE } from './servidor-local.mjs';

const salida = path.resolve(process.argv[2] ?? 'capturas');
fs.mkdirSync(salida, { recursive: true });
const s = await arrancar();
const navegador = await chromium.launch({ channel: 'msedge' });
const errores = [];
try {
  const lz = (await s.api('GET', '/api/lienzos')).lienzos.find((l) => l.nombre === 'Proyectos');
  for (const tema of ['light', 'dark']) {
    const ctx = await navegador.newContext({ colorScheme: tema, locale: 'es-ES', timezoneId: 'Europe/Madrid', viewport: { width: 1600, height: 900 } });
    await ctx.addInitScript(() => localStorage.setItem('permitir-navegador', '1'));
    const pagina = await ctx.newPage();
    pagina.on('pageerror', (e) => errores.push(`${tema}: ${e.message}`));
    pagina.on('console', (m) => m.type() === 'error' && errores.push(`${tema} consola: ${m.text()}`));
    await pagina.goto(s.base + '/hoy');
    await pagina.fill('#c1', USUARIO);
    await pagina.fill('#c2', CLAVE);
    await pagina.click('button[type=submit]');
    await pagina.waitForSelector('.lateral');
    await pagina.goto(`${s.base}/lienzos/${lz.id}`);
    await pagina.waitForSelector('.lz .el');
    await pagina.waitForTimeout(800);
    await pagina.click('[data-a=vertodo]');
    await pagina.waitForTimeout(400);
    const nombre = tema === 'light' ? 'claro' : 'oscuro';
    await pagina.screenshot({ path: path.join(salida, `lienzo-${nombre}.png`) });
    // una tarjeta elegida
    await pagina.click('.el.tarjeta .tj-cab .cj-nombre');
    await pagina.waitForTimeout(300);
    await pagina.screenshot({ path: path.join(salida, `lienzo-tarjeta-${nombre}.png`) });
    await ctx.close();
  }
} finally {
  await navegador.close();
  await s.parar();
}
if (errores.length) console.log('Errores:\n' + errores.join('\n'));
console.log(`Capturas en ${salida}`);
