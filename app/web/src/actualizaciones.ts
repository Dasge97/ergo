// Actualizaciones de Ergo, vistas desde la ventana. Una sola actualización para todo Ergo, como en VS Code:
// cada versión publica la web y la aplicación de escritorio con el mismo número (cambios.ts y
// escritorio/package.json), y los scripts de publicar no dejan hacerlo si no coinciden.
// - El servidor dice su versión en version.json. Si es más nueva que la de esta ventana o que la de la
//   aplicación, sale «Actualizar» arriba y en la barra de estado, y no se quita hasta actualizar.
// - «Actualizar»: si la aplicación es más vieja, la descarga (con su progreso), se cierra, se instala y se vuelve
//   a abrir (main.cjs). Si solo la ventana es más vieja, se recarga.
// - Con la ventana escondida se hace solo.
// - Tras actualizarse, una ventana pequeña enseña lo nuevo de esa versión hasta que se cierra.
// - La versión va en la barra de estado; al pulsarla se abre la lista de cambios.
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
let estadoApp: EstadoActualizacion | null = null; // lo que cuenta la aplicación de la versión nueva
let actualizando = false; // se ha pulsado «Actualizar» y la aplicación está descargando o instalando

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
const hayActualizacion = () => appAtras() || webAtras();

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
  if (appAtras()) {
    if (!esc?.actualizacion) {
      // aplicaciones anteriores a la 1.4.0
      aviso('Para instalar la actualización, cierra Ergo desde el icono junto al reloj (Salir) y vuelve a abrirlo.', 'info');
      return;
    }
    actualizando = true;
    pintar();
    try {
      await esc.actualizacion.instalar();
    } catch (e: any) {
      actualizando = false;
      pintar();
      // las aplicaciones 1.4.x solo instalan lo ya descargado
      aviso(/descargada/.test(e.message)
        ? 'Tu aplicación aún no la ha descargado. Haz clic derecho en el icono de Ergo junto al reloj, elige «Buscar actualizaciones» y, al terminar, vuelve a pulsar «Actualizar».'
        : e.message, 'info');
    }
    return;
  }
  location.reload();
}

// La franja de arriba y, en la barra de estado, la versión y «Actualizar»
function pintar() {
  franjaActual?.remove();
  franjaActual = null;
  const progreso = estadoApp && !estadoApp.descargada && estadoApp.progreso ? ` ${estadoApp.progreso} %.` : '';
  if (actualizando) {
    franjaActual = el('div', { clase: 'franja urgente', role: 'status' },
      el('span', { clase: 't' }, `Actualizando Ergo…${progreso} Se cerrará y se abrirá ya actualizado.`));
  } else if (hayActualizacion()) {
    franjaActual = el('div', { clase: 'franja urgente', role: 'status' },
      el('span', { clase: 't' }, 'Hay una actualización de Ergo. Si no actualizas ahora, se hará sola cuando escondas la ventana.'),
      boton('Actualizar', { tipo: 'principal', alPulsar: actualizar }));
  }
  if (franjaActual) zona.append(franjaActual);
  vaciar(barra,
    el('button', { type: 'button', clase: 'version', title: 'Ver los cambios de cada versión', on: { click: verCambios } }, `Ergo ${VERSION}`),
    actualizando ? el('span', { clase: 'descargando' }, `Actualizando…${progreso.replace('.', '')}`)
      : hayActualizacion() ? el('button', { type: 'button', clase: 'actualizar', title: 'Instalar la actualización', on: { click: actualizar } }, 'Actualizar') : null);
}

// ---------- aviso tras actualizarse: ventana pequeña con lo nuevo de esta versión ----------
function avisarVersionNueva() {
  const vista = localStorage.getItem(VISTA);
  if (vista === VERSION) return;
  // la primera vez que se usa Ergo no hay nada que avisar
  if (!vista) return localStorage.setItem(VISTA, VERSION);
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
        // las 1.4.x solo lo mandan cuando ya está descargada
        estadoApp = e ? { ...e, descargada: e.descargada ?? true } : null;
        pintar();
      };
      esc.actualizacion.alCambiar(alCambiar);
      esc.actualizacion.estado().then(alCambiar).catch(() => {});
      esc.actualizacion.alError?.((m) => {
        actualizando = false;
        pintar();
        aviso(`No se ha podido actualizar: ${m}`, 'error');
      });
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
