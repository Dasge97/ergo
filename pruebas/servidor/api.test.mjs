// Pruebas de la API y del MCP contra un servidor real con una base de datos temporal.
// node --test pruebas/servidor/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/server');
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'organizador-prueba-'));
const PUERTO = 4700 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PUERTO}`;
const env = { ...process.env, ORGANIZADOR_DATOS: DATOS, PORT: String(PUERTO), HOST: '127.0.0.1', ORGANIZADOR_WEB: DATOS };
let servidor;
let cookie = '';
let disp;

async function api(metodo, ruta, cuerpo, { token, sinCabecera } = {}) {
  const h = { 'content-type': 'application/json' };
  if (token) h.authorization = `Bearer ${token}`;
  else {
    if (cookie) h.cookie = cookie;
    if (!sinCabecera) h['x-organizador'] = '1';
  }
  const r = await fetch(BASE + ruta, { method: metodo, headers: h, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  const datos = r.status === 202 ? null : await r.json();
  return { estado: r.status, datos, r };
}
let idMcp = 0;
async function mcp(token, metodo, params) {
  const r = await api('POST', '/mcp', { jsonrpc: '2.0', id: ++idMcp, method: metodo, params }, { token });
  return r.datos;
}
const herramienta = async (token, name, args) => {
  const r = await mcp(token, 'tools/call', { name, arguments: args });
  return { texto: r.result.content[0].text, error: !!r.result.isError };
};

before(async () => {
  const c = spawnSync(process.execPath, ['cli.js', 'clave', 'ana'], { cwd: RAIZ, env, input: 'clave-de-prueba-1234' });
  assert.equal(c.status, 0, String(c.stderr));
  servidor = spawn(process.execPath, ['index.js'], { cwd: RAIZ, env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => servidor.stdout.on('data', (d) => String(d).includes('escuchando') && ok()));
});
after(async () => {
  const fin = new Promise((ok) => servidor.once('exit', ok));
  servidor.kill();
  await fin;
  fs.rmSync(DATOS, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

test('acceso: sin sesión no se entra, con contraseña mala tampoco', async () => {
  assert.equal((await api('GET', '/api/hoy')).estado, 401);
  assert.equal((await api('POST', '/api/entrar', { usuario: 'ana', clave: 'mala' })).estado, 401);
  assert.equal((await api('POST', '/api/entrar', { usuario: 'otro', clave: 'clave-de-prueba-1234' })).estado, 401);
  const r = await api('POST', '/api/entrar', { usuario: 'Ana', clave: 'clave-de-prueba-1234' });
  assert.equal(r.estado, 200);
  cookie = r.r.headers.get('set-cookie').split(';')[0];
  assert.equal((await api('GET', '/api/hoy')).estado, 200);
});

test('acceso: inventar IPs en X-Forwarded-For no salta el límite de intentos', async () => {
  let ultimo;
  for (let i = 0; i < 9; i++) {
    ultimo = await fetch(BASE + '/api/entrar', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${i}, 203.0.113.7` },
      body: JSON.stringify({ usuario: 'ana', clave: 'mala' }),
    });
  }
  assert.equal(ultimo.status, 429);
});

test('acceso: los cambios con sesión necesitan la cabecera propia', async () => {
  const r = await api('POST', '/api/proyectos', { nombre: 'x' }, { sinCabecera: true });
  assert.equal(r.estado, 403);
});

test('proyectos con alias', async () => {
  const r = await api('POST', '/api/proyectos', { nombre: 'pidefacil', alias: ['pf', 'pide facil'] });
  assert.equal(r.estado, 200);
  assert.deepEqual(r.datos.proyecto.alias, ['pf', 'pide facil']);
  assert.equal((await api('POST', '/api/proyectos', { nombre: 'PideFacil' })).estado, 400);
  assert.equal((await api('POST', '/api/proyectos', { nombre: 'otro', alias: ['pf'] })).estado, 400);
  await api('POST', '/api/proyectos', { nombre: 'organizador', alias: 'org' });
  const lista = (await api('GET', '/api/proyectos')).datos.proyectos;
  assert.equal(lista.length, 2);
});

test('tareas, eventos y notas a mano', async () => {
  const t = (await api('POST', '/api/tareas', { texto: 'Revisar pagos', proyecto: 'pf', fecha: '2026-12-04' })).datos.tarea;
  assert.equal(t.proyecto, 'pidefacil');
  assert.match(t.id, /^t_/);
  const c = (await api('PATCH', `/api/elementos/${t.id}`, { estado: 'hecha', notas: 'Mirar también octubre' })).datos.elemento;
  assert.equal(c.estado, 'hecha');
  assert.equal(c.notas, 'Mirar también octubre');
  assert.ok(c.hecha_en);
  const e = (await api('POST', '/api/eventos', { titulo: 'Reunión con Marta', fecha: '2026-12-03', hora: '10:00' })).datos.evento;
  assert.equal(e.inicio, '2026-12-03T10:00');
  assert.equal(e.aviso_min, 15);
  const movido = (await api('PATCH', `/api/elementos/${e.id}`, { fecha: '2026-12-05' })).datos.elemento;
  assert.equal(movido.inicio, '2026-12-05T10:00');
  const n = (await api('POST', '/api/notas', { texto: 'Modo oscuro', tipo: 'idea' })).datos.nota;
  assert.equal(n.tipo, 'idea');
  assert.equal((await api('POST', '/api/tareas', { texto: 'x', fecha: '4-12-2026' })).estado, 400);
  assert.equal((await api('POST', '/api/tareas', { texto: 'x', proyecto: 'noexiste' })).estado, 404);
});

test('búsqueda en todo', async () => {
  const r = (await api('GET', '/api/buscar?q=marta')).datos.resultados;
  assert.equal(r.length, 1);
  assert.equal(r[0].clase, 'evento');
  assert.equal((await api('GET', '/api/buscar?q=' + encodeURIComponent('100%'))).datos.resultados.length, 0);
});

test('dispositivos: tokens, solo desde la web, anular', async () => {
  const r = await api('POST', '/api/dispositivos', { nombre: 'PC prueba' });
  disp = r.datos.dispositivo;
  assert.ok(disp.token && disp.token_propuesta);
  // un dispositivo no puede crear dispositivos
  assert.equal((await api('POST', '/api/dispositivos', { nombre: 'x' }, { token: disp.token })).estado, 403);
  // el token de propuesta no vale para la API
  assert.equal((await api('GET', '/api/hoy', undefined, { token: disp.token_propuesta })).estado, 401);
  assert.equal((await api('GET', '/api/hoy', undefined, { token: disp.token })).estado, 200);
  const otro = (await api('POST', '/api/dispositivos', { nombre: 'PC viejo' })).datos.dispositivo;
  assert.equal((await api('POST', `/api/dispositivos/${otro.id}/anular`)).estado, 200);
  assert.equal((await api('GET', '/api/hoy', undefined, { token: otro.token })).estado, 401);
  assert.deepEqual(await mcp(otro.token, 'tools/list', {}), { error: 'token no válido' });
});

test('MCP: sin token no hay acceso', async () => {
  const r = await fetch(BASE + '/mcp', { method: 'POST', body: '{}' });
  assert.equal(r.status, 401);
});

test('MCP directo: herramientas, apuntar al momento y novedades', async () => {
  const ini = await mcp(disp.token, 'initialize', { protocolVersion: '2025-06-18' });
  assert.equal(ini.result.serverInfo.name, 'organizador');
  const lista = (await mcp(disp.token, 'tools/list', {})).result.tools.map((t) => t.name);
  assert.deepEqual(lista.sort(), [
    'organizador_apuntar', 'organizador_borrar', 'organizador_buscar', 'organizador_cambiar',
    'organizador_crear_proyecto', 'organizador_lienzo_anadir', 'organizador_lienzo_borrar', 'organizador_lienzo_conectar',
    'organizador_lienzo_crear', 'organizador_lienzo_editar', 'organizador_lienzo_leer', 'organizador_lienzo_mover', 'organizador_lienzo_plantillas', 'organizador_lienzo_representar',
    'organizador_lienzo_tarjeta', 'organizador_lienzos', 'organizador_proyectos', 'organizador_ver',
  ]);
  const p = await herramienta(disp.token, 'organizador_proyectos', {});
  assert.match(p.texto, /pidefacil \(alias: pf, pide facil\)/);
  const a = await herramienta(disp.token, 'organizador_apuntar', {
    apuntes: [
      { tipo: 'tarea', texto: 'Llamar a Juan', proyecto: 'pidefacil', fecha: '2026-12-04' },
      { tipo: 'idea', texto: 'Exportar a PDF', proyecto: 'org' },
    ],
  });
  assert.equal(a.error, false, a.texto);
  assert.match(a.texto, /Guardado/);
  const hoy = (await api('GET', '/api/hoy')).datos;
  assert.equal(hoy.novedades.length, 2);
  await api('POST', '/api/novedades/vistas', {});
  assert.equal((await api('GET', '/api/hoy')).datos.novedades.length, 0);
  // todo o nada: un apunte malo no deja los demás a medias
  const malo = await herramienta(disp.token, 'organizador_apuntar', {
    apuntes: [{ tipo: 'tarea', texto: 'Uno' }, { tipo: 'tarea', texto: 'Dos', proyecto: 'inventado' }],
  });
  assert.equal(malo.error, true);
  assert.equal((await api('GET', '/api/buscar?q=Uno')).datos.resultados.length, 0);
});

test('MCP: ver, buscar, cambiar y borrar', async () => {
  const v = await herramienta(disp.token, 'organizador_ver', { que: 'tareas', proyecto: 'pidefacil' });
  assert.match(v.texto, /Llamar a Juan/);
  const id = v.texto.match(/(t_[0-9a-f]+) \[pendiente\]/)[1];
  const c = await herramienta(disp.token, 'organizador_cambiar', { id, estado: 'en_curso' });
  assert.match(c.texto, /en_curso/);
  const b = await herramienta(disp.token, 'organizador_buscar', { texto: 'juan' });
  assert.match(b.texto, new RegExp(id));
  const crear = await herramienta(disp.token, 'organizador_crear_proyecto', { nombre: 'recetas', alias: ['rec'] });
  assert.match(crear.texto, /creado/);
  const t = (await api('POST', '/api/tareas', { texto: 'Borrable' })).datos.tarea;
  await herramienta(disp.token, 'organizador_borrar', { id: t.id });
  assert.equal((await api('GET', `/api/elementos/${t.id}`)).estado, 404);
});

test('MCP propuesta: nada se guarda hasta confirmar', async () => {
  const turno = (await api('POST', '/api/chat/turno', undefined, { token: disp.token })).datos.turno;
  const lista = (await mcp(disp.token_propuesta, 'tools/list', {})).result.tools.map((t) => t.name);
  assert.ok(lista.includes('organizador_crear_tipo'));
  const r = await herramienta(disp.token_propuesta, 'organizador_apuntar', {
    apuntes: [
      { tipo: 'tarea', texto: 'Revisar facturas', proyecto: 'pf' },
      { tipo: 'evento', texto: 'Dentista', fecha: '2026-12-10', hora: '17:30' },
      { tipo: 'tarea', texto: 'Sin proyecto válido', proyecto: 'nada' },
    ],
  });
  assert.match(r.texto, /pendiente de que el usuario lo confirme/);
  assert.match(r.texto, /No se ha podido proponer/);
  assert.equal((await api('GET', '/api/buscar?q=facturas')).datos.resultados.length, 0);
  const props = (await api('GET', `/api/propuestas?lote=${encodeURIComponent(turno)}`)).datos.propuestas;
  assert.equal(props.length, 2);
  // se corrige el texto de la primera al confirmar y se descarta la segunda
  const ok = await api('POST', `/api/propuestas/${props[0].id}/confirmar`, { correccion: { texto: 'Revisar facturas de noviembre' } });
  assert.equal(ok.estado, 200);
  assert.equal(ok.datos.resultado.texto, 'Revisar facturas de noviembre');
  assert.equal(ok.datos.resultado.origen, 'chat');
  await api('POST', `/api/propuestas/${props[1].id}/descartar`);
  assert.equal((await api('GET', '/api/buscar?q=dentista')).datos.resultados.length, 0);
  assert.equal((await api('POST', `/api/propuestas/${props[1].id}/confirmar`)).estado, 400);
});

test('MCP propuesta: proyecto y tipo nuevos en el mismo mensaje', async () => {
  await api('POST', '/api/chat/turno', undefined, { token: disp.token });
  const tipo = await herramienta(disp.token_propuesta, 'organizador_crear_tipo', {
    nombre: 'compra', base: 'nota', ejemplo: 'compra: leche', descripcion: 'Cosas que comprar',
  });
  assert.equal(tipo.error, false, tipo.texto);
  const pr = await herramienta(disp.token_propuesta, 'organizador_crear_proyecto', { nombre: 'casa' });
  assert.equal(pr.error, false, pr.texto);
  const a = await herramienta(disp.token_propuesta, 'organizador_apuntar', { apuntes: [{ tipo: 'compra', texto: 'Leche', proyecto: 'casa' }] });
  assert.equal(a.error, false, a.texto);
  assert.doesNotMatch(a.texto, /No se ha podido/);
  const props = (await api('GET', '/api/propuestas?origen=chat')).datos.propuestas;
  assert.equal(props.length, 3);
  // se confirman en desorden: el servidor crea antes el tipo y el proyecto
  const r = await api('POST', '/api/propuestas/confirmar', { ids: props.map((p) => p.id).reverse() });
  assert.equal(r.estado, 200, JSON.stringify(r.datos));
  const notas = (await api('GET', '/api/notas?tipo=compra')).datos.notas;
  assert.equal(notas[0].proyecto, 'casa');
});

test('MCP directo: no puede crear tipos', async () => {
  const r = await herramienta(disp.token, 'organizador_crear_tipo', { nombre: 'x', base: 'nota', descripcion: 'x' });
  assert.equal(r.error, true);
});

test('bandeja: guardar, coger, clasificar y confirmar', async () => {
  const b = (await api('POST', '/api/bandeja', { texto: 'pf: subir precios' }, { token: disp.token })).datos.apunte;
  assert.equal(b.estado, 'nueva');
  assert.equal((await api('POST', `/api/bandeja/${b.id}/coger`, undefined, { token: disp.token })).datos.cogida, true);
  // otro PC no puede cogerlo mientras tanto
  const otro = (await api('POST', '/api/dispositivos', { nombre: 'PC2' })).datos.dispositivo;
  assert.equal((await api('POST', `/api/bandeja/${b.id}/coger`, undefined, { token: otro.token })).datos.cogida, false);
  const c = await api('POST', `/api/bandeja/${b.id}/clasificar`, {
    acciones: [{ accion: 'apuntar', datos: { tipo: 'tarea', texto: 'Subir precios', proyecto: 'pidefacil' } }],
  }, { token: disp.token });
  assert.equal(c.estado, 200, JSON.stringify(c.datos));
  const hoy = (await api('GET', '/api/hoy')).datos;
  assert.equal(hoy.bandeja.length, 1);
  assert.equal(hoy.bandeja[0].propuestas.length, 1);
  await api('POST', `/api/propuestas/${hoy.bandeja[0].propuestas[0].id}/confirmar`, {});
  assert.equal((await api('GET', '/api/hoy')).datos.bandeja.length, 0);
});

test('tipos, reglas, carpetas y contexto del agente', async () => {
  const tipos = (await api('GET', '/api/tipos')).datos.tipos;
  assert.ok(tipos.find((t) => t.nombre === 'tarea' && t.fijo));
  const fijo = tipos.find((t) => t.nombre === 'nota');
  assert.equal((await api('DELETE', `/api/tipos/${fijo.id}`)).estado, 400);
  await api('PUT', '/api/reglas', { reglas: 'Reglas de prueba' });
  const pf = (await api('GET', '/api/proyectos')).datos.proyectos.find((p) => p.nombre === 'pidefacil');
  await api('PUT', `/api/carpetas/${pf.id}`, { ruta: 'C:\\AreaDeTrabajo\\pidefacil' }, { token: disp.token });
  const ctx = (await api('GET', '/api/agente/contexto', undefined, { token: disp.token })).datos;
  assert.equal(ctx.reglas, 'Reglas de prueba');
  assert.deepEqual(ctx.carpetas, [{ proyecto: 'pidefacil', ruta: 'C:\\AreaDeTrabajo\\pidefacil' }]);
  assert.ok(ctx.tipos.find((t) => t.nombre === 'compra'));
});

test('avisos: evento, tareas del día y resumen', async () => {
  const { abrirBase } = await import(`file:///${RAIZ.replace(/\\/g, '/')}/db.js`);
  const { Modelo } = await import(`file:///${RAIZ.replace(/\\/g, '/')}/modelo.js`);
  const { avisosPendientes, marcarEnviado } = await import(`file:///${RAIZ.replace(/\\/g, '/')}/avisos.js`);
  const m = new Modelo(abrirBase(':memory:'));
  m.crearEvento({ titulo: 'Reunión', fecha: '2026-12-03', hora: '10:00', aviso_min: 30 });
  m.crearTarea({ texto: 'Pagar luz', fecha: '2026-12-03' });
  // 09:20 en Madrid (UTC+1): nada del evento todavía, sí las tareas del día
  let a = avisosPendientes(m, new Date('2026-12-03T08:20:00Z'));
  assert.deepEqual(a.map((x) => x.clave.split(':')[0]), ['manana']);
  // 09:35: el evento (aviso 30 min antes)
  a = avisosPendientes(m, new Date('2026-12-03T08:35:00Z'));
  const ev = a.find((x) => x.clave.startsWith('evento'));
  assert.match(ev.texto, /En 25 min, a las 10:00/);
  marcarEnviado(m, ev.clave);
  assert.equal(avisosPendientes(m, new Date('2026-12-03T08:36:00Z')).filter((x) => x.clave.startsWith('evento')).length, 0);
  // 07:00: aún no es la hora de la mañana
  assert.equal(avisosPendientes(m, new Date('2026-12-03T06:00:00Z')).length, 0);
  // con el resumen activo, el resumen sustituye al aviso de la mañana
  m.cambiarAjustesAvisos({ resumen_activo: true, resumen_hora: '07:30' });
  a = avisosPendientes(m, new Date('2026-12-03T06:45:00Z'));
  assert.deepEqual(a.map((x) => x.clave.split(':')[0]), ['resumen']);
  assert.match(a[0].texto, /Pagar luz/);
});

test('descargas: sin instalador publicado, nada que ofrecer', async () => {
  const r = await fetch(BASE + '/api/descargas');
  assert.deepEqual(await r.json(), { ultima: null });
  assert.equal((await fetch(BASE + '/descargas/..%2Fclave.json')).status, 404);
  // límite de descargas del instalador: 3 por hora y por IP
  fs.writeFileSync(path.join(DATOS, 'descargas', 'Organizador-Setup-9.9.9.exe'), 'instalador de prueba');
  const bajar = (ip) => fetch(BASE + '/descargas/Organizador-Setup-9.9.9.exe', { headers: { 'x-forwarded-for': ip } });
  for (let i = 0; i < 3; i++) {
    const r = await bajar('198.51.100.1');
    assert.equal(r.status, 200);
    await r.text();
  }
  const cuarta = await bajar('198.51.100.1');
  assert.equal(cuarta.status, 429);
  assert.ok(Number(cuarta.headers.get('retry-after')) > 0);
  assert.match(await cuarta.text(), /Demasiadas descargas/);
  // inventar otra IP delante no sirve: cuenta la que añade el proxy
  assert.equal((await bajar('10.9.9.9, 198.51.100.1')).status, 429);
  // otra IP sí puede
  assert.equal((await bajar('198.51.100.2')).status, 200);
  fs.rmSync(path.join(DATOS, 'descargas', 'Organizador-Setup-9.9.9.exe'));
  // sin instalador, el botón de descarga lleva a la portada
  const u = await fetch(BASE + '/descargas/ultima', { redirect: 'manual' });
  assert.equal(u.status, 302);
  assert.equal(u.headers.get('location'), '/');
});
