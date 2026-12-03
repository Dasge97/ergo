// Servidor del organizador: web, API, MCP, descargas del instalador y avisos en directo por WebSocket.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { abrirBase } from './db.js';
import { Modelo, ErrorOrg, hoy, sumarDias, nuevoId } from './modelo.js';
import { Lienzos } from './lienzos.js';
import { tamanoImagen, TIPOS_IMAGEN } from './imagenes.js';
import { crearAuth } from './auth.js';
import { crearMcp } from './mcp.js';
import { Copias } from './copias.js';
import { crearLimitesDescarga } from './limites.js';

const DATOS = path.resolve(process.env.ORGANIZADOR_DATOS || './datos');
const WEB = path.resolve(process.env.ORGANIZADOR_WEB || '../web/dist');
const PUERTO = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const DESCARGAS = path.join(DATOS, 'descargas');
const IMAGENES = path.join(DATOS, 'imagenes');
fs.mkdirSync(DESCARGAS, { recursive: true });
fs.mkdirSync(IMAGENES, { recursive: true });

const modelo = new Modelo(abrirBase(path.join(DATOS, 'organizador.db')));
const lienzos = new Lienzos(modelo.db, modelo);
const auth = crearAuth(DATOS, modelo.db);
const copias = new Copias(modelo.db, DATOS);
const limitesDescarga = crearLimitesDescarga();
copias.diaria();
setInterval(() => copias.diaria(), 60 * 60_000).unref();

// ---------- avisos en directo a las ventanas abiertas ----------
const clientes = new Set();
function avisar(ev) {
  const msg = JSON.stringify(ev);
  for (const ws of clientes) if (ws.readyState === 1) ws.send(msg);
}
// los cambios de un lienzo van a las ventanas que lo tienen abierto, que aplican los eventos
lienzos.avisar = (lid, eventos) => avisar({ t: 'lienzo', lienzo: lid, eventos });
const atenderMcp = crearMcp(modelo, avisar);

// ---------- utilidades HTTP ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.yml': 'text/yaml; charset=utf-8',
  '.exe': 'application/octet-stream',
  '.blockmap': 'application/octet-stream',
};

function enviar(res, estado, cuerpo, cabeceras = {}) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabeceras });
  res.end(JSON.stringify(cuerpo));
}

function leerCuerpo(req, limite = 1024 * 1024) {
  return new Promise((ok, mal) => {
    const trozos = [];
    let total = 0;
    req.on('data', (t) => {
      total += t.length;
      if (total > limite) {
        mal(new ErrorOrg(413, 'demasiado grande'));
        req.destroy();
      } else trozos.push(t);
    });
    req.on('end', () => ok(Buffer.concat(trozos)));
    req.on('error', mal);
  });
}
async function leerJson(req) {
  const b = await leerCuerpo(req);
  if (!b.length) return {};
  try {
    return JSON.parse(b.toString('utf8'));
  } catch {
    throw new ErrorOrg(400, 'JSON no válido');
  }
}

// IP del visitante para el límite de intentos. Se usa la última entrada de X-Forwarded-For, la que añade
// Traefik: las anteriores las puede escribir quien hace la petición y servirían para saltarse el límite.
const ipDe = (req) => String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean).pop() || req.socket.remoteAddress;

function servirFichero(res, ruta, cache) {
  fs.stat(ruta, (err, st) => {
    if (err || !st.isFile()) return enviar(res, 404, { error: 'no encontrado' });
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(ruta).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(ruta).pipe(res);
  });
}

// Página corta para quien pasa del límite de descargas
function demasiadasDescargas(res, segundos) {
  const minutos = Math.max(1, Math.ceil(segundos / 60));
  const cuando = minutos >= 60 ? `${Math.ceil(minutos / 60)} h` : `${minutos} min`;
  res.writeHead(429, { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': String(segundos), 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demasiadas descargas · Organizador</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:'Segoe UI',system-ui,sans-serif;background:#fbfbfc;color:#1b1b1b">
<main style="max-width:420px;padding:24px;text-align:center"><h1 style="font-size:20px;font-weight:600;margin:0 0 8px">Demasiadas descargas desde tu conexión</h1>
<p style="color:#4f565e;margin:0 0 16px">Vuelve a intentarlo dentro de ${cuando}.</p><a href="/" style="color:#1b1b1b">Volver al inicio</a></main></body></html>`);
}

function servirWeb(res, pathname) {
  const limpio = path.normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
  let ruta = path.join(WEB, limpio);
  if (!ruta.startsWith(WEB)) return enviar(res, 404, { error: 'no encontrado' });
  if (!fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) ruta = path.join(WEB, 'index.html');
  const cache = ruta.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
  servirFichero(res, ruta, cache);
}

// Última versión del instalador, leída de latest.yml (lo genera electron-builder)
function ultimaVersion() {
  try {
    const yml = fs.readFileSync(path.join(DESCARGAS, 'latest.yml'), 'utf8');
    const version = yml.match(/^version:\s*(.+)$/m)?.[1]?.trim();
    const archivo = yml.match(/^path:\s*(.+)$/m)?.[1]?.trim();
    const fecha = yml.match(/^releaseDate:\s*'?([^'\n]+)'?$/m)?.[1]?.trim();
    if (!version || !archivo) return null;
    const st = fs.statSync(path.join(DESCARGAS, archivo));
    return { version, archivo, url: `/descargas/${encodeURIComponent(archivo)}`, tamano: st.size, fecha };
  } catch {
    return null;
  }
}

// ---------- rutas de la API ----------
// solo: 'persona' (sesión de la web) o 'dispositivo' (token directo de un PC). Por defecto, cualquiera de los dos.
const rutas = [];
const ruta = (metodo, patron, fn, solo = null) => {
  const claves = [];
  const re = new RegExp('^' + patron.replace(/:(\w+)/g, (_, k) => (claves.push(k), '([^/]+)')) + '$');
  rutas.push({ metodo, re, claves, fn, solo });
};
// Ejecuta un cambio en una transacción y avisa a las ventanas abiertas
function cambio(fn, ev = { t: 'cambio' }) {
  const r = modelo.tx(fn);
  avisar(ev);
  return r;
}
const q = (url, k) => {
  const v = url.searchParams.get(k);
  return v === null || v === '' ? undefined : v;
};

ruta('GET', '/api/hoy', () => modelo.pantallaHoy());
ruta('GET', '/api/buscar', (_, __, url) => ({ resultados: modelo.buscar(url.searchParams.get('q')) }));

// proyectos
ruta('GET', '/api/proyectos', () => ({ proyectos: modelo.proyectos() }));
ruta('POST', '/api/proyectos', async (_, req) => {
  const d = await leerJson(req);
  return { proyecto: cambio(() => modelo.crearProyecto(d), { t: 'cambio', contexto: true }) };
});
ruta('GET', '/api/proyectos/:id', ({ id }) => {
  const p = modelo.proyecto(id);
  return {
    proyecto: p,
    tareas: modelo.tareas({ proyecto: id }),
    notas: modelo.notas({ proyecto: id }),
    eventos: modelo.eventos({ proyecto: id, desde: hoy(), hasta: sumarDias(hoy(), 60) }),
  };
});
ruta('PATCH', '/api/proyectos/:id', async ({ id }, req) => {
  const d = await leerJson(req);
  return { proyecto: cambio(() => modelo.cambiarProyecto(id, d), { t: 'cambio', contexto: true }) };
});
ruta('DELETE', '/api/proyectos/:id', ({ id }) => {
  cambio(() => modelo.borrarProyecto(id), { t: 'cambio', contexto: true });
  return { ok: true };
});

// tareas, eventos y notas
ruta('GET', '/api/tareas', (_, __, url) => ({
  tareas: modelo.tareas({
    proyecto: url.searchParams.has('proyecto') ? url.searchParams.get('proyecto') || null : undefined,
    estado: q(url, 'estado'),
    desde: q(url, 'desde'),
    hasta: q(url, 'hasta'),
    sinHechas: url.searchParams.get('abiertas') === '1',
  }),
}));
ruta('POST', '/api/tareas', async (_, req) => {
  const d = await leerJson(req);
  return { tarea: cambio(() => modelo.crearTarea(d)) };
});
ruta('GET', '/api/eventos', (_, __, url) => ({ eventos: modelo.eventos({ desde: q(url, 'desde'), hasta: q(url, 'hasta') }) }));
ruta('POST', '/api/eventos', async (_, req) => {
  const d = await leerJson(req);
  return { evento: cambio(() => modelo.crearEvento(d)) };
});
ruta('GET', '/api/notas', (_, __, url) => ({
  notas: modelo.notas({ proyecto: url.searchParams.has('proyecto') ? url.searchParams.get('proyecto') || null : undefined, tipo: q(url, 'tipo') }),
}));
ruta('POST', '/api/notas', async (_, req) => {
  const d = await leerJson(req);
  return { nota: cambio(() => modelo.crearNota(d)) };
});
ruta('GET', '/api/elementos/:id', ({ id }) => ({ elemento: modelo.elemento(id) }));
ruta('PATCH', '/api/elementos/:id', async ({ id }, req) => {
  const d = await leerJson(req);
  return { elemento: cambio(() => modelo.cambiar(id, d)) };
});
ruta('DELETE', '/api/elementos/:id', ({ id }) => {
  cambio(() => modelo.borrar(id));
  return { ok: true };
});
ruta('POST', '/api/novedades/vistas', async (_, req) => {
  const d = await leerJson(req);
  cambio(() => modelo.marcarVistas(d.ids ?? 'todas'));
  return { ok: true };
});

// bandeja
ruta('GET', '/api/bandeja', () => ({ bandeja: modelo.bandeja() }));
ruta('POST', '/api/bandeja', async (_, req, __, quien) => {
  const d = await leerJson(req);
  return { apunte: cambio(() => modelo.anadirBandeja(d.texto, quien.dispositivo?.id ?? null), { t: 'bandeja' }) };
});
ruta('POST', '/api/bandeja/:id/coger', ({ id }, _, __, quien) => ({ cogida: modelo.tx(() => modelo.cogerBandeja(id, quien.dispositivo.id)) }), 'dispositivo');
ruta('POST', '/api/bandeja/:id/soltar', ({ id }) => {
  modelo.tx(() => modelo.soltarBandeja(id));
  return { ok: true };
}, 'dispositivo');
ruta('POST', '/api/bandeja/:id/clasificar', async ({ id }, req, __, quien) => {
  const d = await leerJson(req);
  return cambio(() => modelo.clasificarBandeja(id, d, quien.dispositivo.id), { t: 'propuestas', lote: `bandeja:${id}` });
}, 'dispositivo');
ruta('POST', '/api/bandeja/:id/descartar', ({ id }) => {
  cambio(() => modelo.descartarBandeja(id));
  return { ok: true };
});

// propuestas
ruta('GET', '/api/propuestas', (_, __, url) => ({ propuestas: modelo.propuestas({ lote: q(url, 'lote'), origen: q(url, 'origen') }) }));
ruta('POST', '/api/propuestas/confirmar', async (_, req) => {
  const d = await leerJson(req);
  if (!Array.isArray(d.ids) || !d.ids.length) throw new ErrorOrg(400, 'faltan las propuestas');
  return { hechas: cambio(() => modelo.confirmarVarias(d.ids, d.correcciones ?? {}), { t: 'cambio', contexto: true }) };
});
ruta('POST', '/api/propuestas/:id/confirmar', async ({ id }, req) => {
  const d = await leerJson(req);
  return cambio(() => modelo.confirmar(id, d.correccion ?? {}), { t: 'cambio', contexto: true });
});
ruta('POST', '/api/propuestas/:id/descartar', ({ id }) => ({ propuesta: cambio(() => modelo.descartar(id)) }));

// tipos, reglas y ajustes
ruta('GET', '/api/tipos', () => ({ tipos: modelo.tipos() }));
ruta('POST', '/api/tipos', async (_, req) => {
  const d = await leerJson(req);
  return { tipo: cambio(() => modelo.crearTipo(d), { t: 'cambio', contexto: true }) };
});
ruta('PATCH', '/api/tipos/:id', async ({ id }, req) => {
  const d = await leerJson(req);
  return { tipo: cambio(() => modelo.cambiarTipo(id, d), { t: 'cambio', contexto: true }) };
});
ruta('DELETE', '/api/tipos/:id', ({ id }) => {
  cambio(() => modelo.borrarTipo(id), { t: 'cambio', contexto: true });
  return { ok: true };
});
ruta('GET', '/api/reglas', () => ({ reglas: modelo.reglas() }));
ruta('PUT', '/api/reglas', async (_, req) => {
  const d = await leerJson(req);
  return { reglas: cambio(() => modelo.cambiarReglas(d.reglas), { t: 'cambio', contexto: true }) };
}, 'persona');
ruta('GET', '/api/ajustes/avisos', () => ({ avisos: modelo.ajustesAvisos() }));
ruta('PATCH', '/api/ajustes/avisos', async (_, req) => {
  const d = await leerJson(req);
  return { avisos: cambio(() => modelo.cambiarAjustesAvisos(d)) };
}, 'persona');

// dispositivos: crear devuelve los tokens una sola vez
ruta('GET', '/api/dispositivos', (_, __, ___, quien) => ({ dispositivos: modelo.dispositivos(), yo: quien.dispositivo?.id ?? null }));
ruta('POST', '/api/dispositivos', async (_, req) => {
  const d = await leerJson(req);
  return { dispositivo: cambio(() => modelo.crearDispositivo(d.nombre)) };
}, 'persona');
ruta('POST', '/api/dispositivos/yo/anular', (_, __, ___, quien) => {
  cambio(() => modelo.anularDispositivo(quien.dispositivo.id));
  return { ok: true };
}, 'dispositivo');
ruta('POST', '/api/dispositivos/:id/anular', ({ id }) => {
  cambio(() => modelo.anularDispositivo(id));
  return { ok: true };
}, 'persona');
ruta('DELETE', '/api/dispositivos/:id', ({ id }) => {
  cambio(() => modelo.borrarDispositivo(id));
  return { ok: true };
}, 'persona');

// ---------- lienzos ----------
// Un cambio en un lienzo, en una transacción. Los eventos salen a las ventanas abiertas al terminar.
function cambioLienzo(lid, fn) {
  return modelo.tx(() => {
    const eventos = [];
    const resultado = fn(eventos);
    lienzos.emitir(lid, eventos);
    return { eventos, resultado };
  });
}
ruta('GET', '/api/lienzos', () => ({ lienzos: lienzos.lienzos() }));
ruta('POST', '/api/lienzos', async (_, req) => {
  const d = await leerJson(req);
  return { lienzo: cambio(() => lienzos.crearLienzo(d.nombre), { t: 'cambio', contexto: true }) };
});
// qué proyecto tiene su tarjeta en qué lienzo
ruta('GET', '/api/lienzos/tarjetas', () => ({ tarjetas: lienzos.tarjetas() }));
ruta('GET', '/api/lienzos/:lid', ({ lid }) => lienzos.todo(lid));
ruta('PATCH', '/api/lienzos/:lid', async ({ lid }, req) => {
  const d = await leerJson(req);
  const lienzo = modelo.tx(() => lienzos.cambiarLienzo(lid, d));
  avisar({ t: 'lienzo', lienzo: lid, eventos: [{ t: 'lienzo', lienzo }] });
  if (d.nombre !== undefined) avisar({ t: 'cambio', contexto: true });
  return { lienzo };
});
ruta('DELETE', '/api/lienzos/:lid', ({ lid }) => {
  const archivos = cambio(() => lienzos.borrarLienzo(lid), { t: 'cambio', contexto: true });
  for (const a of archivos) fs.rm(path.join(IMAGENES, a), () => {});
  return { ok: true };
});
ruta('GET', '/api/lienzos/:lid/resumen', ({ lid }) => ({ proyectos: lienzos.resumenTarjetas(lid) }));
ruta('POST', '/api/lienzos/:lid/elementos', async ({ lid }, req) => {
  const d = await leerJson(req);
  const r = cambioLienzo(lid, (ev) => lienzos.crearElemento(lid, d, ev));
  // una tarjeta nueva cambia lo que sabe el agente
  if (d.proyecto) avisar({ t: 'cambio', contexto: true });
  return r;
});
ruta('PATCH', '/api/lienzos/:lid/elementos/:id', async ({ lid, id }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.actualizarElemento(lid, id, d, ev));
});
ruta('POST', '/api/lienzos/:lid/borrar', async ({ lid }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.borrar(lid, d.elementos ?? [], d.conexiones ?? [], ev));
});
ruta('POST', '/api/lienzos/:lid/conexiones', async ({ lid }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.crearConexion(lid, d, ev));
});
ruta('PATCH', '/api/lienzos/:lid/conexiones/:id', async ({ lid, id }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.actualizarConexion(lid, id, d, ev));
});
ruta('POST', '/api/lienzos/:lid/unir', async ({ lid }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.unir(lid, d.desde, d.hasta, ev));
});
ruta('POST', '/api/lienzos/:lid/agrupar', async ({ lid }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.agrupar(lid, d.ids, d.nombre, ev));
});
ruta('POST', '/api/lienzos/:lid/sincronizar', async ({ lid }, req) => {
  const d = await leerJson(req);
  return cambioLienzo(lid, (ev) => lienzos.sincronizar(lid, d, ev));
});
ruta('POST', '/api/lienzos/:lid/imagenes', async ({ lid }, req, url) => {
  lienzos.lienzo(lid);
  const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim();
  if (!TIPOS_IMAGEN[tipo]) throw new ErrorOrg(415, 'solo se admiten imágenes PNG, JPEG, GIF o WebP');
  const b = await leerCuerpo(req, 15 * 1024 * 1024);
  const t = tamanoImagen(b);
  if (!t) throw new ErrorOrg(400, 'no se ha podido leer la imagen');
  const archivo = `${nuevoId('pieza').replace('_', '')}${crypto.randomBytes(3).toString('hex')}.${t.ext}`;
  fs.writeFileSync(path.join(IMAGENES, archivo), b);
  const ancho = Math.min(Number(url.searchParams.get('ancho')) || 480, t.w);
  const n = (k) => (url.searchParams.has(k) && url.searchParams.get(k) !== '' ? Number(url.searchParams.get(k)) : undefined);
  const padre = url.searchParams.get('padre') || null;
  return cambioLienzo(lid, (ev) =>
    lienzos.crearElemento(lid, {
      tipo: 'imagen', padre, x: n('x'), y: n('y'), w: ancho, h: Math.round((ancho * t.h) / t.w),
      datos: { archivo, pie: url.searchParams.get('pie') ?? '' },
    }, ev));
});
ruta('GET', '/api/lienzos/:lid/copias', ({ lid }) => {
  lienzos.lienzo(lid);
  return { copias: copias.deLienzo(lid) };
});
ruta('POST', '/api/lienzos/:lid/recuperar', async ({ lid }, req) => {
  lienzos.lienzo(lid);
  const r = copias.recuperar(lid, (await leerJson(req)).archivo);
  avisar({ t: 'lienzo', lienzo: lid, eventos: [{ t: 'recargar' }] });
  avisar({ t: 'cambio', contexto: true });
  return r;
});
// novedades: lo que han hecho en el lienzo las sesiones de Claude de fuera de Ergo
ruta('GET', '/api/lienzos/:lid/novedades', ({ lid }) => ({ novedades: lienzos.novedades(lid) }));
ruta('POST', '/api/lienzos/:lid/novedades/vistas', ({ lid }) => {
  cambio(() => lienzos.marcarNovedadesVistas(lid));
  return { ok: true };
});
ruta('POST', '/api/novedades-lienzo/:id/vista', ({ id }) => {
  cambio(() => lienzos.marcarNovedadVista(id));
  return { ok: true };
});
ruta('POST', '/api/novedades-lienzo/:id/deshacer', ({ id }) => {
  const lid = lienzos.novedad(id).lienzo_id;
  const r = cambioLienzo(lid, (ev) => lienzos.deshacerNovedad(id, ev));
  avisar({ t: 'cambio', contexto: true });
  return r;
});

// carpetas de los proyectos en este PC, y lo que necesita el agente del chat
ruta('GET', '/api/carpetas', (_, __, ___, quien) => ({ carpetas: modelo.carpetas(quien.dispositivo.id) }), 'dispositivo');
ruta('PUT', '/api/carpetas/:proyecto', async ({ proyecto }, req, __, quien) => {
  const d = await leerJson(req);
  return { ruta: cambio(() => modelo.ponerCarpeta(proyecto, quien.dispositivo.id, d.ruta), { t: 'cambio', contexto: true }) };
}, 'dispositivo');
ruta('GET', '/api/agente/contexto', (_, __, ___, quien) => modelo.contextoAgente(quien.dispositivo.id), 'dispositivo');
ruta('POST', '/api/chat/turno', (_, __, ___, quien) => ({ turno: modelo.tx(() => modelo.nuevoTurno(quien.dispositivo.id)) }), 'dispositivo');

// ---------- servidor ----------
const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://organizador');
  const p = url.pathname;
  try {
    if (p === '/salud') return enviar(res, 200, { ok: true });

    if (p === '/mcp') {
      const quien = auth.quien(req);
      if (!quien || quien.tipo === 'persona') {
        return enviar(res, 401, { error: 'token no válido' }, { 'WWW-Authenticate': 'Bearer' });
      }
      if (req.method !== 'POST') return enviar(res, 405, { error: 'usa POST' }, { Allow: 'POST' });
      const msg = await leerJson(req);
      if (Array.isArray(msg)) {
        const r = msg.map((m) => atenderMcp(m, quien)).filter(Boolean);
        return r.length ? enviar(res, 200, r) : res.writeHead(202).end();
      }
      const r = atenderMcp(msg, quien);
      return r ? enviar(res, 200, r) : res.writeHead(202).end();
    }

    // descargas del instalador y de las actualizaciones: públicas
    if (p === '/api/descargas') return enviar(res, 200, { ultima: ultimaVersion() });
    // el último instalador, para el botón de descarga de la web de presentación
    if (p === '/descargas/ultima') {
      const u = ultimaVersion();
      res.writeHead(302, { Location: u ? u.url : '/', 'Cache-Control': 'no-store' });
      return res.end();
    }
    // dirección principal: con sesión, a Hoy; sin sesión, la web de presentación
    if (p === '/' && req.method === 'GET') {
      if (auth.quien(req)?.tipo === 'persona') {
        res.writeHead(302, { Location: '/hoy', 'Cache-Control': 'no-store' });
        return res.end();
      }
      return servirFichero(res, path.join(WEB, 'inicio', 'index.html'), 'no-cache');
    }
    if (p.startsWith('/descargas/')) {
      const nombre = path.basename(decodeURIComponent(p));
      const ruta = path.join(DESCARGAS, nombre);
      if (!/^[\w .-]+\.(exe|yml|blockmap)$/.test(nombre) || !fs.existsSync(ruta)) return enviar(res, 404, { error: 'no encontrado' });
      // límites por IP y en total, para que nadie gaste el ancho de banda descargando sin parar
      const ip = ipDe(req);
      const esInstalador = nombre.endsWith('.exe');
      const espera = limitesDescarga.pedir(ip, esInstalador);
      if (espera) return demasiadasDescargas(res, espera);
      if (esInstalador) {
        limitesDescarga.empieza(ip);
        res.on('close', () => limitesDescarga.termina(ip));
      }
      return servirFichero(res, ruta, nombre.endsWith('.yml') ? 'no-cache' : 'public, max-age=3600');
    }

    if (p === '/api/entrar' && req.method === 'POST') {
      const ip = ipDe(req);
      if (auth.bloqueado(ip)) return enviar(res, 429, { error: 'Demasiados intentos. Espera unos minutos.' });
      const { usuario, clave } = await leerJson(req);
      if (!auth.comprobar(usuario, clave)) {
        auth.fallo(ip);
        return enviar(res, 401, { error: 'Usuario o contraseña incorrectos.' });
      }
      auth.acierto(ip);
      return enviar(res, 200, { ok: true }, { 'Set-Cookie': auth.cookieSesion(req) });
    }
    if (p === '/api/salir' && req.method === 'POST') return enviar(res, 200, { ok: true }, { 'Set-Cookie': auth.cookieSalir(req) });

    // imágenes de los lienzos: con sesión o con el token directo de un PC
    if (p.startsWith('/imagenes/')) {
      const quien = auth.quien(req);
      if (!quien || quien.tipo === 'propuesta') return enviar(res, 401, { error: 'Necesitas entrar.' });
      const nombre = path.basename(p);
      if (!/^[A-Za-z0-9]+\.(png|jpg|gif|webp)$/.test(nombre)) return enviar(res, 404, { error: 'no encontrado' });
      return servirFichero(res, path.join(IMAGENES, nombre), 'private, max-age=31536000, immutable');
    }

    if (p.startsWith('/api/')) {
      const quien = auth.quien(req);
      // el token de propuesta solo vale para el MCP
      if (!quien || quien.tipo === 'propuesta') return enviar(res, 401, { error: 'Necesitas entrar.' });
      // con la sesión de la web, los cambios llevan una cabecera propia: otra web no puede mandarla
      if (quien.tipo === 'persona' && req.method !== 'GET' && req.headers['x-organizador'] !== '1') {
        return enviar(res, 403, { error: 'falta la cabecera X-Organizador' });
      }
      if (p === '/api/sesion') return enviar(res, 200, { ok: true, quien: quien.tipo, dispositivo: quien.dispositivo?.id ?? null });
      for (const r of rutas) {
        if (r.metodo !== req.method) continue;
        const m = p.match(r.re);
        if (!m) continue;
        if (r.solo === 'persona' && quien.tipo !== 'persona') return enviar(res, 403, { error: 'solo desde la web' });
        if (r.solo === 'dispositivo' && !quien.dispositivo) return enviar(res, 403, { error: 'solo desde la aplicación de escritorio' });
        const params = Object.fromEntries(r.claves.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
        return enviar(res, 200, await r.fn(params, req, url, quien));
      }
      return enviar(res, 404, { error: 'ruta desconocida' });
    }

    if (req.method === 'GET') return servirWeb(res, p);
    enviar(res, 405, { error: 'método no permitido' });
  } catch (e) {
    if (e instanceof ErrorOrg) return enviar(res, e.estado, { error: e.message });
    console.error(e);
    enviar(res, 500, { error: 'Error interno del servidor.' });
  }
});

const wss = new WebSocketServer({ noServer: true });
servidor.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://organizador');
  const quien = auth.quien(req);
  if (url.pathname !== '/ws' || !quien || quien.tipo === 'propuesta') {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    return socket.destroy();
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    clientes.add(ws);
    ws.vivo = true;
    ws.on('pong', () => (ws.vivo = true));
    ws.on('close', () => clientes.delete(ws));
  });
});
// Cierra las conexiones que dejan de responder
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.vivo) ws.terminate();
    else {
      ws.vivo = false;
      ws.ping();
    }
  }
}, 30_000).unref();

servidor.listen(PUERTO, HOST, () => {
  console.log(`organizador escuchando en http://${HOST}:${PUERTO} (datos: ${DATOS})`);
  if (!auth.hayClave()) console.log('Aviso: no hay usuario. Créalo con: node server/cli.js clave <usuario>');
});
