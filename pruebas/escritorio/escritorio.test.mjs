// Prueba de principio a fin de la aplicación de escritorio contra un servidor local.
// Usa el Claude Code de este PC (gasta un poco de la suscripción). node --test pruebas/escritorio/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const requerir = createRequire(path.join(AQUI, '../web/package.json'));
const { _electron } = requerir('playwright');
const { arrancar, USUARIO, CLAVE } = await import('../web/servidor-local.mjs');
const ESCRITORIO = path.resolve(AQUI, '../../escritorio');
const ELECTRON = createRequire(path.join(ESCRITORIO, 'package.json'))('electron');
const MCP = 'organizador-prueba-escritorio';

let s;
let app;
let ventana;
const datosApp = fs.mkdtempSync(path.join(os.tmpdir(), 'organizador-app-'));
const configClaude = () => JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8'));
const esperar = async (fn, ms = 60_000, paso = 500) => {
  const fin = Date.now() + ms;
  for (;;) {
    const r = await fn();
    if (r) return r;
    if (Date.now() > fin) throw new Error('tiempo agotado');
    await new Promise((ok) => setTimeout(ok, paso));
  }
};

before(async () => {
  s = await arrancar();
  app = await _electron.launch({
    executablePath: ELECTRON,
    args: [ESCRITORIO],
    env: { ...process.env, ORGANIZADOR_URL: s.base, ORGANIZADOR_MCP: MCP, ORGANIZADOR_DATOS_APP: datosApp },
  });
  ventana = await esperar(async () => app.windows().find((w) => w.url().startsWith(s.base)), 30_000);
});
after(async () => {
  await app?.close().catch(() => {});
  await s?.parar();
  fs.rmSync(datosApp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
});

test('entrar en la ventana da de alta el PC y registra el MCP en Claude Code', async () => {
  await ventana.waitForSelector('#c1');
  await ventana.fill('#c1', USUARIO);
  await ventana.fill('#c2', CLAVE);
  await ventana.click('button[type=submit]');
  await ventana.waitForSelector('.lateral');
  const estado = await esperar(async () => {
    const e = await ventana.evaluate(() => window.organizador.estado());
    return e.dispositivo && e.mcp ? e : null;
  });
  assert.equal(estado.claude.sesion, true, estado.claude.mensaje);
  const m = configClaude().mcpServers[MCP];
  assert.equal(m.url, `${s.base}/mcp`);
  const disp = (await s.api('GET', '/api/dispositivos')).dispositivos;
  assert.ok(disp.find((d) => d.id === estado.dispositivo.id && !d.anulado));
});

test('chat: dos tareas propuestas, se corrigen y se guardan', async () => {
  await ventana.fill('.chat textarea', 'pidefacil: revisar facturas de diciembre, llamar a Pepe el viernes');
  const t0 = Date.now();
  await ventana.press('.chat textarea', 'Enter');
  await ventana.waitForSelector('.dialogo .prop-fila', { timeout: 60_000 });
  console.log(`  ventanita a los ${Date.now() - t0} ms`);
  await ventana.waitForTimeout(500);
  const filas = ventana.locator('.dialogo .prop-fila');
  assert.equal(await filas.count(), 2);
  await ventana.click('.dialogo-pie >> text=Guardar');
  await ventana.waitForSelector('.dialogo', { state: 'detached' });
  const tareas = (await s.api('GET', '/api/tareas?proyecto=pidefacil')).tareas;
  const pepe = tareas.find((t) => /pepe/i.test(t.texto));
  assert.ok(tareas.find((t) => /facturas/i.test(t.texto)));
  assert.ok(pepe?.fecha, 'la llamada lleva fecha');
  assert.equal(pepe.origen, 'chat');
});

test('chat: pregunta sobre los datos, sin apuntar nada', async () => {
  const antes = (await s.api('GET', '/api/propuestas')).propuestas.length;
  await ventana.fill('.chat textarea', '¿qué tareas tengo abiertas en pidefacil?');
  await ventana.press('.chat textarea', 'Enter');
  await esperar(async () => !(await ventana.evaluate(() => window.organizador.chat.historial())).ocupado && (await ventana.locator('.respuesta:not(.error):not(.sistema)').count()) >= 2);
  const texto = (await ventana.locator('.respuesta:not(.error):not(.sistema)').last().textContent()) ?? '';
  assert.match(texto, /factura|Pepe|pagos|presupuesto|Juan|precios|error 500/i);
  assert.equal((await s.api('GET', '/api/propuestas')).propuestas.length, antes);
});

test('chat: cambiar de modelo mantiene la conversación', async () => {
  await ventana.click('.chat .cabecera-panel button[aria-label="Modelo del agente"]');
  await ventana.click('.menu-flotante >> text=Sonnet');
  await ventana.fill('.chat textarea', '¿De qué proyecto te he preguntado antes? Responde solo el nombre.');
  await ventana.press('.chat textarea', 'Enter');
  await esperar(async () => !(await ventana.evaluate(() => window.organizador.chat.historial())).ocupado && (await ventana.locator('.respuesta:not(.error):not(.sistema)').count()) >= 3);
  assert.match((await ventana.locator('.respuesta:not(.error):not(.sistema)').last().textContent()) ?? '', /pidefacil/i);
  assert.equal((await ventana.evaluate(() => window.organizador.chat.historial())).modelo, 'sonnet');
});

test('chat: un archivo adjunto llega al agente y lo lee', async () => {
  await ventana.setInputFiles('.chat input[type=file]', { name: 'clave.txt', mimeType: 'text/plain', buffer: Buffer.from('La palabra secreta es GIRASOL-42.') });
  await ventana.waitForSelector('.chat-adjuntos .adjunto >> text=clave.txt');
  await ventana.fill('.chat textarea', '¿Qué palabra secreta pone en el archivo? Responde solo la palabra.');
  await ventana.press('.chat textarea', 'Enter');
  await ventana.waitForSelector('.burbuja .adjunto >> text=clave.txt');
  await esperar(async () => !(await ventana.evaluate(() => window.organizador.chat.historial())).ocupado && (await ventana.locator('.respuesta:not(.error):not(.sistema)').count()) >= 4);
  assert.match((await ventana.locator('.respuesta:not(.error):not(.sistema)').last().textContent()) ?? '', /GIRASOL-42/);
});

test('Mayús + F2: guarda en la bandeja y el clasificador deja una propuesta', async () => {
  await new Promise((ok) => execFile('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("+{F2}")'], ok));
  const rapida = await esperar(async () => app.windows().find((w) => w.url().endsWith('rapido.html')), 10_000);
  await rapida.waitForSelector('#t');
  await rapida.fill('#t', 'casa: comprar pilas mañana');
  await rapida.press('#t', 'Enter');
  await rapida.waitForSelector('.estado.ok');
  const b = await esperar(async () => {
    const hoy = (await s.api('GET', '/api/hoy')).bandeja.find((x) => x.texto === 'casa: comprar pilas mañana');
    return hoy?.estado === 'propuesta' ? hoy : null;
  }, 90_000, 1000);
  assert.equal(b.propuestas.length, 1);
  assert.equal(b.propuestas[0].datos.proyecto, 'casa');
  assert.match(b.propuestas[0].datos.texto, /pilas/i);
});

test('salir: anula el PC y quita el MCP de Claude Code', async () => {
  const id = (await ventana.evaluate(() => window.organizador.estado())).dispositivo.id;
  await ventana.click('.menu-boton >> text=Archivo');
  await ventana.click('.menu-flotante >> text=Cerrar sesión');
  await ventana.waitForSelector('#c1', { timeout: 30_000 });
  assert.equal(configClaude().mcpServers?.[MCP], undefined);
  const d = (await s.api('GET', '/api/dispositivos')).dispositivos.find((x) => x.id === id);
  assert.ok(d.anulado);
});
