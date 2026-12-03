// Capturas de todas las pantallas en Edge, en varios anchos y en los dos modos.
// node capturas.mjs <carpeta-salida> [anchos separados por comas]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { arrancar, USUARIO, CLAVE } from './servidor-local.mjs';

const salida = path.resolve(process.argv[2] ?? 'capturas');
const anchos = (process.argv[3] ?? '1440,1280,768,375').split(',').map(Number);
fs.mkdirSync(salida, { recursive: true });

const s = await arrancar();
const navegador = await chromium.launch({ channel: 'msedge' });
const errores = [];
try {
  const pantallas = [
    ['hoy', '/hoy'],
    ['calendario-mes', '/calendario/mes'],
    ['calendario-semana', '/calendario/semana'],
    ['calendario-agenda', '/calendario/agenda'],
    ['proyecto', null],
    ['proyectos', '/proyectos'],
    ['notas', '/notas'],
    ['bandeja', '/bandeja'],
    ['buscar', '/buscar?q=pago'],
    ['ajustes-agente', '/ajustes/agente'],
    ['ajustes-tipos', '/ajustes/tipos'],
    ['ajustes-avisos', '/ajustes/avisos'],
  ];
  const pf = (await s.api('GET', '/api/proyectos')).proyectos.find((p) => p.nombre === 'pidefacil');
  for (const tema of ['light', 'dark']) {
    const ctx = await navegador.newContext({ colorScheme: tema, locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    await ctx.addInitScript(() => localStorage.setItem('permitir-navegador', '1'));
    const pagina = await ctx.newPage();
    pagina.on('pageerror', (e) => errores.push(`${tema}: ${e.message}`));
    pagina.on('console', (m) => m.type() === 'error' && errores.push(`${tema} consola: ${m.text()}`));
    await pagina.goto(s.base + '/hoy');
    await pagina.fill('#c1', USUARIO);
    await pagina.fill('#c2', CLAVE);
    await pagina.click('button[type=submit]');
    await pagina.waitForSelector('.lateral');
    for (const ancho of anchos) {
      await pagina.setViewportSize({ width: ancho, height: ancho < 800 ? 812 : 900 });
      for (const [nombre, ruta] of pantallas) {
        await pagina.goto(s.base + (ruta ?? `/proyectos/${pf.id}`));
        await pagina.waitForTimeout(400);
        const ancha = await pagina.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        if (ancha) errores.push(`${tema} ${ancho}: desplazamiento horizontal en ${nombre}`);
        await pagina.screenshot({ path: path.join(salida, `${nombre}-${ancho}-${tema === 'light' ? 'claro' : 'oscuro'}.png`) });
      }
    }
    // la ventanita de propuestas de la bandeja
    await pagina.setViewportSize({ width: 1440, height: 900 });
    await pagina.goto(s.base + '/hoy');
    await pagina.click('.fila >> text=Revisar pagos de noviembre');
    await pagina.waitForTimeout(300);
    await pagina.screenshot({ path: path.join(salida, `hoy-seleccion-1440-${tema === 'light' ? 'claro' : 'oscuro'}.png`) });
    await pagina.click('.fila >> text=Revisar pagos de noviembre', { button: 'right' });
    await pagina.waitForTimeout(300);
    await pagina.screenshot({ path: path.join(salida, `hoy-menu-1440-${tema === 'light' ? 'claro' : 'oscuro'}.png`) });
    await pagina.keyboard.press('Escape');
    await pagina.click('.fila .btn.agente >> nth=0');
    await pagina.waitForSelector('.dialogo');
    await pagina.waitForTimeout(400);
    await pagina.screenshot({ path: path.join(salida, `propuestas-1440-${tema === 'light' ? 'claro' : 'oscuro'}.png`) });
    await ctx.close();
  }
} finally {
  await navegador.close();
  await s.parar();
}
console.log(errores.length ? `Problemas:\n${errores.join('\n')}` : 'Sin errores ni desplazamiento horizontal.');
console.log(`Capturas en ${salida}`);
