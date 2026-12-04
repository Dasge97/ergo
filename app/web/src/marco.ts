// Marco de la ventana: barra de título con menús, barra lateral, pestañas, panel derecho y barra de estado.
// También las rutas, las pestañas abiertas y los atajos de teclado globales.
import { el, icono, marca, vaciar, menu, cerrarMenus, aviso, colorDe, pedirTexto, type EntradaMenu } from './ui';
import { get, post, escuchar, conectarVivo, alCambiarConexion, conectado, patch } from './api';
import { estado, cargarComunes } from './estado';
import { escritorio } from './escritorio';
import { crearChat, NOMBRE_MODELO, type Chat } from './chat';
import { editarElemento, editarProyecto } from './dialogos';
import { haceTiempo } from './fechas';
import { pantallaHoy } from './pantallas/hoy';
import { pantallaCalendario } from './pantallas/calendario';
import { pantallaProyecto, pantallaProyectos } from './pantallas/proyecto';
import { pantallaNotas } from './pantallas/notas';
import { pantallaBuscar } from './pantallas/buscar';
import { pantallaAjustes } from './pantallas/ajustes';
import { pantallaLienzos, nuevoLienzo, borrarLienzo } from './pantallas/lienzos';
import { api as apiLienzos } from './lienzo/api';
import { montarActualizaciones } from './actualizaciones';
import type { Hoy, Proyecto, Propuesta } from './tipos';

export interface Contexto {
  url: URL;
  herramientas: HTMLElement;
  contenido: HTMLElement;
  // parte de arriba del panel derecho. 'detalle': su alto y el chat debajo; 'agenda': todo el alto y el chat fijo de 360 px
  panel: (nodo: HTMLElement | null, modo?: 'detalle' | 'agenda') => void;
  seleccion: (texto: string) => void;
  titulo: (texto: string) => void;
}
export interface Pantalla {
  recargar?: () => void;
  teclas?: (e: KeyboardEvent) => boolean;
  nuevaTarea?: () => void;
  nuevaNota?: () => void;
  acciones?: { hecha?: () => void; enCurso?: () => void; borrar?: () => void; copiar?: () => void };
  // al salir de la pantalla (el lienzo quita sus escuchas)
  destruir?: () => void;
}

// ---------- tema ----------
type Tema = 'sistema' | 'claro' | 'oscuro';
export const tema = (): Tema => (localStorage.getItem('tema') as Tema) || 'sistema';
export function ponerTema(t: Tema) {
  localStorage.setItem('tema', t);
  if (t === 'sistema') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t === 'claro' ? 'light' : 'dark');
  coloresVentana();
}
function coloresVentana() {
  const esc = escritorio();
  if (!esc) return;
  const css = getComputedStyle(document.documentElement);
  esc.colores({ fondo: css.getPropertyValue('--t-fondo').trim(), texto: css.getPropertyValue('--t-texto').trim() }).catch(() => {});
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', coloresVentana);

// ---------- pestañas ----------
interface Pestana { clave: string; ruta: string; titulo: string }
function claveDe(ruta: string) {
  const [s = 'hoy', a] = new URL(ruta, location.origin).pathname.split('/').filter(Boolean);
  if (s === 'proyectos' && a) return `proyecto:${a}`;
  return s;
}
const TITULOS: Record<string, string> = { hoy: 'Hoy', calendario: 'Calendario', notas: 'Notas', lienzos: 'Lienzos', buscar: 'Buscar', ajustes: 'Ajustes', proyectos: 'Proyectos' };
// las pantallas «bandeja» y «apuntes» se unieron en «notas»: las pestañas guardadas con esos nombres se quitan
let pestanas: Pestana[] = (JSON.parse(localStorage.getItem('pestanas') ?? '[]') as Pestana[]).filter((p) => p.clave !== 'bandeja' && p.clave !== 'apuntes');
const guardarPestanas = () => localStorage.setItem('pestanas', JSON.stringify(pestanas));

// ---------- estado del marco ----------
let pantalla: Pantalla | null = null;
let chat: Chat;
let resumen: Hoy | null = null;
let pendientesChat = 0;
let sincronizado = Date.now();
let panelVisible = localStorage.getItem('panel') !== 'no';
let lateralVisible = localStorage.getItem('lateral') !== 'no';
const zonas = {} as {
  lateral: HTMLElement; pestanas: HTMLElement; herramientas: HTMLElement; contenido: HTMLElement; cuerpo: HTMLElement;
  panelArriba: HTMLElement; panel: HTMLElement; estado: Record<'conexion' | 'agente' | 'revisar' | 'seleccion' | 'sinc' | 'version', HTMLElement>; buscar: HTMLInputElement;
};

export function navegar(ruta: string, { reemplazar = false } = {}) {
  if (reemplazar) history.replaceState(null, '', ruta);
  else history.pushState(null, '', ruta);
  mostrar();
}

function mostrar() {
  const url = new URL(location.href);
  if (url.pathname === '/' || url.pathname === '') return navegar('/hoy', { reemplazar: true });
  // «Bandeja» y «Apuntes rápidos» se unieron en «Notas»
  if (url.pathname.startsWith('/bandeja') || url.pathname.startsWith('/apuntes')) return navegar('/notas', { reemplazar: true });
  const ruta = url.pathname + url.search;
  const clave = claveDe(ruta);
  const p = pestanas.find((x) => x.clave === clave);
  if (p) p.ruta = ruta;
  else pestanas.push({ clave, ruta, titulo: TITULOS[clave] ?? '…' });
  guardarPestanas();
  cerrarMenus();
  pantalla?.destruir?.();
  pantalla = null;
  vaciar(zonas.herramientas);
  vaciar(zonas.contenido);
  zonas.herramientas.classList.remove('oculto');
  zonas.estado.seleccion.textContent = '';
  ponerPanel(null, 'detalle');
  const [s, a, b] = url.pathname.split('/').filter(Boolean);
  const ctx: Contexto = {
    url,
    herramientas: zonas.herramientas,
    contenido: zonas.contenido,
    panel: ponerPanel,
    seleccion: (t) => (zonas.estado.seleccion.textContent = t),
    titulo: (t) => {
      const x = pestanas.find((y) => y.clave === clave);
      if (x && x.titulo !== t) {
        x.titulo = t;
        guardarPestanas();
        pintarPestanas();
      }
      document.title = `${t} · Ergo`;
    },
  };
  switch (s) {
    case 'calendario': pantalla = pantallaCalendario(ctx, (a as any) || 'mes'); break;
    case 'proyectos': pantalla = a ? pantallaProyecto(ctx, a) : pantallaProyectos(ctx); break;
    case 'notas': pantalla = pantallaNotas(ctx); break;
    case 'lienzos': pantalla = pantallaLienzos(ctx, a); break;
    case 'buscar': pantalla = pantallaBuscar(ctx); break;
    case 'ajustes': pantalla = pantallaAjustes(ctx, (a as any) || 'aplicacion'); break;
    default: pantalla = pantallaHoy(ctx);
  }
  void b;
  ctx.titulo(pestanas.find((x) => x.clave === clave)?.titulo ?? TITULOS[clave] ?? 'Ergo');
  pintarPestanas();
  pintarLateral();
}

function ponerPanel(nodo: HTMLElement | null, modo: 'detalle' | 'agenda' = 'detalle') {
  vaciar(zonas.panelArriba, nodo);
  zonas.panelArriba.classList.toggle('oculto', !nodo);
  zonas.panelArriba.classList.toggle('relleno', modo === 'agenda');
  chat.raiz.classList.toggle('fijo', modo === 'agenda' && !!nodo);
}

function cerrarPestana(clave: string) {
  const i = pestanas.findIndex((p) => p.clave === clave);
  if (i < 0) return;
  const activa = claveDe(location.pathname) === clave;
  pestanas.splice(i, 1);
  guardarPestanas();
  if (activa) navegar(pestanas[Math.min(i, pestanas.length - 1)]?.ruta ?? '/hoy');
  else pintarPestanas();
}
function pintarPestanas() {
  const activa = claveDe(location.pathname);
  vaciar(zonas.pestanas, pestanas.map((p) =>
    el('div', {
      clase: `pestana${p.clave === activa ? ' activa' : ''}`, role: 'tab', 'aria-selected': String(p.clave === activa), tabindex: 0,
      on: {
        click: () => p.clave !== activa && navegar(p.ruta),
        auxclick: (e: MouseEvent) => e.button === 1 && cerrarPestana(p.clave),
        keydown: (e: KeyboardEvent) => e.key === 'Enter' && navegar(p.ruta),
      },
    }, p.titulo, el('span', { clase: 'x', role: 'button', 'aria-label': `Cerrar ${p.titulo}`, on: { click: (e: Event) => (e.stopPropagation(), cerrarPestana(p.clave)) } }, icono('x', 'i12')))));
  zonas.pestanas.querySelector('.activa')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

// ---------- barra lateral ----------
function enlace(seccion: string, ruta: string, ic: string, texto: string, cuenta?: number) {
  const activa = claveDe(location.pathname) === seccion;
  return el('a', { clase: `nav${activa ? ' sel' : ''}`, href: ruta, 'data-ruta': '', 'aria-current': activa ? 'page' : undefined },
    el('span', { clase: 'i' }, icono(ic)), el('span', { clase: 't' }, texto), el('span', { clase: 'n' }, cuenta ? String(cuenta) : ''));
}
function pintarLateral() {
  const clave = claveDe(location.pathname);
  const hoyN = resumen ? resumen.tareasHoy.length + resumen.atrasadas.length : 0;
  const notasN = resumen?.bandeja.length ?? 0;
  const proyectos = estado.proyectos.filter((p) => p.estado !== 'cerrado');
  vaciar(zonas.lateral,
    el('div', { clase: 'lateral-cabecera' }, 'Navegación'),
    enlace('hoy', '/hoy', 'hoy', 'Hoy', hoyN),
    enlace('calendario', '/calendario', 'calendario', 'Calendario'),
    enlace('notas', '/notas', 'nota', 'Notas', notasN),
    el('div', { clase: 'lateral-cabecera proyectos' }, 'Lienzos',
      el('button', { type: 'button', title: 'Lienzo nuevo', 'aria-label': 'Lienzo nuevo', on: { click: nuevoLienzo } }, icono('mas', 'i12'))),
    estado.lienzos.map((l) => nodoLienzo(l)),
    estado.lienzos.length ? null : el('a', { clase: 'nav proyecto', href: '/lienzos', 'data-ruta': '', style: 'color:var(--t-texto-sec)' }, el('span', { clase: 'i' }), el('span', { clase: 't' }, 'Sin lienzos todavía')),
    el('div', { clase: 'lateral-cabecera proyectos' }, 'Proyectos',
      el('button', { type: 'button', title: 'Nuevo proyecto', 'aria-label': 'Nuevo proyecto', on: { click: () => editarProyecto(undefined, (p) => navegar(`/proyectos/${p.id}`)) } }, icono('mas', 'i12'))),
    proyectos.map((p) => nodoProyecto(p, clave === `proyecto:${p.id}`)),
    el('a', { clase: 'nav proyecto', href: '/proyectos', 'data-ruta': '', style: 'color:var(--t-texto-sec)' }, el('span', { clase: 'i' }), el('span', { clase: 't' }, 'Todos los proyectos…')),
    el('div', { clase: 'hueco' }),
    enlace('ajustes', '/ajustes', 'ajustes', 'Ajustes'));
}
function nodoLienzo(l: { id: string; nombre: string; novedades?: number }) {
  const activo = location.pathname.startsWith(`/lienzos/${l.id}`);
  const n = el('a', { clase: `nav proyecto${activo ? ' sel' : ''}`, href: `/lienzos/${l.id}`, 'data-ruta': '', 'aria-current': activo ? 'page' : undefined,
    title: l.novedades ? `${l.nombre}: ${l.novedades} cambios del agente sin revisar` : l.nombre },
  el('span', { clase: 'i' }, icono('lienzo', 'i12')), el('span', { clase: 't' }, l.nombre), el('span', { clase: 'n' }, l.novedades ? String(l.novedades) : ''));
  n.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    menu([
      { texto: 'Abrir', fn: () => navegar(`/lienzos/${l.id}`) },
      { texto: 'Cambiar el nombre…', fn: async () => {
        const nombre = await pedirTexto('Cambiar el nombre del lienzo', 'Nombre del lienzo', l.nombre, 'Guardar nombre');
        if (nombre && nombre !== l.nombre) apiLienzos.renombrarLienzo(l.id, nombre).then(() => cargarResumen()).catch((er) => aviso(er.message, 'error'));
      } },
      '-',
      { texto: 'Borrar lienzo…', peligro: true, fn: () => borrarLienzo(l.id, l.nombre) },
    ], { x: e.clientX, y: e.clientY });
  });
  return n;
}
function nodoProyecto(p: Proyecto, activo: boolean) {
  const n = el('a', { clase: `nav proyecto${activo ? ' sel' : ''}`, href: `/proyectos/${p.id}`, 'data-ruta': '', title: p.alias.length ? `Alias: ${p.alias.join(', ')}` : p.nombre },
    el('span', { clase: 'i' }, icono(activo ? 'abajo' : 'derecha', 'i12')), el('span', { clase: `punto ${colorDe(p.color)}` }),
    el('span', { clase: 't' }, p.estado === 'parado' ? `${p.nombre} (parado)` : p.nombre), el('span', { clase: 'n' }, p.pendientes ? String(p.pendientes) : ''));
  n.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    menu([
      { texto: 'Abrir', fn: () => navegar(`/proyectos/${p.id}`) },
      { texto: 'Editar proyecto…', fn: () => editarProyecto(p) },
      '-',
      ...(['activo', 'parado', 'cerrado'] as const).filter((x) => x !== p.estado).map((x) => ({
        texto: x === 'activo' ? 'Reactivar' : x === 'parado' ? 'Dejar parado' : 'Cerrar proyecto',
        fn: () => patch(`/api/proyectos/${p.id}`, { estado: x }).catch((er) => aviso(er.message, 'error')),
      })),
    ], { x: e.clientX, y: e.clientY });
  });
  // arrastrar una tarea, un evento o una nota sobre un proyecto lo cambia de proyecto
  n.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('application/x-organizador')) return;
    e.preventDefault();
    n.classList.add('destino');
  });
  n.addEventListener('dragleave', () => n.classList.remove('destino'));
  n.addEventListener('drop', (e) => {
    e.preventDefault();
    n.classList.remove('destino');
    const id = e.dataTransfer?.getData('application/x-organizador');
    if (id) patch(`/api/elementos/${id}`, { proyecto: p.nombre }).then(() => aviso(`Movido a ${p.nombre}.`)).catch((er) => aviso(er.message, 'error'));
  });
  return n;
}

// ---------- barra de estado ----------
function pintarEstado() {
  const z = zonas.estado;
  z.conexion.className = conectado ? 'ok' : 'mal';
  z.conexion.textContent = conectado ? (escritorio() ? 'PC conectado' : 'Conectado') : 'Sin conexión';
  const c = chat.estado();
  z.agente.textContent = c.disponible ? `Agente: ${NOMBRE_MODELO[c.modelo]} · ${c.ocupado ? 'pensando…' : 'listo'}` : 'Agente: solo en escritorio';
  const revisar = (resumen ? resumen.bandeja.length + resumen.novedades.length : 0) + pendientesChat;
  z.revisar.textContent = revisar ? `${revisar} para revisar` : '';
  z.sinc.textContent = `Sincronizado ${haceTiempo(new Date(sincronizado).toISOString())}`;
}

async function cargarResumen() {
  try {
    const [h, p] = await Promise.all([get<Hoy>('/api/hoy'), get<{ propuestas: Propuesta[] }>('/api/propuestas?origen=chat'), cargarComunes()]);
    resumen = h;
    pendientesChat = new Set(p.propuestas.map((x) => x.lote)).size;
    sincronizado = Date.now();
  } catch {
    /* la barra de estado enseña «Sin conexión» */
  }
  pintarLateral();
  pintarEstado();
}

// ---------- menús de la barra de título ----------
function menusTitulo(): Record<string, () => EntradaMenu[]> {
  const esc = escritorio();
  const a = pantalla?.acciones;
  return {
    Archivo: () => [
      { texto: 'Nueva tarea', atajo: 'Ctrl+N', fn: nuevaTarea },
      { texto: 'Nuevo evento', fn: () => editarElemento({ clase: 'evento', clases: ['evento'] }) },
      { texto: 'Nueva nota', atajo: 'Ctrl+Mayús+N', fn: nuevaNota },
      { texto: 'Nuevo proyecto…', fn: () => editarProyecto(undefined, (p) => navegar(`/proyectos/${p.id}`)) },
      '-',
      { texto: 'Apuntar rápido', atajo: 'Mayús+F2', fn: apuntar },
      '-',
      { texto: 'Cerrar pestaña', atajo: 'Ctrl+W', fn: () => cerrarPestana(claveDe(location.pathname)) },
      { texto: 'Cerrar sesión', fn: salir },
    ],
    Edición: () => [
      { texto: 'Marcar como hecha', atajo: 'Ctrl+Intro', desactivado: !a?.hecha, fn: a?.hecha },
      { texto: 'Poner en curso', desactivado: !a?.enCurso, fn: a?.enCurso },
      { texto: 'Copiar título', atajo: 'Ctrl+C', desactivado: !a?.copiar, fn: a?.copiar },
      { texto: 'Borrar', atajo: 'Supr', peligro: true, desactivado: !a?.borrar, fn: a?.borrar },
      '-',
      { texto: 'Buscar en todo', atajo: 'Ctrl+K', fn: () => zonas.buscar.focus() },
    ],
    Ver: () => [
      { texto: 'Hoy', atajo: 'Ctrl+1', fn: () => navegar('/hoy') },
      { texto: 'Calendario', atajo: 'Ctrl+2', fn: () => navegar('/calendario') },
      { texto: 'Notas', atajo: 'Ctrl+3', fn: () => navegar('/notas') },
      { texto: 'Lienzos', atajo: 'Ctrl+4', fn: () => navegar('/lienzos') },
      { texto: 'Todos los proyectos', fn: () => navegar('/proyectos') },
      '-',
      { texto: 'Barra lateral', atajo: 'Ctrl+B', marcada: lateralVisible, fn: alternarLateral },
      { texto: 'Panel derecho', atajo: 'Ctrl+J', marcada: panelVisible, fn: alternarPanel },
      { texto: 'Solo el contenido', atajo: 'Ctrl+Mayús+F', marcada: !panelVisible && !lateralVisible, fn: soloContenido },
      { texto: 'Tema', sub: () => (['sistema', 'claro', 'oscuro'] as const).map((t) => ({ texto: t === 'sistema' ? 'Como Windows' : t === 'claro' ? 'Claro' : 'Oscuro', marcada: tema() === t, fn: () => ponerTema(t) })) },
      '-',
      { texto: 'Ajustes', atajo: 'Ctrl+,', fn: () => navegar('/ajustes') },
    ],
    Agente: () => [
      { texto: 'Escribir al agente', atajo: 'Ctrl+L', desactivado: !esc, fn: () => (panelVisible || alternarPanel(), chat.enfocar()) },
      { texto: 'Conversación nueva', desactivado: !esc, fn: chat.nueva },
      { texto: 'Modelo', desactivado: !esc, sub: () => (['haiku', 'sonnet', 'opus'] as const).map((m) => ({ texto: NOMBRE_MODELO[m], marcada: chat.estado().modelo === m, fn: () => chat.cambiarModelo(m) })) },
      '-',
      { texto: 'Revisar lo pendiente', fn: () => navegar('/hoy') },
      { texto: 'Reglas del agente…', fn: () => navegar('/ajustes/agente') },
      { texto: 'Tipos de apunte…', fn: () => navegar('/ajustes/tipos') },
    ],
  };
}
function barraTitulo() {
  const menus = el('div', { clase: 'menus', role: 'menubar' });
  let abierto: HTMLElement | null = null;
  const abrir = (b: HTMLElement, nombre: string) => {
    abierto?.classList.remove('abierto');
    abierto = b;
    b.classList.add('abierto');
    menu(menusTitulo()[nombre](), b, () => {
      b.classList.remove('abierto');
      if (abierto === b) abierto = null;
    });
  };
  for (const nombre of ['Archivo', 'Edición', 'Ver', 'Agente']) {
    const b = el('button', { type: 'button', clase: 'menu-boton', role: 'menuitem' }, nombre);
    b.addEventListener('mousedown', (e) => (e.preventDefault(), abierto === b ? cerrarMenus() : abrir(b, nombre)));
    b.addEventListener('mouseenter', () => abierto && abierto !== b && abrir(b, nombre));
    b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === 'ArrowDown') && (e.preventDefault(), abrir(b, nombre)));
    menus.append(b);
  }
  zonas.buscar = el('input', { type: 'search', placeholder: 'Buscar en todo', 'aria-label': 'Buscar en todo' });
  zonas.buscar.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && zonas.buscar.value.trim()) navegar(`/buscar?q=${encodeURIComponent(zonas.buscar.value.trim())}`);
    if (e.key === 'Escape') zonas.buscar.blur();
  });
  return el('header', { clase: 'barra-titulo' },
    marca(16), menus, el('div', { clase: 'hueco' }),
    el('label', { clase: 'busqueda', title: 'Buscar en todo (Ctrl+K)' }, icono('buscar'), zonas.buscar),
    el('div', { clase: 'hueco' }),
    el('button', { type: 'button', clase: 'boton-titulo', title: 'Apuntar (Mayús+F2)', on: { click: apuntar } }, 'Apuntar'));
}

// ---------- acciones globales ----------
function apuntar() {
  const esc = escritorio();
  if (esc) esc.apuntarRapido().catch(() => editarElemento({ clase: 'tarea' }));
  else editarElemento({ clase: 'tarea' });
}
const nuevaTarea = () => (pantalla?.nuevaTarea ? pantalla.nuevaTarea() : editarElemento({ clase: 'tarea', clases: ['tarea'] }));
const nuevaNota = () => (pantalla?.nuevaNota ? pantalla.nuevaNota() : editarElemento({ clase: 'nota', clases: ['nota'] }));
function alternarPanel() {
  panelVisible = !panelVisible;
  localStorage.setItem('panel', panelVisible ? 'si' : 'no');
  zonas.cuerpo.classList.toggle('sin-panel', !panelVisible);
}
function alternarLateral() {
  lateralVisible = !lateralVisible;
  localStorage.setItem('lateral', lateralVisible ? 'si' : 'no');
  zonas.cuerpo.classList.toggle('sin-lateral', !lateralVisible);
}
// Esconde la barra lateral y el panel derecho a la vez (para ver un lienzo entero); otra vez, los vuelve a poner
export function soloContenido() {
  const solo = !panelVisible && !lateralVisible;
  if (panelVisible !== solo) alternarPanel();
  if (lateralVisible !== solo) alternarLateral();
}

async function salir() {
  const esc = escritorio();
  try {
    if (esc) await esc.cerrarSesion();
    await post('/api/salir');
  } finally {
    localStorage.removeItem('pestanas');
    // a la pantalla de entrar (en '/' está la web de presentación)
    location.href = '/hoy';
  }
}

function teclas(e: KeyboardEvent) {
  if (document.querySelector('.velo')) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (ctrl && k === 'k') return (e.preventDefault(), zonas.buscar.focus(), zonas.buscar.select());
  if (pantalla?.teclas?.(e)) return;
  const escribiendo = !!(e.target as HTMLElement).closest('input, textarea, select');
  if (ctrl && e.shiftKey && k === 'n') return (e.preventDefault(), nuevaNota());
  if (ctrl && k === 'n') return (e.preventDefault(), nuevaTarea());
  if (ctrl && k === 'w') return (e.preventDefault(), cerrarPestana(claveDe(location.pathname)));
  if (ctrl && k === 'j') return (e.preventDefault(), alternarPanel());
  if (ctrl && !e.shiftKey && k === 'b') return (e.preventDefault(), alternarLateral());
  if (ctrl && e.shiftKey && k === 'f') return (e.preventDefault(), soloContenido());
  if (ctrl && k === 'l') return (e.preventDefault(), panelVisible || alternarPanel(), chat.enfocar());
  if (ctrl && e.key === ',') return (e.preventDefault(), navegar('/ajustes'));
  if (ctrl && !escribiendo && ['1', '2', '3', '4'].includes(e.key)) {
    e.preventDefault();
    navegar(['/hoy', '/calendario', '/notas', '/lienzos'][Number(e.key) - 1]);
  }
}

// ---------- montaje ----------
export function montarMarco(raiz: HTMLElement) {
  if (escritorio()) document.documentElement.setAttribute('data-escritorio', '');
  chat = crearChat();
  zonas.lateral = el('nav', { clase: 'lateral', 'aria-label': 'Navegación' });
  zonas.pestanas = el('div', { clase: 'pestanas', role: 'tablist' });
  zonas.herramientas = el('div', { clase: 'herramientas', role: 'toolbar' });
  zonas.contenido = el('div', { clase: 'contenido' });
  zonas.panelArriba = el('div', { clase: 'panel-arriba' });
  zonas.panel = el('aside', { clase: 'panel-derecho', 'aria-label': 'Detalles y agente' }, zonas.panelArriba, chat.raiz);
  zonas.cuerpo = el('div', { clase: `cuerpo${panelVisible ? '' : ' sin-panel'}${lateralVisible ? '' : ' sin-lateral'}` },
    zonas.lateral, el('div', { clase: 'separador' }),
    el('main', { clase: 'centro' }, el('div', { clase: 'fila-pestanas' }, zonas.pestanas, zonas.herramientas), zonas.contenido),
    el('div', { clase: 'separador dcha' }), zonas.panel);
  zonas.estado = {
    conexion: el('span'), agente: el('span'),
    revisar: el('button', { type: 'button', clase: 'agente', on: { click: () => navegar('/hoy') } }),
    seleccion: el('span'), sinc: el('span'),
    // la versión (al pulsarla, los cambios de cada versión) y «Actualizar» si hay una nueva: los pinta actualizaciones.ts
    version: el('span', { clase: 'versiones' }),
  };
  const z = zonas.estado;
  const franjas = el('div', { clase: 'franjas' });
  raiz.replaceChildren(el('div', { clase: 'ventana-app' }, barraTitulo(), franjas, zonas.cuerpo,
    el('footer', { clase: 'barra-estado' }, z.conexion, z.agente, z.revisar, el('span', { clase: 'hueco' }), z.seleccion, z.sinc, z.version)));
  montarActualizaciones(franjas, z.version);

  // enlaces internos sin recargar
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a || a.target || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//') || href.startsWith('/descargas/')) return;
    e.preventDefault();
    navegar(href);
  });
  window.addEventListener('popstate', mostrar);
  document.addEventListener('keydown', teclas);
  // clic derecho fuera de las listas: sin el menú del navegador
  document.addEventListener('contextmenu', (e) => {
    if (!(e.target as HTMLElement).closest('input, textarea, .seleccionable, .respuesta, .burbuja')) e.preventDefault();
  });
  chat.alCambiar(pintarEstado);
  alCambiarConexion(pintarEstado);
  setInterval(pintarEstado, 30_000);

  // cambios en directo: se recargan la barra lateral y la pantalla (agrupando avisos seguidos)
  let espera: number | undefined;
  escuchar((ev) => {
    // los cambios dentro de un lienzo los aplica su vista
    if (ev.t === 'lienzo') return;
    clearTimeout(espera);
    espera = window.setTimeout(async () => {
      await cargarResumen();
      pantalla?.recargar?.();
    }, 250);
  });
  conectarVivo();
  coloresVentana();
  cargarResumen();
  mostrar();
  const esc = escritorio();
  if (esc) esc.sesionIniciada().catch((er) => aviso(er.message, 'error'));
}
export { salir };
