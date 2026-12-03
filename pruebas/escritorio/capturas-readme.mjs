// Capturas para el README, con la aplicación de escritorio de verdad y datos de ejemplo.
// node pruebas/escritorio/capturas-readme.mjs   (escribe en docs/img)
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const { _electron } = createRequire(path.join(AQUI, '../web/package.json'))('playwright');
const { arrancar, USUARIO, CLAVE } = await import('../web/servidor-local.mjs');
const ESCRITORIO = path.resolve(AQUI, '../../escritorio');
const ELECTRON = createRequire(path.join(ESCRITORIO, 'package.json'))('electron');
const SALIDA = path.resolve(AQUI, '../../docs/img');
fs.mkdirSync(SALIDA, { recursive: true });
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

const s = await arrancar();
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'org-capturas-'));
const app = await _electron.launch({
  executablePath: ELECTRON,
  args: [ESCRITORIO],
  env: { ...process.env, ORGANIZADOR_URL: s.base, ORGANIZADOR_MCP: 'organizador-capturas', ORGANIZADOR_DATOS_APP: datos },
});
try {
  let v;
  while (!(v = app.windows().find((w) => w.url().startsWith(s.base)))) await espera(300);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.getTitle() === 'Organizador' && w.setSize(1440, 900)));
  await v.setViewportSize({ width: 1440, height: 900 });
  await v.waitForSelector('#c1');
  await v.screenshot({ path: path.join(SALIDA, 'entrar.png') });
  await v.fill('#c1', USUARIO);
  await v.fill('#c2', CLAVE);
  await v.click('button[type=submit]');
  await v.waitForSelector('.lateral');
  while (!(await v.evaluate(() => window.organizador.estado())).mcp) await espera(500);

  // conversación en el chat y ventanita de confirmación
  await v.fill('.chat textarea', '¿qué tengo para hoy?');
  await v.press('.chat textarea', 'Enter');
  while ((await v.locator('.respuesta:not(.error):not(.sistema)').count()) < 1 || (await v.evaluate(() => window.organizador.chat.historial())).ocupado) await espera(500);
  await v.fill('.chat textarea', 'pidefacil: revisar facturas de diciembre, llamar a Pepe el viernes');
  await v.press('.chat textarea', 'Enter');
  await v.waitForSelector('.dialogo .prop-fila', { timeout: 60_000 });
  await espera(1500);
  await v.screenshot({ path: path.join(SALIDA, 'propuestas.png') });
  await v.click('.dialogo-pie >> text=Guardar');
  await v.waitForSelector('.dialogo', { state: 'detached' });
  while ((await v.evaluate(() => window.organizador.chat.historial())).ocupado) await espera(500);
  await espera(800);
  await v.goto(`${s.base}/hoy`);
  await v.waitForSelector('.grupo');
  await v.click('.fila >> text=Revisar pagos de noviembre');
  await espera(800);
  await v.screenshot({ path: path.join(SALIDA, 'portada.png') });
  // menú de clic derecho sobre una tarea
  await v.click('.fila >> text=Pagar la luz', { button: 'right' });
  await espera(300);
  await v.screenshot({ path: path.join(SALIDA, 'menu.png') });
  await v.keyboard.press('Escape');

  const pf = (await s.api('GET', '/api/proyectos')).proyectos.find((p) => p.nombre === 'pidefacil');
  for (const [nombre, ruta] of [['proyecto', `/proyectos/${pf.id}`], ['calendario', '/calendario/mes'], ['tipos', '/ajustes/tipos'], ['dispositivos', '/ajustes/dispositivos']]) {
    await v.goto(s.base + ruta);
    await espera(900);
    await v.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
  }
  // modo oscuro
  await v.emulateMedia({ colorScheme: 'dark' });
  await v.goto(`${s.base}/proyectos/${pf.id}`);
  await espera(900);
  await v.screenshot({ path: path.join(SALIDA, 'oscuro.png') });
  await v.emulateMedia({ colorScheme: 'light' });

  // caja de Mayús + F2
  await new Promise((ok) => execFile('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("+{F2}")'], ok));
  let r;
  while (!(r = app.windows().find((w) => w.url().endsWith('rapido.html')))) await espera(300);
  await r.fill('#t', 'casa: comprar pilas mañana');
  await espera(300);
  await r.screenshot({ path: path.join(SALIDA, 'apuntar-rapido.png'), omitBackground: true });
  await r.press('#t', 'Escape');

  // salir para quitar el MCP de prueba de Claude Code
  await v.goto(`${s.base}/hoy`);
  await v.click('.menu-boton >> text=Archivo');
  await v.click('.menu-flotante >> text=Cerrar sesión');
  await v.waitForSelector('#c1', { timeout: 30_000 });
} finally {
  await app.close().catch(() => {});
  await s.parar();
  fs.rmSync(datos, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
console.log(`Capturas en ${SALIDA}`);
