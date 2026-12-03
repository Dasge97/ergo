// Actualizaciones de Ergo, vistas desde la ventana. Una sola actualización para todo Ergo, como en VS Code:
// cada versión publica la web y la aplicación de escritorio con el mismo número (cambios.ts y
// escritorio/package.json), y los scripts de publicar no dejan hacerlo si no coinciden.
// - Siempre se ve en qué paso está: buscando, descargando (con %), lista, instalando, al día o error. En la barra
//   de estado, junto a la versión, y en Ajustes → Aplicación.
// - Si hay una versión nueva lista, franja naranja con «Actualizar» y «Actualizar» en la barra de estado.
// - «Actualizar»: si la aplicación es más vieja, la descarga, se cierra, se instala y se vuelve a abrir
//   (main.cjs). Si solo la ventana es más vieja, se recarga. Con la ventana escondida se hace solo.
// - Tras actualizarse, una ventana pequeña enseña lo nuevo de esa versión hasta que se cierra.
import { el, boton, dialogo, aviso, vaciar } from './ui';
import { alCambiarConexion } from './api';
import { escritorio, type EstadoActualizacion } from './escritorio';
import { CAMBIOS, VERSION } from './cambios';
import { fechaLarga } from './fechas';

const VISTA = 'version-vista';
let zona: HTMLElement;
let barra: HTMLElement;
let franjaActual: HTMLElement | null = null;
let servidor: string | null = null; // versión que tiene el servidor
let versionApp: string | null = null; // versión de la aplicación de escritorio instalada
let estadoApp: EstadoActualizacion | null = null; // en qué paso está la aplicación
let pulsado = false; // se ha pulsado «Actualizar» y la aplicación está descargando o instalando
let aDia: number | null = null; // cuándo se supo que está al día (se enseña un rato)
const oyentes = new Set<() => void>();

// 1.4.10 > 1.4.9
export function mayor(a: string, b: string) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}
// La versión más nueva que se conoce: la del servidor o la que ha encontrado la aplicación
function objetivo() {
  const v = [servidor, estadoApp?.version].filter((x): x is string => !!x);
  return v.reduce<string | null>((m, x) => (!m || mayor(x, m) ? x : m), null);
}
const appAtras = () => {
  const o = objetivo();
  return !!(escritorio() && versionApp && o && mayor(o, versionApp));
};
const webAtras = () => {
  const o = objetivo();
  return !!(o && mayor(o, VERSION));
};
// Las aplicaciones anteriores a la 1.5.0 no saben descargar al pulsar «Actualizar»
const appVieja = () => !!versionApp && mayor('1.5.0', versionApp);
// El paso en que está la aplicación. Las 1.4.x solo avisan con { version } ya descargada; la 1.5.0, sin `fase`.
function faseApp(): NonNullable<EstadoActualizacion['fase']> | null {
  const e = estadoApp;
  if (!e) return null;
  if (e.fase) return e.fase;
  return e.descargada === false ? 'descargando' : 'lista';
}

// ---------- lo que se enseña ----------
export interface EstadoVisible {
  tipo: 'nada' | 'ok' | 'progreso' | 'actualizar' | 'error' | 'aviso';
  texto: string;
  accion?: { texto: string; fn: () => void };
}
export function estadoActualizacion(): EstadoVisible {
  const f = faseApp();
  const pct = estadoApp?.progreso ? ` ${estadoApp.progreso} %` : '';
  const buscar = { texto: 'Buscar actualizaciones', fn: buscarAhora };
  if (f === 'instalando') return { tipo: 'progreso', texto: 'Instalando la actualización… Ergo se cerrará y se abrirá solo.' };
  if (appAtras() || (f && ['descargando', 'lista'].includes(f))) {
    if (f === 'lista') return { tipo: 'actualizar', texto: 'Hay una actualización de Ergo lista para instalar.', accion: { texto: 'Actualizar', fn: actualizar } };
    if (f === 'descargando') {
      return { tipo: 'progreso', texto: `Descargando la actualización…${pct}${pulsado || estadoApp?.instalarAlDescargar ? ' Se instalará al terminar.' : ''}` };
    }
    if (f === 'buscando') return { tipo: 'progreso', texto: 'Buscando actualizaciones…' };
    if (f === 'error') return { tipo: 'error', texto: `No se ha podido descargar la actualización${estadoApp?.mensaje ? `: ${estadoApp.mensaje}` : ''}.`, accion: { texto: 'Reintentar', fn: buscarAhora } };
    if (!escritorio()?.actualizacion) return { tipo: 'aviso', texto: 'Hay una actualización de Ergo. Para instalarla, cierra Ergo desde el icono junto al reloj (Salir) y vuelve a abrirlo.' };
    if (appVieja()) return { tipo: 'aviso', texto: 'Hay una actualización de Ergo. Para instalarla, haz clic derecho en el icono de Ergo junto al reloj y elige «Buscar actualizaciones».' };
    return { tipo: 'actualizar', texto: 'Hay una actualización de Ergo.', accion: { texto: 'Actualizar', fn: actualizar } };
  }
  if (webAtras()) return { tipo: 'actualizar', texto: 'Hay una actualización de Ergo.', accion: { texto: 'Actualizar', fn: actualizar } };
  if (f === 'buscando') return { tipo: 'progreso', texto: 'Buscando actualizaciones…' };
  if (f === 'error') return { tipo: 'error', texto: `No se han podido buscar actualizaciones${estadoApp?.mensaje ? `: ${estadoApp.mensaje}` : ''}.`, accion: { texto: 'Reintentar', fn: buscarAhora } };
  if (f === 'al-dia' || aDia) return { tipo: 'ok', texto: `Estás al día: tienes la última versión.`, accion: escritorio()?.actualizacion?.buscar ? buscar : undefined };
  return { tipo: 'nada', texto: 'Ergo se actualiza solo.', accion: escritorio()?.actualizacion?.buscar ? buscar : undefined };
}
// Ajustes → Aplicación se entera de cada cambio
export function alCambiarActualizacion(fn: () => void) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// Busca ya: la aplicación busca, descarga y cuenta cada paso; en el navegador, solo la versión de la web
export async function buscarAhora() {
  const esc = escritorio();
  if (esc?.actualizacion?.buscar) {
    estadoApp = { ...(estadoApp ?? {}), fase: 'buscando', mensaje: undefined };
    pintar();
    await esc.actualizacion.buscar().catch(() => {});
  }
  await comprobar();
  if (!esc?.actualizacion?.buscar && !webAtras()) {
    aDia = Date.now();
    pintar();
  }
}

// Ventana pequeña con los cambios de cada versión
export function verCambios() {
  const d = dialogo('Novedades de Ergo', `Estás usando Ergo ${VERSION}.`, { estrecho: true });
  d.cuerpo.append(el('div', { clase: 'lista-cambios' }, CAMBIOS.map((v) =>
    el('section', null,
      el('h3', null, `Versión ${v.version}`, el('span', { clase: 'fecha' }, fechaLarga(v.fecha))),
      el('ul', null, v.cambios.map((c) => el('li', null, c)))))));
  d.pie.append(el('span', { clase: 'izquierda' }), boton('Cerrar', { tipo: 'principal', grande: true, alPulsar: () => d.cerrar() }));
}

async function actualizar() {
  const esc = escritorio();
  if (appAtras() || faseApp() === 'lista') {
    if (!esc?.actualizacion) return;
    pulsado = true;
    pintar();
    try {
      await esc.actualizacion.instalar();
    } catch (e: any) {
      pulsado = false;
      pintar();
      aviso(/descargada/.test(e.message)
        ? 'Tu aplicación aún no la ha descargado. Haz clic derecho en el icono de Ergo junto al reloj y elige «Buscar actualizaciones».'
        : e.message, 'info');
    }
    return;
  }
  location.reload();
}

// La franja de arriba (solo cuando hay algo que hacer o en marcha tras pulsar) y la barra de estado
function pintar() {
  const e = estadoActualizacion();
  franjaActual?.remove();
  franjaActual = null;
  if (e.tipo === 'actualizar' || e.tipo === 'aviso' || (pulsado && e.tipo !== 'nada' && e.tipo !== 'ok')) {
    franjaActual = el('div', { clase: `franja ${e.tipo === 'error' ? 'error' : 'urgente'}`, role: 'status' },
      el('span', { clase: 't' }, e.tipo === 'actualizar' ? `${e.texto} Si no actualizas ahora, se hará solo cuando escondas la ventana.` : e.texto),
      e.accion ? boton(e.accion.texto, { tipo: 'principal', alPulsar: e.accion.fn }) : null);
    zona.append(franjaActual);
  }
  // en la barra: el paso en curso y, si hay, su botón. «Estás al día» solo un rato después de buscar.
  const corto: Record<EstadoVisible['tipo'], string> = { nada: '', ok: 'Al día', progreso: '', actualizar: '', error: 'No se ha podido actualizar', aviso: '' };
  let estado: Node | null = null;
  if (e.tipo === 'progreso') estado = el('span', { clase: 'estado-act progreso', title: e.texto }, e.texto.replace(/ Ergo se cerrará.*| Se instalará.*/, ''));
  else if (e.tipo === 'actualizar' || e.tipo === 'aviso') estado = el('button', { type: 'button', clase: 'actualizar', title: e.texto, on: { click: () => (e.accion ? e.accion.fn() : aviso(e.texto, 'info')) } }, 'Actualizar');
  else if (e.tipo === 'error') estado = el('button', { type: 'button', clase: 'estado-act error', title: e.texto, on: { click: buscarAhora } }, corto.error);
  else if (e.tipo === 'ok' && aDia && Date.now() - aDia < 8000) estado = el('span', { clase: 'estado-act ok' }, corto.ok);
  vaciar(barra,
    el('button', { type: 'button', clase: 'version', title: 'Ver los cambios de cada versión', on: { click: verCambios } }, `Ergo ${VERSION}`),
    estado);
  for (const fn of oyentes) fn();
}

// ---------- aviso tras actualizarse: ventana pequeña con lo nuevo de esta versión ----------
function avisarVersionNueva() {
  const vista = localStorage.getItem(VISTA);
  if (vista === VERSION) return;
  // la primera vez que se usa Ergo no hay nada que avisar
  if (!vista) return localStorage.setItem(VISTA, VERSION);
  // si a la aplicación aún le falta actualizarse, Ergo no está actualizado del todo: no se dice todavía
  if (versionApp && mayor(VERSION, versionApp)) return;
  const v = CAMBIOS.find((x) => x.version === VERSION);
  // al cerrarla de cualquier forma, no vuelve hasta la siguiente versión
  const d = dialogo(`Ergo se ha actualizado a la versión ${VERSION}`, 'Lo nuevo de esta versión:', { estrecho: true, alCerrar: () => localStorage.setItem(VISTA, VERSION) });
  d.cuerpo.classList.add('aviso-version');
  d.cuerpo.append(el('ul', null, (v?.cambios ?? []).map((c) => el('li', null, c))));
  d.pie.append(el('span', { clase: 'izquierda' }, boton('Todos los cambios', { tipo: 'secundario', alPulsar: () => (d.cerrar(), verCambios()) })),
    boton('Vale', { tipo: 'principal', grande: true, alPulsar: () => d.cerrar() }));
}

// ---------- versión del servidor ----------
async function comprobar() {
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) servidor = (await r.json()).version ?? null;
  } catch {
    return;
  }
  if (!recargarSiEscondida()) pintar();
}
// Con la ventana escondida no hay nada a medias: si solo la ventana es vieja, se recarga sola (una vez por
// versión, por si algo falla). Si la aplicación es vieja, la instala sola el proceso de escritorio.
function recargarSiEscondida() {
  const o = objetivo();
  if (!o || !webAtras() || appAtras() || !document.hidden || document.querySelector('.velo')) return false;
  if (sessionStorage.getItem('recargado-para') === o) return false;
  sessionStorage.setItem('recargado-para', o);
  location.reload();
  return true;
}

export async function montarActualizaciones(contenedorFranjas: HTMLElement, contenedorBarra: HTMLElement) {
  // la zona de franjas siempre está en la ventana (vacía no ocupa nada): si se escondiera, la rejilla de la
  // ventana perdería una fila y la barra de estado subiría a media pantalla
  zona = contenedorFranjas;
  barra = contenedorBarra;
  pintar();
  const esc = escritorio();
  if (esc) {
    try {
      versionApp = (await esc.estado()).version;
    } catch {
      /* sin la versión de la aplicación */
    }
    if (esc.actualizacion) {
      const alCambiar = (e: EstadoActualizacion | null) => {
        estadoApp = e;
        if (e?.fase === 'al-dia') aDia = Date.now();
        if (e?.fase === 'error') pulsado = false;
        pintar();
        // «Estás al día» se quita solo de la barra pasado un rato
        if (e?.fase === 'al-dia') setTimeout(pintar, 8500);
      };
      esc.actualizacion.alCambiar(alCambiar);
      esc.actualizacion.estado().then(alCambiar).catch(() => {});
    }
  }
  avisarVersionNueva();
  comprobar();
  setInterval(comprobar, 10 * 60_000);
  // tras un despliegue el servidor se reinicia: al volver la conexión se mira enseguida
  let conectadoAntes = true;
  alCambiarConexion((c) => {
    if (c && !conectadoAntes) setTimeout(comprobar, 1500);
    conectadoAntes = c;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) recargarSiEscondida();
    else comprobar();
  });
}
