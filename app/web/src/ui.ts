// Piezas de la interfaz (componentes del diseño VSD). Las pantallas las usan; ninguna las dibuja a mano.

type Hijo = Node | string | number | null | undefined | false | Hijo[];
type Props = Record<string, any>;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'clase') n.className = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v as Record<string, any>)) n.addEventListener(ev, fn);
    else if (k === 'style') n.setAttribute('style', v);
    else if (k in n && typeof v !== 'string') (n as any)[k] = v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  anadir(n, hijos);
  return n;
}
function anadir(n: Node, hijos: Hijo[]) {
  for (const h of hijos) {
    if (h === null || h === undefined || h === false) continue;
    if (Array.isArray(h)) anadir(n, h);
    else n.appendChild(typeof h === 'object' ? h : document.createTextNode(String(h)));
  }
}
export const vaciar = (n: Element, ...hijos: Hijo[]) => {
  n.replaceChildren();
  anadir(n, hijos);
};

// ---------- iconos (trazos de 24x24, grosor 1,75) ----------
const CIRCULO = 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z';
const RUTAS: Record<string, string> = {
  hoy: 'M12 3v2M12 19v2M5.6 5.6 7 7M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  calendario: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z',
  bandeja: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z',
  ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
  derecha: 'm9 18 6-6-6-6',
  izquierda: 'm15 18-6-6 6-6',
  papelera: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
  capas: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  filtro: 'M22 3H2l8 9.46V19l4 2v-8.54z',
  bandera: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  editar: 'M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z',
  'nota-mas': 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M12 12v6M9 15h6',
  rayo: 'M13 2 3 14h9l-1 8 10-12h-9z',
  ojo: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  'doble-check': 'M18 6 7 17l-5-5M22 10l-7.5 7.5L13 16',
  'ir-hoy': 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 14a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z',
  'vista-mes': 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  'vista-semana': 'M4 4h16v16H4zM9.3 4v16M14.6 4v16',
  'vista-lista': 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  abajo: 'm6 9 6 6 6-6',
  x: 'M18 6 6 18M6 6l12 12',
  menos: 'M5 12h14',
  cuadro: 'M5 5h14v14H5z',
  check: 'M20 6 9 17l-5-5',
  mas: 'M12 5v14M5 12h14',
  circulo: CIRCULO,
  'circulo-punto': `${CIRCULO}M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z`,
  'circulo-check': `${CIRCULO}M9 12l2 2 4-4`,
  evento: 'M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5M16 2v4M8 2v4M3 10h5M17.5 17.5 16 16.3V14M22 16a6 6 0 1 1-12 0 6 6 0 0 1 12 0z',
  agente: 'M9.9 14.1 8.5 19.5l-1.4-5.4L1.5 12.5l5.6-1.4L8.5 5.5l1.4 5.6 5.6 1.4zM19 3v4M21 5h-4M17 17v3M18.5 18.5h-3',
  nota: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  carpeta: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  alerta: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  pc: 'M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 20h8M12 16v4',
};
// Iconos de los lienzos (vienen del planner): varias formas en cada uno
const FORMAS: Record<string, string> = {
  titulo: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
  texto: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/>',
  lista: '<path d="M9 6h12"/><path d="M9 12h12"/><path d="M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  imagen: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  conjunto: '<path d="M5 3a2 2 0 0 0-2 2"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 3h1"/><path d="M9 21h1"/><path d="M14 3h1"/><path d="M14 21h1"/><path d="M3 9v1"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M21 14v1"/>',
  tarjeta: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M7 13h6"/><path d="M7 16h4"/>',
  flecha: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  unir: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
  seleccionar: '<path d="M5 3a2 2 0 0 0-2 2"/><path d="M9 3h1"/><path d="M14 3h1"/><path d="M3 9v1"/><path d="M3 14v1"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 21h1"/><path d="M21 9v1"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="m12 12 4 10 1.7-4.3L22 16Z"/>',
  deshacer: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  rehacer: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>',
  vertodo: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  punto: '<circle cx="12" cy="12" r="4"/>',
  clip: '<path d="m21.4 11.6-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  maximizar: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
  mapa: '<path d="M14.1 6.1 9.9 3.9a2 2 0 0 0-1.8 0L3.6 6.2A1 1 0 0 0 3 7.1v12.3a1 1 0 0 0 1.4.9l3.7-1.9a2 2 0 0 1 1.8 0l4.2 2.2a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9V5.1a1 1 0 0 0-1.4-.9l-3.7 1.9a2 2 0 0 1-1.8 0Z"/><path d="M15 6v15"/><path d="M9 3v15"/>',
  paleta: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.6-1.7h2c3 0 5.6-2.5 5.6-5.6C22 6 17.5 2 12 2Z"/>',
  reloj: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  enlace: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  abrir: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  plegado: '<path d="m9 18 6-6-6-6"/>',
  desplegado: '<path d="m6 9 6 6 6-6"/>',
  izq: '<path d="M21 6H3"/><path d="M15 12H3"/><path d="M17 18H3"/>',
  centro: '<path d="M21 6H3"/><path d="M17 12H7"/><path d="M19 18H5"/>',
  der: '<path d="M21 6H3"/><path d="M21 12H9"/><path d="M21 18H7"/>',
  recta: '<path d="M4 20 20 4"/>',
  curva: '<path d="M4 20C4 10 20 14 20 4"/>',
  angulo: '<path d="M4 20h8V4h8"/>',
  sinpunta: '<path d="M4 12h16"/>',
  punta: '<path d="M4 12h15"/><path d="m14 7 6 5-6 5"/>',
  puntas: '<path d="M5 12h14"/><path d="m10 7-6 5 6 5"/><path d="m14 7 6 5-6 5"/>',
  lienzo: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6.5" y="7" width="5" height="4" rx="1"/><rect x="12.5" y="13" width="5" height="4" rx="1"/><path d="M9 11v3.5h3.5"/>',
};
// El mismo icono como texto HTML, para el lienzo (que dibuja con plantillas de texto)
export function iconoHtml(nombre: string, clase = '') {
  const dentro = FORMAS[nombre] ?? `<path d="${RUTAS[nombre] ?? CIRCULO}"/>`;
  return `<svg viewBox="0 0 24 24" class="icono ${clase}" aria-hidden="true">${dentro}</svg>`;
}

// Icono de Ergo, a todo color
export function marca(tam = 16) {
  const img = document.createElement('img');
  img.className = 'marca-app';
  img.src = '/icono.png';
  img.alt = '';
  img.width = img.height = tam;
  return img;
}

export function icono(nombre: string, clase = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', `icono ${clase}`.trim());
  s.setAttribute('aria-hidden', 'true');
  if (FORMAS[nombre] && !RUTAS[nombre]) {
    s.innerHTML = FORMAS[nombre];
    return s;
  }
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', RUTAS[nombre] ?? CIRCULO);
  s.appendChild(p);
  return s;
}

// ---------- botones ----------
interface OpBoton {
  tipo?: 'principal' | 'secundario' | 'barra' | 'peligro' | 'agente';
  atajo?: string;
  icono?: string;
  titulo?: string;
  grande?: boolean;
  desactivado?: boolean;
  alPulsar?: (e: MouseEvent) => unknown;
}
export function boton(texto: string | null, op: OpBoton = {}) {
  const b = el('button', {
    type: 'button',
    clase: `btn ${op.tipo ?? 'barra'}${op.grande ? ' grande' : ''}`,
    title: (op.titulo ?? texto ?? '') + (op.atajo ? ` (${op.atajo})` : '') || undefined,
    'aria-label': texto ? undefined : op.titulo,
    disabled: op.desactivado,
  }, op.icono ? icono(op.icono) : null, texto);
  if (op.alPulsar) {
    b.addEventListener('click', async (e) => {
      const r = op.alPulsar!(e);
      if (r instanceof Promise) {
        b.classList.add('cargando');
        b.disabled = true;
        try {
          await r;
        } catch (err: any) {
          aviso(err?.message ?? 'No se ha podido hacer.', 'error');
        } finally {
          b.classList.remove('cargando');
          b.disabled = false;
        }
      }
    });
  }
  return b;
}

// Botón cuadrado solo con icono, para la barra de cada pantalla. El nombre y el atajo salen al pasar el ratón.
export function botonIcono(nombreIcono: string, titulo: string, op: { atajo?: string; activo?: boolean; alPulsar?: (e: MouseEvent) => unknown } = {}) {
  const b = boton(null, { icono: nombreIcono, titulo, atajo: op.atajo, alPulsar: op.alPulsar });
  b.classList.add('cuadro');
  if (op.activo) {
    b.classList.add('on');
    b.setAttribute('aria-pressed', 'true');
  }
  return b;
}
// Cambia el texto emergente de un botón de icono (por ejemplo, «Agrupar: por proyecto»)
export function rotular(b: HTMLElement, titulo: string) {
  b.title = titulo;
  b.setAttribute('aria-label', titulo);
}
export const separadorBarra = () => el('span', { clase: 'sep-barra', role: 'separator' });

// ---------- campos ----------
export function entrada(valor = '', props: Props = {}) {
  const i = el('input', { clase: 'campo', autocomplete: 'off', ...props });
  i.value = valor;
  return i;
}
export function selectCampo(opciones: [string, string][], valor = '', props: Props = {}) {
  const s = el('select', { clase: 'campo', ...props }, opciones.map(([v, t]) => el('option', { value: v }, t)));
  s.value = valor;
  return s;
}
export function areaTexto(valor = '', props: Props = {}) {
  const t = el('textarea', { clase: 'campo', ...props });
  t.value = valor;
  return t;
}

// ---------- estados de carga y error ----------
export const esqueleto = (n = 6) => el('div', { 'aria-busy': 'true', 'aria-label': 'Cargando' }, Array.from({ length: n }, (_, i) => el('div', { clase: 'esqueleto', style: `width:${80 - ((i * 13) % 40)}%` })));
export function errorCarga(mensaje: string, reintentar?: () => void) {
  return el('div', { clase: 'error-carga', role: 'alert' }, el('strong', null, 'No se ha podido cargar'), el('span', null, mensaje),
    reintentar ? boton('Volver a intentarlo', { tipo: 'secundario', alPulsar: reintentar }) : null);
}
export function vacioLista(titulo: string, texto: string) {
  return el('div', { clase: 'vacio-lista' }, el('strong', null, titulo), el('span', null, texto));
}

// ---------- avisos ----------
let zonaAvisos: HTMLElement | null = null;
export function aviso(texto: string, tipo: 'ok' | 'error' | 'info' = 'ok', accion?: { texto: string; fn: () => void }) {
  if (!zonaAvisos) {
    zonaAvisos = el('div', { clase: 'avisos', 'aria-live': 'polite' });
    document.body.appendChild(zonaAvisos);
  }
  const n: HTMLElement = el('div', { clase: `aviso ${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, el('span', { clase: 't' }, texto),
    accion ? boton(accion.texto, { tipo: 'secundario', alPulsar: (): void => (accion.fn(), n.remove()) }) : null);
  zonaAvisos.appendChild(n);
  setTimeout(() => n.remove(), tipo === 'error' ? 7000 : accion ? 6000 : 3000);
}

// ---------- diálogo con barra de título, como una ventana de Windows ----------
export interface Dialogo {
  velo: HTMLElement;
  cuerpo: HTMLElement;
  pie: HTMLElement;
  cerrar: () => void;
}
export function dialogo(titulo: string, subtitulo = '', { estrecho = false, alCerrar }: { estrecho?: boolean; alCerrar?: () => void } = {}): Dialogo {
  const antes = document.activeElement as HTMLElement | null;
  const cuerpo = el('div', { clase: 'dialogo-cuerpo' }, el('h2', null, titulo), subtitulo ? el('p', { clase: 'sub' }, subtitulo) : null);
  const pie = el('div', { clase: 'dialogo-pie' });
  let cerrado = false;
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    velo.remove();
    document.removeEventListener('keydown', tecla, true);
    antes?.focus?.();
    alCerrar?.();
  };
  const caja = el('div', { clase: `dialogo${estrecho ? ' estrecho' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
    el('div', { clase: 'dialogo-barra' }, marca(14), el('span', { clase: 't' }, 'Ergo'),
      el('button', { type: 'button', 'aria-label': 'Cerrar', on: { click: cerrar } }, icono('x'))),
    cuerpo, pie);
  const velo = el('div', { clase: 'velo', on: { mousedown: (e: MouseEvent) => e.target === velo && cerrar() } }, caja);
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      cerrar();
    }
    if (e.key === 'Tab') {
      const focos = [...caja.querySelectorAll<HTMLElement>('button, input, select, textarea')].filter((x) => !x.hasAttribute('disabled') && x.offsetParent);
      if (!focos.length) return;
      const [a, z] = [focos[0], focos[focos.length - 1]];
      if (e.shiftKey && document.activeElement === a) (z.focus(), e.preventDefault());
      else if (!e.shiftKey && document.activeElement === z) (a.focus(), e.preventDefault());
    }
  };
  document.addEventListener('keydown', tecla, true);
  document.body.appendChild(velo);
  requestAnimationFrame(() => (cuerpo.querySelector<HTMLElement>('input:not([type=checkbox]), textarea, select') ?? pie.querySelector<HTMLElement>('.principal'))?.focus());
  return { velo, cuerpo, pie, cerrar };
}

export function confirmar(titulo: string, texto: string, verbo: string): Promise<boolean> {
  return new Promise((ok) => {
    let si = false;
    const d = dialogo(titulo, '', { estrecho: true, alCerrar: () => ok(si) });
    d.cuerpo.append(el('p', null, texto));
    const b = boton(verbo, { tipo: 'principal', grande: true, alPulsar: () => ((si = true), d.cerrar()) });
    d.pie.append(el('span', { clase: 'izquierda' }), boton('Cancelar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }), b);
    requestAnimationFrame(() => b.focus());
  });
}

// Pide un texto corto (un nombre, un pie de imagen). null si se cancela.
export function pedirTexto(titulo: string, etiqueta: string, valor: string, verbo: string, vacioOk = false): Promise<string | null> {
  return new Promise((ok) => {
    let r: string | null = null;
    const d = dialogo(titulo, '', { estrecho: true, alCerrar: () => ok(r) });
    const campo = entrada(valor, { id: 'pedir-texto', maxlength: 120, clase: 'campo grande' });
    const error = el('div', { clase: 'error', role: 'alert', style: 'color:var(--t-atrasada);font-size:var(--t-fs-peq);min-height:16px' });
    const aceptar = () => {
      if (!vacioOk && !campo.value.trim()) {
        error.textContent = 'Escribe algo para continuar.';
        return campo.focus();
      }
      r = campo.value.trim();
      d.cerrar();
    };
    campo.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), aceptar()));
    d.cuerpo.append(el('label', { clase: 'etiqueta-campo', for: 'pedir-texto' }, etiqueta), campo, error);
    d.pie.append(el('span', { clase: 'izquierda' }), boton('Cancelar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }),
      boton(verbo, { tipo: 'principal', grande: true, alPulsar: aceptar }));
    requestAnimationFrame(() => (campo.focus(), campo.select()));
  });
}

// ---------- menús (contextual, de la barra de título y desplegables) ----------
export interface OpcionMenu {
  texto: string;
  atajo?: string;
  fn?: () => unknown;
  peligro?: boolean;
  desactivado?: boolean;
  marcada?: boolean;
  sub?: () => EntradaMenu[];
}
export type EntradaMenu = OpcionMenu | '-';
let menuAbierto: { cerrar: () => void } | null = null;
export const cerrarMenus = () => menuAbierto?.cerrar();

export function menu(entradas: EntradaMenu[], pos: { x: number; y: number } | HTMLElement, alCerrar?: () => void) {
  cerrarMenus();
  const capas: HTMLElement[] = [];
  function pintar(lista: EntradaMenu[], x: number, y: number, nivel: number) {
    while (capas.length > nivel) capas.pop()!.remove();
    const m = el('div', { clase: 'menu-flotante', role: 'menu' });
    for (const e of lista) {
      if (e === '-') {
        m.append(el('div', { clase: 'menu-sep', role: 'separator' }));
        continue;
      }
      const item = el('button', { type: 'button', clase: `menu-item${e.peligro ? ' peligro' : ''}`, role: 'menuitem', disabled: e.desactivado },
        e.marcada !== undefined ? el('span', { clase: 'marca-menu' }, e.marcada ? icono('check', 'i12') : null) : null,
        el('span', { clase: 't' }, e.texto),
        e.atajo ? el('span', { clase: 'atajo' }, e.atajo) : null,
        e.sub ? el('span', { clase: 'flecha' }, icono('derecha', 'i12')) : null);
      const abrirSub = () => {
        m.querySelectorAll('.abierto').forEach((x) => x.classList.remove('abierto'));
        if (!e.sub) {
          while (capas.length > nivel + 1) capas.pop()!.remove();
          return;
        }
        item.classList.add('abierto');
        const r = item.getBoundingClientRect();
        pintar(e.sub(), r.right + 2, r.top - 5, nivel + 1);
      };
      item.addEventListener('mouseenter', abrirSub);
      item.addEventListener('click', () => {
        if (e.sub) return abrirSub();
        cerrar();
        e.fn?.();
      });
      m.append(item);
    }
    document.body.append(m);
    capas.push(m);
    const ancho = m.offsetWidth;
    const alto = m.offsetHeight;
    m.style.left = `${Math.max(4, Math.min(x, innerWidth - ancho - 4))}px`;
    m.style.top = `${Math.max(4, Math.min(y, innerHeight - alto - 4))}px`;
    m.querySelector<HTMLElement>('.menu-item:not(:disabled)')?.focus();
  }
  const tecla = (e: KeyboardEvent) => {
    const actual = capas[capas.length - 1];
    if (!actual) return;
    const items = [...actual.querySelectorAll<HTMLElement>('.menu-item:not(:disabled)')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), capas.length > 1 ? capas.pop()!.remove() : cerrar());
    else if (e.key === 'ArrowDown') (e.preventDefault(), items[(i + 1) % items.length]?.focus());
    else if (e.key === 'ArrowUp') (e.preventDefault(), items[(i - 1 + items.length) % items.length]?.focus());
    else if (e.key === 'ArrowRight') (document.activeElement as HTMLElement)?.dispatchEvent(new MouseEvent('mouseenter'));
    else if (e.key === 'ArrowLeft' && capas.length > 1) capas.pop()!.remove();
  };
  const fuera = (e: MouseEvent) => {
    if (!capas.some((c) => c.contains(e.target as Node))) cerrar();
  };
  const cerrar = () => {
    capas.forEach((c) => c.remove());
    capas.length = 0;
    document.removeEventListener('keydown', tecla, true);
    document.removeEventListener('mousedown', fuera, true);
    window.removeEventListener('blur', cerrar);
    if (menuAbierto?.cerrar === cerrar) menuAbierto = null;
    alCerrar?.();
  };
  menuAbierto = { cerrar };
  const p = pos instanceof HTMLElement ? (() => {
    const r = pos.getBoundingClientRect();
    return { x: r.left, y: r.bottom + 2 };
  })() : pos;
  pintar(entradas, p.x, p.y, 0);
  setTimeout(() => {
    document.addEventListener('keydown', tecla, true);
    document.addEventListener('mousedown', fuera, true);
    window.addEventListener('blur', cerrar);
  });
}

// ---------- colores de proyecto ----------
export const COLORES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
export const colorDe = (c: string) => (COLORES.includes(c) ? c : 'c4');
export const punto = (color: string) => el('span', { clase: `punto ${colorDe(color)}` });
