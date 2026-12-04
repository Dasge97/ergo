// Pruebas de los lienzos: tarjetas de proyecto, API y herramientas del MCP. Sobre todo, que un agente no pueda
// escribir en el proyecto, el lienzo o la caja equivocados. node --test pruebas/servidor/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app/server');
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'organizador-lienzos-'));
const PUERTO = 4500 + Math.floor(Math.random() * 150);
const BASE = `http://127.0.0.1:${PUERTO}`;
const env = { ...process.env, ORGANIZADOR_DATOS: DATOS, PORT: String(PUERTO), HOST: '127.0.0.1', ORGANIZADOR_WEB: DATOS };
const USUARIO = 'prueba';
const CLAVE = 'clave-de-prueba-1234';
let servidor;
let cookie = '';
let disp;

async function api(metodo, ruta, cuerpo, { token, crudo, tipo } = {}) {
  const h = { 'content-type': tipo ?? 'application/json' };
  if (token) h.authorization = `Bearer ${token}`;
  else {
    if (cookie) h.cookie = cookie;
    h['x-organizador'] = '1';
  }
  const r = await fetch(BASE + ruta, { method: metodo, headers: h, body: crudo ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)) });
  const datos = r.status === 202 ? null : await r.json().catch(() => null);
  return { estado: r.status, datos, r };
}
let idMcp = 0;
async function herramienta(token, name, args) {
  const r = await api('POST', '/mcp', { jsonrpc: '2.0', id: ++idMcp, method: 'tools/call', params: { name, arguments: args } }, { token });
  return { texto: r.datos.result.content[0].text, error: !!r.datos.result.isError };
}
const directo = (name, args) => herramienta(disp.token, name, args);
const chat = (name, args) => herramienta(disp.token_propuesta, name, args);

// datos: dos lienzos, tres proyectos y una caja «Marketing» en dos proyectos distintos
const L = {};
const P = {};
const T = {};
before(async () => {
  const c = spawnSync(process.execPath, ['cli.js', 'clave', USUARIO], { cwd: RAIZ, env, input: CLAVE });
  assert.equal(c.status, 0, String(c.stderr));
  servidor = spawn(process.execPath, ['index.js'], { cwd: RAIZ, env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => servidor.stdout.on('data', (d) => String(d).includes('escuchando') && ok()));
  const r = await api('POST', '/api/entrar', { usuario: USUARIO, clave: CLAVE });
  cookie = r.r.headers.get('set-cookie').split(';')[0];
  disp = (await api('POST', '/api/dispositivos', { nombre: 'PC de pruebas' })).datos.dispositivo;
  for (const [n, alias] of [['pidefacil', ['pf']], ['pideya', []], ['casa', []]]) {
    P[n] = (await api('POST', '/api/proyectos', { nombre: n, alias })).datos.proyecto;
  }
  L.proyectos = (await api('POST', '/api/lienzos', { nombre: 'Proyectos' })).datos.lienzo;
  L.carrera = (await api('POST', '/api/lienzos', { nombre: 'Mi carrera profesional' })).datos.lienzo;
});
after(async () => {
  const fin = new Promise((ok) => servidor.once('exit', ok));
  servidor.kill();
  await fin;
  fs.rmSync(DATOS, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

const elementos = async (lid) => (await api('GET', `/api/lienzos/${lid}`)).datos.elementos;
const crear = async (lid, d) => (await api('POST', `/api/lienzos/${lid}/elementos`, d)).datos.resultado;

test('lienzos: el nombre no se repite', async () => {
  const r = await api('POST', '/api/lienzos', { nombre: 'proyectos' });
  assert.equal(r.estado, 400);
});

test('tarjetas: una por proyecto, con el nombre del proyecto y nunca una dentro de otra', async () => {
  T.pidefacil = await crear(L.proyectos.id, { tipo: 'conjunto', proyecto: P.pidefacil.id });
  T.pideya = await crear(L.proyectos.id, { tipo: 'conjunto', proyecto: P.pideya.id });
  assert.equal(T.pidefacil.datos.nombre, 'pidefacil');
  assert.equal(T.pidefacil.proyecto, P.pidefacil.id);
  // la misma tarjeta en otro lienzo: no
  const otra = await api('POST', `/api/lienzos/${L.carrera.id}/elementos`, { tipo: 'conjunto', proyecto: P.pidefacil.id });
  assert.equal(otra.estado, 400);
  assert.match(otra.datos.error, /ya tiene su tarjeta en el lienzo «Proyectos»/);
  // una tarjeta dentro de otra: no
  const dentro = await api('POST', `/api/lienzos/${L.proyectos.id}/elementos`, { tipo: 'conjunto', proyecto: P.casa.id, padre: T.pidefacil.id });
  assert.equal(dentro.estado, 400);
  const mover = await api('PATCH', `/api/lienzos/${L.proyectos.id}/elementos/${T.pideya.id}`, { padre: T.pidefacil.id });
  assert.equal(mover.estado, 400);
  // el nombre de una tarjeta no se cambia en el lienzo
  const nombre = await api('PATCH', `/api/lienzos/${L.proyectos.id}/elementos/${T.pidefacil.id}`, { datos: { nombre: 'otro' } });
  assert.equal(nombre.estado, 400);
  // las dos cajas «Marketing», una en cada proyecto
  T.mkPidefacil = await crear(L.proyectos.id, { tipo: 'conjunto', padre: T.pidefacil.id, datos: { nombre: 'Marketing' } });
  T.mkPideya = await crear(L.proyectos.id, { tipo: 'conjunto', padre: T.pideya.id, datos: { nombre: 'Marketing' } });
  T.ideas = await crear(L.proyectos.id, { tipo: 'conjunto', datos: { nombre: 'Ideas sueltas' } });
  const t = (await api('GET', '/api/lienzos/tarjetas')).datos.tarjetas;
  assert.deepEqual(t.map((x) => x.proyecto).sort(), ['pidefacil', 'pideya']);
});

test('tarjetas: cambiar el nombre del proyecto cambia el de la tarjeta', async () => {
  await api('PATCH', `/api/proyectos/${P.pideya.id}`, { nombre: 'pide ya' });
  const e = (await elementos(L.proyectos.id)).find((x) => x.id === T.pideya.id);
  assert.equal(e.datos.nombre, 'pide ya');
  await api('PATCH', `/api/proyectos/${P.pideya.id}`, { nombre: 'pideya' });
});

test('agente: con `proyecto` escribe en su tarjeta y busca las cajas solo dentro de ella', async () => {
  const r = await directo('organizador_lienzo_anadir', { proyecto: 'pf', caja: 'Marketing', elementos: [{ tipo: 'texto', texto: 'Campaña de Navidad' }] });
  assert.equal(r.error, false, r.texto);
  assert.match(r.texto, /Proyectos › pidefacil › Marketing/);
  const nuevo = (await elementos(L.proyectos.id)).find((x) => x.datos.texto === 'Campaña de Navidad');
  assert.equal(nuevo.padre, T.mkPidefacil.id);
  // la ruta también vale con el nombre del proyecto delante
  const r2 = await directo('organizador_lienzo_anadir', { proyecto: 'pideya', caja: 'pideya / Marketing', elementos: [{ tipo: 'lista', items: ['a', 'b'] }] });
  assert.equal(r2.error, false, r2.texto);
  const lista = (await elementos(L.proyectos.id)).find((x) => x.tipo === 'lista');
  assert.equal(lista.padre, T.mkPideya.id);
  // sin caja, dentro de la tarjeta
  const r3 = await directo('organizador_lienzo_anadir', { proyecto: 'pidefacil', elementos: [{ tipo: 'titulo', texto: 'Objetivos' }] });
  assert.equal(r3.error, false, r3.texto);
  assert.equal((await elementos(L.proyectos.id)).find((x) => x.datos.texto === 'Objetivos').padre, T.pidefacil.id);
});

test('agente: sin decir dónde, o con nombres que no son exactos, no escribe', async () => {
  const sin = await directo('organizador_lienzo_anadir', { elementos: [{ tipo: 'texto', texto: 'x' }] });
  assert.equal(sin.error, true);
  assert.match(sin.texto, /di dónde/);
  // un trozo del nombre del lienzo no vale
  const trozo = await directo('organizador_lienzo_anadir', { lienzo: 'carrera', elementos: [{ tipo: 'texto', texto: 'x' }] });
  assert.equal(trozo.error, true);
  assert.match(trozo.texto, /no hay ningún lienzo «carrera»/);
  // un proyecto que no existe
  const proyecto = await directo('organizador_lienzo_anadir', { proyecto: 'pide', elementos: [{ tipo: 'texto', texto: 'x' }] });
  assert.equal(proyecto.error, true);
  // una caja que no está en el proyecto
  const caja = await directo('organizador_lienzo_anadir', { proyecto: 'pidefacil', caja: 'Ideas sueltas', elementos: [{ tipo: 'texto', texto: 'x' }] });
  assert.equal(caja.error, true);
  assert.match(caja.texto, /no existe la caja «Ideas sueltas»/);
  assert.equal((await elementos(L.proyectos.id)).filter((x) => x.datos.texto === 'x').length, 0);
});

test('agente: con `lienzo` no llega a lo de un proyecto, y proyecto y lienzo tienen que cuadrar', async () => {
  const r = await directo('organizador_lienzo_anadir', { lienzo: 'Proyectos', caja: 'Marketing', elementos: [{ tipo: 'texto', texto: 'y' }] });
  assert.equal(r.error, true);
  assert.match(r.texto, /es del proyecto «pide(facil|ya)»/);
  const ruta = await directo('organizador_lienzo_anadir', { lienzo: 'Proyectos', caja: 'pidefacil / Marketing', elementos: [{ tipo: 'texto', texto: 'y' }] });
  assert.equal(ruta.error, true);
  assert.match(ruta.texto, /usa proyecto «pidefacil»/);
  const cruzado = await directo('organizador_lienzo_anadir', { proyecto: 'pidefacil', lienzo: 'Mi carrera profesional', elementos: [{ tipo: 'texto', texto: 'y' }] });
  assert.equal(cruzado.error, true);
  assert.match(cruzado.texto, /está en el lienzo «Proyectos», no en «Mi carrera profesional»/);
  // fuera de los proyectos sí
  const suelta = await directo('organizador_lienzo_anadir', { lienzo: 'Proyectos', caja: 'Ideas sueltas', elementos: [{ tipo: 'texto', texto: 'Idea suelta' }] });
  assert.equal(suelta.error, false, suelta.texto);
  assert.equal((await elementos(L.proyectos.id)).filter((x) => x.datos.texto === 'y').length, 0);
});

test('agente: no edita, mueve ni borra lo de otro proyecto aunque tenga el id', async () => {
  const lista = (await elementos(L.proyectos.id)).find((x) => x.tipo === 'lista'); // es de pideya
  const editar = await directo('organizador_lienzo_editar', { proyecto: 'pidefacil', id: lista.id, items: ['z'] });
  assert.equal(editar.error, true);
  assert.match(editar.texto, /no es del proyecto «pidefacil»: está en el proyecto «pideya»/);
  const borrar = await directo('organizador_lienzo_borrar', { proyecto: 'pidefacil', ids: [lista.id] });
  assert.equal(borrar.error, true);
  const mover = await directo('organizador_lienzo_mover', { proyecto: 'pidefacil', ids: [lista.id], caja: 'Marketing' });
  assert.equal(mover.error, true);
  const flecha = await directo('organizador_lienzo_conectar', { proyecto: 'pidefacil', desde: ['Marketing'], hasta: lista.id });
  assert.equal(flecha.error, true);
  // con su proyecto, sí
  const bien = await directo('organizador_lienzo_editar', { proyecto: 'pideya', id: lista.id, items: ['a', 'b', 'c'] });
  assert.equal(bien.error, false, bien.texto);
  // con el lienzo se pueden unir dos tarjetas enteras
  const tarjetas = await directo('organizador_lienzo_conectar', { lienzo: 'Proyectos', desde: [T.pidefacil.id], hasta: T.pideya.id, texto: 'comparten pagos' });
  assert.equal(tarjetas.error, false, tarjetas.texto);
});

test('agente: leer con `lienzo` deja las tarjetas cerradas; con `proyecto`, solo su tarjeta', async () => {
  const l = await directo('organizador_lienzo_leer', { lienzo: 'Proyectos' });
  assert.match(l.texto, /Tarjeta del proyecto «pidefacil»/);
  assert.doesNotMatch(l.texto, /Campaña de Navidad/);
  assert.match(l.texto, /Idea suelta/);
  const p = await directo('organizador_lienzo_leer', { proyecto: 'pidefacil' });
  assert.match(p.texto, /Campaña de Navidad/);
  assert.doesNotMatch(p.texto, /Idea suelta/);
  assert.doesNotMatch(p.texto, /Lista:/);
  const todo = await directo('organizador_lienzos', {});
  assert.match(todo.texto, /Tarjetas de proyecto: pidefacil, pideya/);
  assert.match(todo.texto, /Proyectos sin tarjeta: casa/);
  const b = await directo('organizador_buscar', { texto: 'Navidad' });
  assert.match(b.texto, /lienzo «Proyectos» · proyecto pidefacil · en: Marketing/);
});

test('novedades: lo que escribe una sesión de fuera queda marcado y se puede deshacer', async () => {
  const { novedades } = (await api('GET', `/api/lienzos/${L.proyectos.id}/novedades`)).datos;
  assert.ok(novedades.length >= 4);
  const r = await directo('organizador_lienzo_anadir', { proyecto: 'pidefacil', caja: 'Marketing', elementos: [{ tipo: 'texto', texto: 'Para deshacer' }] });
  assert.equal(r.error, false);
  const ultima = (await api('GET', `/api/lienzos/${L.proyectos.id}/novedades`)).datos.novedades.at(-1);
  assert.match(ultima.resumen, /Para deshacer/);
  const nuevo = (await elementos(L.proyectos.id)).find((x) => x.datos.texto === 'Para deshacer');
  assert.ok(ultima.ids.includes(nuevo.id));
  const d = await api('POST', `/api/novedades-lienzo/${ultima.id}/deshacer`);
  assert.equal(d.estado, 200);
  assert.equal((await elementos(L.proyectos.id)).filter((x) => x.datos.texto === 'Para deshacer').length, 0);
  await api('POST', `/api/lienzos/${L.proyectos.id}/novedades/vistas`);
  assert.equal((await api('GET', `/api/lienzos/${L.proyectos.id}/novedades`)).datos.novedades.length, 0);
});

test('chat: lo del lienzo queda como propuesta con la ruta completa y se guarda al confirmar', async () => {
  const turno = (await api('POST', '/api/chat/turno', {}, { token: disp.token })).datos.turno;
  const antes = (await elementos(L.proyectos.id)).length;
  const r = await chat('organizador_lienzo_anadir', { proyecto: 'pidefacil', caja: 'Marketing', elementos: [{ tipo: 'texto', texto: 'Cartel nuevo' }] });
  assert.equal(r.error, false, r.texto);
  assert.match(r.texto, /pendiente de que el usuario lo confirme/);
  const id = r.texto.match(/\[(le_[0-9a-f]+)\]/)[1];
  // en el mismo mensaje puede unir lo que se va a crear
  const f = await chat('organizador_lienzo_conectar', { proyecto: 'pidefacil', desde: [id], hasta: 'Marketing', texto: 'para' });
  assert.equal(f.error, false, f.texto);
  // un error se ve ya al proponer
  const malo = await chat('organizador_lienzo_anadir', { lienzo: 'Proyectos', caja: 'Marketing', elementos: [{ tipo: 'texto', texto: 'no' }] });
  assert.equal(malo.error, true);
  assert.equal((await elementos(L.proyectos.id)).length, antes);
  const { propuestas } = (await api('GET', `/api/propuestas?lote=${encodeURIComponent(turno)}`)).datos;
  assert.equal(propuestas.length, 2);
  assert.equal(propuestas[0].datos.ruta, 'Proyectos › pidefacil › Marketing');
  assert.equal(propuestas[0].datos.proyecto, 'pidefacil');
  const c = await api('POST', '/api/propuestas/confirmar', { ids: propuestas.map((p) => p.id) });
  assert.equal(c.estado, 200, JSON.stringify(c.datos));
  const els = await elementos(L.proyectos.id);
  assert.equal(els.find((x) => x.id === id)?.datos.texto, 'Cartel nuevo');
  const cxs = (await api('GET', `/api/lienzos/${L.proyectos.id}`)).datos.conexiones;
  assert.ok(cxs.some((x) => x.desde === id && x.hasta === T.mkPidefacil.id));
  // lo confirmado en el chat no es una novedad
  assert.equal((await api('GET', `/api/lienzos/${L.proyectos.id}/novedades`)).datos.novedades.length, 0);
});

test('chat: un proyecto nuevo y su tarjeta en el mismo mensaje', async () => {
  const turno = (await api('POST', '/api/chat/turno', {}, { token: disp.token })).datos.turno;
  const p = await chat('organizador_crear_proyecto', { nombre: 'recetas' });
  assert.equal(p.error, false, p.texto);
  const t = await chat('organizador_lienzo_tarjeta', { proyecto: 'recetas', lienzo: 'Mi carrera profesional' });
  assert.equal(t.error, false, t.texto);
  const a = await chat('organizador_lienzo_anadir', { proyecto: 'recetas', elementos: [{ tipo: 'texto', texto: 'Primera receta' }] });
  assert.equal(a.error, false, a.texto);
  const { propuestas } = (await api('GET', `/api/propuestas?lote=${encodeURIComponent(turno)}`)).datos;
  const c = await api('POST', '/api/propuestas/confirmar', { ids: propuestas.map((x) => x.id) });
  assert.equal(c.estado, 200, JSON.stringify(c.datos));
  const els = await elementos(L.carrera.id);
  const tarjeta = els.find((x) => x.proyecto);
  assert.equal(tarjeta.datos.nombre, 'recetas');
  assert.equal(els.find((x) => x.datos.texto === 'Primera receta').padre, tarjeta.id);
});

test('tarjetas: el resumen tiene las tareas abiertas y al borrar el proyecto queda una caja normal', async () => {
  await api('POST', '/api/tareas', { texto: 'Revisar pagos', proyecto: 'casa' });
  const tc = await crear(L.carrera.id, { tipo: 'conjunto', proyecto: P.casa.id });
  const res = (await api('GET', `/api/lienzos/${L.carrera.id}/resumen`)).datos.proyectos;
  assert.equal(res[P.casa.id].pendientes, 1);
  assert.equal(res[P.casa.id].tareas[0].texto, 'Revisar pagos');
  await api('DELETE', `/api/proyectos/${P.casa.id}`);
  const e = (await elementos(L.carrera.id)).find((x) => x.id === tc.id);
  assert.equal(e.proyecto, null);
  assert.equal(e.datos.nombre, 'casa');
});

test('imágenes: se suben al lienzo y solo se ven con sesión', async () => {
  // PNG de 1x1
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const r = await api('POST', `/api/lienzos/${L.carrera.id}/imagenes`, undefined, { crudo: png, tipo: 'image/png' });
  assert.equal(r.estado, 200, JSON.stringify(r.datos));
  const archivo = r.datos.resultado.datos.archivo;
  assert.equal((await fetch(`${BASE}/imagenes/${archivo}`)).status, 401);
  assert.equal((await fetch(`${BASE}/imagenes/${archivo}`, { headers: { cookie } })).status, 200);
});

test('plantillas: dibujan un proyecto entero, se actualizan sin duplicar y no tocan lo puesto a mano', async () => {
  const sin = await directo('organizador_lienzo_representar', { proyecto: 'pideya', contenido: { resumen: 'x' } });
  assert.equal(sin.error, true);
  assert.match(sin.texto, /aún no tiene plantilla/);
  const mala = await directo('organizador_lienzo_representar', { proyecto: 'pideya', plantilla: 'software', contenido: { resumen: 'x', marketing: ['y'] } });
  assert.equal(mala.error, true);
  assert.match(mala.texto, /no tiene «marketing»/);
  const larga = await directo('organizador_lienzo_representar', { proyecto: 'pideya', plantilla: 'software', contenido: { objetivos: Array.from({ length: 9 }, (_, i) => `o${i}`) } });
  assert.match(larga.texto, /como mucho 6 elementos/);
  const contenido = {
    resumen: 'App para pedir comida sin esperar.',
    objetivos: ['100 bares', 'Pago en la mesa'],
    partes: [
      { clave: 'web', nombre: 'Web', que_hace: 'Carta y carrito', estado: 'en marcha' },
      { clave: 'api', nombre: 'API', que_hace: 'Pedidos y pagos', estado: 'hecho' },
    ],
    relaciones: [{ desde: 'web', hasta: 'api', texto: 'usa' }],
    decisiones: ['Stripe para pagar'],
    enlaces: [{ texto: 'Repositorio', url: 'https://example.com/repo' }],
  };
  const r = await directo('organizador_lienzo_representar', { proyecto: 'pideya', plantilla: 'software', contenido });
  assert.equal(r.error, false, r.texto);
  const de = async () => {
    const d = (await api('GET', `/api/lienzos/${L.proyectos.id}`)).datos;
    return { els: d.elementos, cxs: d.conexiones, piezas: d.elementos.filter((e) => e.datos.clave) };
  };
  let { els, cxs, piezas } = await de();
  const nombres = piezas.filter((e) => e.tipo === 'conjunto').map((e) => e.datos.nombre);
  assert.deepEqual(nombres.sort(), ['Decisiones', 'Enlaces', 'Objetivos', 'Partes', 'Resumen']);
  const web = piezas.find((e) => e.datos.clave === 'plantilla:partes:web');
  assert.equal(web.estilo.borde, 'azul');
  assert.ok(cxs.some((c) => c.desde === web.id && c.texto === 'usa'));
  const enlace = piezas.find((e) => e.datos.clave === 'plantilla:enlaces:0');
  assert.equal(enlace.datos.enlace, 'https://example.com/repo');
  // la lista que se puso a mano en Marketing sigue ahí
  const total = piezas.length;
  assert.ok(els.some((e) => e.tipo === 'lista' && !e.datos.clave && e.padre === T.mkPideya.id));
  // otra vez, con menos: se actualiza en su sitio y lo que sobra se borra
  const r2 = await directo('organizador_lienzo_representar', { proyecto: 'pideya', contenido: { resumen: 'App para pedir comida.', partes: contenido.partes.slice(0, 1) } });
  assert.equal(r2.error, false, r2.texto);
  ({ els, cxs, piezas } = await de());
  assert.ok(piezas.length < total);
  assert.equal(piezas.filter((e) => e.datos.clave === 'plantilla:resumen').length, 1);
  assert.equal(piezas.find((e) => e.datos.clave === 'plantilla:resumen:texto').datos.texto, 'App para pedir comida.');
  assert.equal(piezas.find((e) => e.datos.clave === 'plantilla:partes:web').id, web.id);
  assert.ok(!piezas.some((e) => e.datos.clave === 'plantilla:decisiones'));
  assert.ok(!cxs.some((c) => c.desde === web.id));
  // cambiar de plantilla hay que pedirlo
  const cambio = await directo('organizador_lienzo_representar', { proyecto: 'pideya', plantilla: 'negocio', contenido: { resumen: 'x' } });
  assert.match(cambio.texto, /usa la plantilla «software»/);
  const lista = await directo('organizador_lienzo_plantillas', {});
  assert.match(lista.texto, /negocio: Negocio/);
});
