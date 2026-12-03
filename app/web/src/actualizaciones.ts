// Actualizaciones de Ergo, vistas desde la ventana. Como en VS Code: un solo número de versión y, si hay una
// versión nueva, un botón «Actualizar» que no se quita hasta actualizar.
// - Web nueva en el servidor (version.json): «Actualizar» recarga. Con la ventana escondida se recarga sola.
// - Aplicación de escritorio nueva: la descarga el proceso de Electron (main.cjs). «Actualizar» la cierra, la
//   instala y la vuelve a abrir. Con la ventana escondida se instala sola.
// - Cada instalador nuevo lleva la misma versión que la web de ese momento: el número siempre cuadra.
// - Tras actualizarse, una ventana pequeña en medio enseña lo nuevo de esa versión. Sale cada vez que se abre Ergo
//   hasta que se cierra; cerrada, no vuelve hasta la siguiente versión.
// - La versión va en la barra de estado; al pulsarla se abre la lista de cambios (cambios.ts).
import { el, boton, dialogo, aviso, vaciar } from './ui';
import { get, alCambiarConexion } from './api';
import { escritorio } from './escritorio';
import { CAMBIOS, VERSION } from './cambios';
import { fechaLarga } from './fechas';

const VISTA = 'version-vista';
let zona: HTMLElement;
let barra: HTMLElement;
const franjas = new Map<string, HTMLElement>();
let versionApp: string | null = null;
// versión nueva lista para instalar: de la web (recargar) o de la aplicación (reiniciar)
let webNueva: string | null = null;
let appNueva: string | null = null;
// hay un instalador más nuevo que la aplicación y aún se está descargando
let appDescargando: string | null = null;

// 1.4.10 > 1.4.9
export function mayor(a: string, b: string) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

function ponerFranja(clave: string, contenido: HTMLElement | null) {
  franjas.get(clave)?.remove();
  franjas.delete(clave);
  if (contenido) {
    franjas.set(clave, contenido);
    zona.append(contenido);
  }
}
// tipo: 'urgente' (hay que actualizar, naranja) o 'info' (verde azulado)
const franja = (tipo: 'urgente' | 'info', texto: string, ...botones: HTMLElement[]) =>
  el('div', { clase: `franja ${tipo}`, role: 'status' }, el('span', { clase: 't' }, texto), ...botones);

// Ventana pequeña con los cambios de cada versión
export function verCambios() {
  const d = dialogo('Novedades de Ergo', `Estás usando Ergo ${VERSION}.`, { estrecho: true });
  d.cuerpo.append(el('div', { clase: 'lista-cambios' }, CAMBIOS.map((v) =>
    el('section', null,
      el('h3', null, `Versión ${v.version}`, el('span', { clase: 'fecha' }, fechaLarga(v.fecha))),
      el('ul', null, v.cambios.map((c) => el('li', null, c)))))));
  d.pie.append(el('span', { clase: 'izquierda' }), boton('Cerrar', { tipo: 'principal', grande: true, alPulsar: () => d.cerrar() }));
}

// Actualiza ya: con aplicación nueva, se cierra, se instala y se abre; si solo cambia la web, recarga
async function actualizar() {
  if (appNueva) {
    try {
      await escritorio()!.actualizacion!.instalar();
    } catch (e: any) {
      aviso(e.message, 'error');
    }
    return;
  }
  location.reload();
}

// Lo que se ve: la franja de arriba y, en la barra de estado, la versión y el botón «Actualizar».
// Sin números en el aviso: la web puede ser ya la nueva mientras falta instalar la aplicación.
function pintar() {
  const hay = !!(appNueva || webNueva);
  ponerFranja('actualizar', hay
    ? franja('urgente', `Hay una actualización de Ergo lista.${appNueva ? ' Ergo se cerrará y se abrirá ya actualizado.' : ''} Si no actualizas ahora, se hará sola cuando escondas la ventana.`,
      boton('Actualizar', { tipo: 'principal', alPulsar: actualizar }))
    : null);
  vaciar(barra,
    el('button', { type: 'button', clase: 'version', title: 'Ver los cambios de cada versión', on: { click: verCambios } }, `Ergo ${VERSION}`),
    hay ? el('button', { type: 'button', clase: 'actualizar', title: 'Instalar la actualización', on: { click: actualizar } }, 'Actualizar')
      : appDescargando ? el('span', { clase: 'descargando' }, 'Descargando una actualización…') : null);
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

// ---------- versión nueva de la web en el servidor ----------
async function comprobarWeb() {
  let v: string;
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    v = (await r.json()).version;
  } catch {
    return;
  }
  if (!v || !mayor(v, VERSION)) return;
  webNueva = v;
  if (!recargarSiEscondida()) pintar();
}
// Con la ventana escondida no hay nada a medias: se recarga sola (una vez por versión, por si algo falla).
// Si también hay aplicación nueva, la instala el proceso de escritorio.
function recargarSiEscondida() {
  if (!webNueva || appNueva || !document.hidden || document.querySelector('.velo')) return false;
  if (sessionStorage.getItem('recargado-para') === webNueva) return false;
  sessionStorage.setItem('recargado-para', webNueva);
  location.reload();
  return true;
}

// ---------- aplicación de escritorio nueva ----------
async function comprobarApp() {
  if (!versionApp || appNueva) return;
  try {
    const { ultima } = await get<{ ultima: { version: string } | null }>('/api/descargas');
    appDescargando = ultima && mayor(ultima.version, versionApp) ? ultima.version : null;
  } catch {
    return;
  }
  pintar();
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
    // las aplicaciones anteriores a la 1.4.0 no lo tienen
    if (esc.actualizacion) {
      const alDescargar = (e: { version: string } | null) => {
        appNueva = e?.version ?? null;
        if (appNueva) appDescargando = null;
        pintar();
      };
      esc.actualizacion.alCambiar(alDescargar);
      esc.actualizacion.estado().then(alDescargar).catch(() => {});
    }
    comprobarApp();
  }
  avisarVersionNueva();
  comprobarWeb();
  setInterval(() => (comprobarWeb(), comprobarApp()), 10 * 60_000);
  // tras un despliegue el servidor se reinicia: al volver la conexión se mira enseguida
  let conectadoAntes = true;
  alCambiarConexion((c) => {
    if (c && !conectadoAntes) setTimeout(() => (comprobarWeb(), comprobarApp()), 1500);
    conectadoAntes = c;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) recargarSiEscondida();
    else comprobarWeb();
  });
}
