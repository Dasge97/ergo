// Actualizaciones de Ergo, vistas desde la ventana.
// - Web: si el servidor tiene otra versión (version.json), una franja ofrece recargar. Con la ventana escondida
//   se recarga sola.
// - Aplicación de escritorio: la descarga y la instala el proceso de Electron (main.cjs). Si estás usándola, la
//   franja ofrece reiniciar; con la ventana escondida se instala sola.
// - Tras actualizarse, una franja dice que se usa una versión nueva hasta que se pulsa «Vale».
// - La versión va en la barra de estado; al pulsarla se abre la lista de cambios (cambios.ts).
import { el, boton, dialogo, aviso } from './ui';
import { alCambiarConexion } from './api';
import { escritorio } from './escritorio';
import { CAMBIOS, VERSION } from './cambios';
import { fechaLarga } from './fechas';

const VISTA = 'version-vista';
const VISTA_APP = 'version-app-vista';
let zona: HTMLElement;
const franjas = new Map<string, HTMLElement>();
let versionApp: string | null = null;

function ponerFranja(clave: string, contenido: HTMLElement | null) {
  franjas.get(clave)?.remove();
  franjas.delete(clave);
  if (contenido) {
    franjas.set(clave, contenido);
    zona.append(contenido);
  }
}
const franja = (texto: string, ...botones: HTMLElement[]) =>
  el('div', { clase: 'franja', role: 'status' }, el('span', { clase: 't' }, texto), ...botones);

// Ventana pequeña con los cambios de cada versión
export function verCambios() {
  const d = dialogo('Novedades de Ergo', `Estás usando la versión ${VERSION}${versionApp ? `, con la aplicación de escritorio ${versionApp}` : ''}.`, { estrecho: true });
  d.cuerpo.append(el('div', { clase: 'lista-cambios' }, CAMBIOS.map((v) =>
    el('section', null,
      el('h3', null, `Versión ${v.version}`, el('span', { clase: 'fecha' }, fechaLarga(v.fecha))),
      v.app ? el('div', { clase: 'app' }, `Aplicación de escritorio ${v.app}`) : null,
      el('ul', null, v.cambios.map((c) => el('li', null, c)))))));
  d.pie.append(el('span', { clase: 'izquierda' }), boton('Cerrar', { tipo: 'principal', grande: true, alPulsar: () => d.cerrar() }));
}

// Texto de la versión para la barra de estado
export function textoVersion() {
  return versionApp && versionApp !== VERSION ? `Ergo ${VERSION} · aplicación ${versionApp}` : `Ergo ${VERSION}`;
}

// ---------- aviso tras actualizarse ----------
function avisarVersionNueva() {
  const vista = localStorage.getItem(VISTA);
  const vistaApp = localStorage.getItem(VISTA_APP);
  const cambioWeb = vista !== VERSION;
  const cambioApp = !!versionApp && vistaApp !== versionApp;
  if (!cambioWeb && !cambioApp) return;
  const texto = vista || vistaApp
    ? `Ergo se ha actualizado: ahora usas la versión ${VERSION}${cambioApp && versionApp !== VERSION ? ` (aplicación ${versionApp})` : ''}.`
    : `Estás usando Ergo ${VERSION}.`;
  ponerFranja('nueva', franja(texto,
    boton('Ver los cambios', { tipo: 'secundario', alPulsar: verCambios }),
    boton('Vale', { tipo: 'principal', alPulsar: () => {
      localStorage.setItem(VISTA, VERSION);
      if (versionApp) localStorage.setItem(VISTA_APP, versionApp);
      ponerFranja('nueva', null);
    } })));
}

// ---------- versión nueva de la web en el servidor ----------
let pendienteWeb: string | null = null;
async function comprobarWeb() {
  let v: string;
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    v = (await r.json()).version;
  } catch {
    return;
  }
  if (!v || v === VERSION) return;
  pendienteWeb = v;
  if (recargarSiEscondida()) return;
  ponerFranja('web', franja(`Hay una versión nueva de Ergo (${v}). Si no recargas, se cargará sola cuando escondas la ventana.`,
    boton('Recargar ahora', { tipo: 'principal', alPulsar: () => location.reload() })));
}
// Con la ventana escondida no hay nada a medias: se recarga sola (una vez por versión, por si algo falla)
function recargarSiEscondida() {
  if (!pendienteWeb || !document.hidden || document.querySelector('.velo')) return false;
  if (sessionStorage.getItem('recargado-para') === pendienteWeb) return false;
  sessionStorage.setItem('recargado-para', pendienteWeb);
  location.reload();
  return true;
}

// ---------- versión nueva de la aplicación de escritorio, ya descargada ----------
function pintarApp(e: { version: string } | null) {
  if (!e) return ponerFranja('app', null);
  ponerFranja('app', franja(`La aplicación de escritorio ${e.version} está descargada. Se instalará sola cuando escondas la ventana.`,
    boton('Reiniciar ahora', { tipo: 'principal', alPulsar: async () => {
      try {
        await escritorio()!.actualizacion!.instalar();
      } catch (err: any) {
        aviso(err.message, 'error');
      }
    } })));
}

export async function montarActualizaciones(contenedor: HTMLElement, alCambiarVersion: () => void) {
  // la zona siempre está en la ventana (vacía no ocupa nada): si se escondiera, la rejilla de la ventana
  // perdería una fila y la barra de estado subiría a media pantalla
  zona = contenedor;
  const esc = escritorio();
  if (esc) {
    try {
      versionApp = (await esc.estado()).version;
    } catch {
      /* sin la versión de la aplicación */
    }
    alCambiarVersion();
    // las aplicaciones anteriores a la 1.4.0 no lo tienen
    if (esc.actualizacion) {
      esc.actualizacion.alCambiar(pintarApp);
      esc.actualizacion.estado().then(pintarApp).catch(() => {});
    }
  }
  avisarVersionNueva();
  comprobarWeb();
  setInterval(comprobarWeb, 10 * 60_000);
  // tras un despliegue el servidor se reinicia: al volver la conexión se mira enseguida
  let conectadoAntes = true;
  alCambiarConexion((c) => {
    if (c && !conectadoAntes) setTimeout(comprobarWeb, 1500);
    conectadoAntes = c;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) recargarSiEscondida();
    else comprobarWeb();
  });
}
