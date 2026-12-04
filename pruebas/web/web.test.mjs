// Pruebas de la web (estación de trabajo) en Edge con Playwright. node --test pruebas/web/web.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { arrancar, USUARIO, CLAVE } from './servidor-local.mjs';

let s;
let navegador;
let p;
const errores = [];
const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const tarea = async (texto) => (await s.api('GET', `/api/buscar?q=${encodeURIComponent(texto)}`)).resultados.find((r) => r.clase === 'tarea' && r.texto === texto);
const esperar = async (fn, ms = 5000) => {
  const fin = Date.now() + ms;
  for (;;) {
    const r = await fn();
    if (r) return r;
    if (Date.now() > fin) throw new Error('tiempo agotado');
    await new Promise((ok) => setTimeout(ok, 150));
  }
};

before(async () => {
  s = await arrancar();
  navegador = await chromium.launch({ channel: 'msedge' });
  const ctx = await navegador.newContext({ locale: 'es-ES', timezoneId: 'Europe/Madrid', viewport: { width: 1440, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  p = await ctx.newPage();
  p.on('pageerror', (e) => errores.push(e.message));
});
after(async () => {
  await navegador?.close();
  await s?.parar();
});

test('web de presentación: sin sesión, la dirección principal la enseña con el botón de descarga', async () => {
  await p.goto(s.base + '/');
  await p.waitForSelector('h1 >> text=Apunta en una línea.');
  // con instalador publicado lleva a /descargas/ultima; sin él (como aquí), a la sección de descarga
  await p.waitForLoadState('networkidle');
  assert.ok(['/descargas/ultima', '#descargar'].includes(await p.getAttribute('.portada .btn.principal', 'href')));
  assert.equal(await p.$('text=Entrar en la web'), null);
});

test('en un navegador normal, Ergo pide usar la aplicación de escritorio', async () => {
  await p.goto(s.base + '/hoy');
  await p.waitForSelector('text=Ergo se usa desde la aplicación');
  assert.equal(await p.$('#c1'), null);
  // las pruebas siguen en el navegador
  await p.evaluate(() => localStorage.setItem('permitir-navegador', '1'));
  await p.reload();
  await p.waitForSelector('#c1');
});

test('entrar: contraseña mala y buena', async () => {
  await p.goto(s.base + '/hoy');
  await p.fill('#c1', USUARIO);
  await p.fill('#c2', 'mala');
  await p.click('button[type=submit]');
  await p.waitForSelector('text=Usuario o contraseña incorrectos.');
  await p.fill('#c2', CLAVE);
  await p.click('button[type=submit]');
  await p.waitForSelector('.lateral');
});

test('hoy: grupos con lo atrasado, lo de hoy y lo que hay que revisar', async () => {
  await p.waitForSelector('.grupo.atrasadas >> text=Atrasadas');
  await p.waitForSelector('.fila >> text=Enviar presupuesto a la gestoría');
  await p.waitForSelector('.fila >> text=«mirar lo de las vacaciones»');
  await p.waitForSelector('.fila >> text=Apuntado por un agente: Revisar el error 500 del pago con tarjeta');
  assert.match(await p.textContent('.barra-estado'), /para revisar/);
});

test('bandeja: corregir la propuesta en la ventanita y guardarla', async () => {
  await p.click('.fila.agente .btn.agente >> text=Revisar y guardar');
  await p.fill('.dialogo .prop-fila input.prop-texto', 'Cambiar el filtro de la caldera (modelo nuevo)');
  await p.click('.dialogo-pie >> text=Guardar');
  await p.waitForSelector('.dialogo', { state: 'detached' });
  const t = await esperar(() => tarea('Cambiar el filtro de la caldera (modelo nuevo)'));
  assert.equal(t.origen, 'chat');
});

test('novedades: marcar como visto', async () => {
  await p.click('.fila >> text=Visto');
  await p.waitForSelector('text=Apuntado por un agente', { state: 'detached' });
});

test('panel de detalle: cambiar el título y las notas en el sitio', async () => {
  await p.click('.fila >> text=Revisar pagos de noviembre');
  const titulo = p.locator('.inspector .titulo input');
  assert.equal(await titulo.inputValue(), 'Revisar pagos de noviembre');
  await titulo.fill('Revisar pagos de noviembre y octubre');
  await titulo.press('Enter');
  await p.fill('.inspector .notas textarea', 'Pedir el extracto al banco');
  await p.click('.columnas');
  const t = await esperar(async () => {
    const x = await tarea('Revisar pagos de noviembre y octubre');
    return x?.notas ? x : null;
  });
  assert.equal(t.notas, 'Pedir el extracto al banco');
});

test('teclado: Ctrl+Intro marca la tarea seleccionada y se puede deshacer', async () => {
  await p.click('.fila >> text=Pagar la luz');
  await p.keyboard.press('Control+Enter');
  await p.waitForSelector('.aviso >> text=Tarea hecha.');
  assert.equal((await tarea('Pagar la luz')).estado, 'hecha');
  await p.click('.aviso >> text=Deshacer');
  await esperar(async () => (await tarea('Pagar la luz')).estado === 'pendiente');
});

test('clic derecho: poner en curso desde el menú', async () => {
  await p.click('.fila >> text=Pagar la luz', { button: 'right' });
  await p.click('.menu-flotante >> text=Poner en curso');
  await esperar(async () => (await tarea('Pagar la luz')).estado === 'en_curso');
});

test('clic derecho: cambiar de proyecto con el submenú', async () => {
  await p.waitForTimeout(400);
  await p.click('.fila >> text=Pagar la luz', { button: 'right' });
  await p.hover('.menu-flotante >> text=Cambiar de proyecto…');
  await p.click('.menu-flotante >> nth=1 >> text=organizador');
  await esperar(async () => (await tarea('Pagar la luz')).proyecto === 'organizador');
});

test('Ctrl+N: tarea nueva en la propia lista, con fecha de hoy', async () => {
  await p.click('.columnas');
  await p.keyboard.press('Control+N');
  await p.fill('.fila-nueva input.campo >> nth=0', 'Llamar al seguro');
  await p.keyboard.press('Enter');
  const t = await esperar(() => tarea('Llamar al seguro'));
  assert.equal(t.fecha, hoy());
  await p.keyboard.press('Escape');
  await p.waitForSelector('.fila-nueva', { state: 'detached' });
});

test('arrastrar una tarea a un proyecto de la barra lateral la cambia de proyecto', async () => {
  await p.waitForSelector('.fila >> text=Llamar al seguro');
  await p.waitForTimeout(400);
  await p.dragAndDrop('.fila:has-text("Llamar al seguro")', '.lateral .nav.proyecto:has-text("casa")');
  await esperar(async () => (await tarea('Llamar al seguro')).proyecto === 'casa');
});

test('proyecto nuevo desde la barra lateral, con alias', async () => {
  await p.click('.lateral-cabecera button[aria-label="Nuevo proyecto"]');
  await p.fill('#p-nombre', 'recetas');
  await p.fill('.dialogo .form-dialogo input >> nth=1', 'rec, cocina');
  await p.click('.dialogo-pie >> text=Crear proyecto');
  await p.waitForSelector('.pestana.activa >> text=recetas');
  await p.waitForSelector('.ficha-cabecera h1 >> text=recetas');
  const pr = (await s.api('GET', '/api/proyectos')).proyectos.find((x) => x.nombre === 'recetas');
  assert.deepEqual(pr.alias, ['rec', 'cocina']);
});

test('calendario: arrastrar un evento al día de al lado', async () => {
  await p.click('.lateral >> text=Calendario');
  const item = p.locator('.cal-item', { hasText: 'Dentista' });
  await item.waitFor();
  await p.waitForTimeout(500);
  const dias = p.locator('.cal-dia');
  const i = await dias.evaluateAll((cs) => cs.findIndex((c) => c.classList.contains('hoy')));
  const destino = dias.nth(i % 7 === 6 ? i - 1 : i + 1);
  await Promise.all([p.waitForResponse((r) => r.request().method() === 'PATCH'), item.dragTo(destino)]);
  const e = (await s.api('GET', '/api/buscar?q=Dentista')).resultados[0];
  assert.notEqual(e.inicio.slice(0, 10), hoy());
  assert.match(e.inicio, /T17:30$/);
});

test('calendario: la vista Agenda lista los días con algo', async () => {
  await p.click('.herramientas [aria-label="Agenda"]');
  await p.waitForSelector('.dia-cab');
  await p.waitForSelector('.fila >> text=Demo del organizador');
});

test('notas: los apuntes de Mayús+F2 por revisar salen arriba', async () => {
  await p.click('.lateral .nav >> text=Notas');
  await p.waitForSelector('.grupo.agente >> text=Por revisar');
  await p.waitForSelector('.fila >> text=«mirar lo de las vacaciones»');
});

test('notas: nueva idea', async () => {
  await p.click('.lateral .nav >> text=Notas');
  await p.click('.herramientas [aria-label="Nueva idea"]');
  await p.fill('.dialogo textarea', 'Hacer un recetario con fotos');
  await p.click('.dialogo-pie >> text=Apuntar');
  await p.waitForSelector('.fila >> text=Hacer un recetario con fotos');
  const n = (await s.api('GET', '/api/notas?tipo=idea')).notas.find((x) => x.texto === 'Hacer un recetario con fotos');
  assert.ok(n);
});

test('buscar en todo con Ctrl+K', async () => {
  await p.keyboard.press('Control+K');
  await p.keyboard.type('seguro');
  await p.keyboard.press('Enter');
  await p.waitForSelector('.pestana.activa >> text=Buscar: seguro');
  await p.waitForSelector('.fila >> text=Llamar al seguro');
});

test('ajustes: reglas, tipo nuevo y tema oscuro', async () => {
  await p.goto(s.base + '/ajustes/agente');
  await p.fill('textarea.reglas', 'Reglas de prueba desde la web');
  await p.click('text=Guardar reglas');
  await p.waitForSelector('.aviso >> text=Reglas guardadas');
  assert.equal((await s.api('GET', '/api/reglas')).reglas, 'Reglas de prueba desde la web');
  await p.click('.ajustes-menu >> text=Tipos de apunte');
  await p.click('text=Nuevo tipo');
  await p.fill('.dialogo .form-dialogo input >> nth=0', 'compra');
  await p.fill('.dialogo textarea', 'Una nota por cosa que comprar');
  await p.click('.dialogo-pie >> text=Crear tipo');
  await p.waitForSelector('.aj-fila >> text=compra');
  await p.click('.ajustes-menu >> text=Aspecto');
  await p.click('[role=radio] >> text=Oscuro');
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
});

test('cambios en directo: lo que apunta otra sesión aparece sin recargar', async () => {
  await p.goto(s.base + '/hoy');
  await p.waitForSelector('.grupo');
  await s.api('POST', '/mcp', {
    jsonrpc: '2.0', id: 9, method: 'tools/call',
    params: { name: 'organizador_apuntar', arguments: { apuntes: [{ tipo: 'tarea', texto: 'Tarea desde otra sesión', proyecto: 'casa', fecha: hoy() }] } },
  }, s.disp.token);
  await p.waitForSelector('.fila >> text=Tarea desde otra sesión', { timeout: 5000 });
});

test('pestañas: se cierran con la X y se recuerdan', async () => {
  const antes = await p.locator('.pestana').count();
  await p.click('.pestana:has-text("Notas") .x');
  assert.equal(await p.locator('.pestana').count(), antes - 1);
  await p.reload();
  await p.waitForSelector('.pestana');
  assert.equal(await p.locator('.pestana').count(), antes - 1);
});

test('con sesión, la dirección principal lleva a Hoy', async () => {
  await p.goto(s.base + '/');
  await p.waitForURL('**/hoy');
  await p.waitForSelector('.lateral .nav >> text=Notas');
});

test('lienzos: tarjetas con sus tareas y lo que hizo el agente marcado', async () => {
  await p.click('.lateral a[href^="/lienzos/"] >> text=Proyectos');
  await p.waitForSelector('.el.tarjeta .cj-nombre >> text=pidefacil');
  await p.waitForSelector('.el.tarjeta .tj-resumen >> text=Revisar pagos de noviembre');
  await p.waitForSelector('.el.tarjeta .tj-proximo >> text=Demo del organizador');
  await p.waitForSelector('.el.novedad >> text=Probar el MCP de los lienzos');
  await p.click('.novedades-lienzo .nov [aria-label=Revisado]');
  await esperar(async () => !(await p.$('.el.novedad')));
});

test('lienzos: doble clic en un hueco crea un texto', async () => {
  const caja = await p.locator('.lz-area').boundingBox();
  await p.mouse.dblclick(caja.x + 80, caja.y + caja.height - 80);
  await p.waitForSelector('.lz .editor');
  await p.keyboard.type('Nota del lienzo');
  await p.keyboard.press('Control+Enter');
  const lz = (await s.api('GET', '/api/lienzos')).lienzos.find((l) => l.nombre === 'Proyectos');
  await esperar(async () => (await s.api('GET', `/api/lienzos/${lz.id}`)).elementos.some((e) => e.datos.texto === 'Nota del lienzo'));
});

test('lienzos: «Ver solo el lienzo» esconde los dos paneles y los vuelve a poner', async () => {
  const antes = (await p.locator('.lz-area').boundingBox()).width;
  await p.click('.herramientas [aria-label^="Ver solo el lienzo"]');
  await p.waitForSelector('.cuerpo.sin-panel.sin-lateral');
  assert.equal(await p.locator('.lateral').isVisible(), false);
  await esperar(async () => (await p.locator('.lz-area').boundingBox()).width > antes + 200);
  await p.keyboard.press('Control+Shift+F');
  await esperar(async () => !(await p.$('.cuerpo.sin-panel')) && !(await p.$('.cuerpo.sin-lateral')));
});

test('lienzos: lo que escribe otra sesión en un proyecto aparece en su tarjeta sin recargar', async () => {
  await s.api('POST', '/mcp', {
    jsonrpc: '2.0', id: 9, method: 'tools/call',
    params: { name: 'organizador_lienzo_anadir', arguments: { proyecto: 'pidefacil', caja: 'Marketing', elementos: [{ tipo: 'texto', texto: 'Desde otra sesión' }] } },
  }, s.disp.token);
  await p.waitForSelector('.el.novedad >> text=Desde otra sesión');
});

test('lienzos: poner la tarjeta de un proyecto desde la barra', async () => {
  await p.click('.herramientas button[title="Tarjeta de un proyecto"]');
  await p.click('.menu-flotante >> text=web antigua');
  await p.waitForSelector('.el.tarjeta .cj-nombre >> text=web antigua');
});

test('proyecto: «Ver su tarjeta en el lienzo» lleva a su tarjeta', async () => {
  await p.click('.lateral .nav.proyecto >> text=casa');
  await p.waitForSelector('.ficha-cabecera');
  await p.click('.herramientas button[title="Ver su tarjeta en el lienzo"]');
  await p.waitForURL(/\/lienzos\/.+\?ver=/);
  await p.waitForSelector('.el.tarjeta.sel .cj-nombre >> text=casa');
});

test('versiones: la barra de abajo enseña la versión y abre los cambios de cada una', async () => {
  const v = await p.textContent('.barra-estado .version');
  assert.match(v, /^Ergo \d+\.\d+\.\d+$/);
  await p.click('.barra-estado .version');
  await p.waitForSelector('.dialogo >> text=Novedades de Ergo');
  await p.waitForSelector('.lista-cambios >> text=Versión 1.3.0');
  await p.keyboard.press('Escape');
});

test('versiones: tras actualizarse, una ventana con lo nuevo que sale hasta cerrarla', async () => {
  await p.evaluate(() => localStorage.setItem('version-vista', '1.0.0'));
  await p.reload();
  await p.waitForSelector('.dialogo >> text=Ergo se ha actualizado a la versión');
  await p.waitForSelector('.aviso-version li');
  await p.reload();
  await p.waitForSelector('.dialogo >> text=Ergo se ha actualizado a la versión');
  await p.click('.dialogo-pie >> text=Vale');
  await esperar(async () => !(await p.$('.dialogo')));
  // sin franjas, la barra de estado sigue abajo del todo
  const abajo = await p.evaluate(() => innerHeight - document.querySelector('.barra-estado').getBoundingClientRect().bottom);
  assert.ok(Math.abs(abajo) < 2, `la barra de estado está a ${abajo} px del borde de abajo`);
  await p.reload();
  await p.waitForSelector('.lateral');
  await p.waitForTimeout(500);
  assert.equal(await p.$('.franja'), null);
  assert.equal(await p.$('.dialogo'), null);
});

test('versiones: si el servidor tiene una versión nueva de la web, ofrece recargar', async () => {
  await p.route('**/version.json*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: '9.9.9' }) }));
  await p.reload();
  await p.waitForSelector('.franja.urgente >> text=Hay una actualización de Ergo');
  await p.waitForSelector('.barra-estado .actualizar >> text=Actualizar');
  await p.unroute('**/version.json*');
  await p.reload();
  await p.waitForSelector('.lateral');
});

test('sin errores de JavaScript', () => {
  assert.deepEqual(errores, []);
});
