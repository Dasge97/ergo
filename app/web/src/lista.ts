// Lista de la estación de trabajo: cabecera de columnas, grupos plegables y filas seleccionables.
// Teclado: ↑/↓ mueven la selección, Ctrl+Intro marca hecha, Supr borra, Ctrl+C copia, F2 edita.
import { el, icono, boton, menu, colorDe, type EntradaMenu } from './ui';
import { fechaCorta, hoy, horaDe, haceTiempo } from './fechas';
import type { Tarea, Evento, Nota } from './tipos';

export type Marca = 'circulo' | 'circulo-punto' | 'circulo-check' | 'evento' | 'agente' | 'bandeja' | 'nota' | 'idea';
export interface FilaLista {
  id: string;
  marca: Marca;
  clase: string; // pendiente, en_curso, hecha, atrasada, evento, agente
  titulo: string;
  proyecto?: { nombre: string; color: string } | null;
  proyectoTexto?: string;
  fecha?: string;
  estado?: string | HTMLElement;
  arrastrable?: boolean;
  dato?: unknown;
  alMarcar?: () => void; // pulsar el marcador (completar)
}
export interface Grupo {
  clave: string;
  titulo: string;
  clase?: 'atrasadas' | 'agente';
  filas: FilaLista[];
  plegadoInicial?: boolean;
}
interface OpLista {
  columnas?: { proyecto?: string; fecha?: string; estado?: string };
  alSeleccionar?: (f: FilaLista | null) => void;
  alAbrir?: (f: FilaLista) => void;
  menuDe?: (f: FilaLista) => EntradaMenu[];
  acciones?: { hecha?: (f: FilaLista) => void; borrar?: (f: FilaLista) => void; copiar?: (f: FilaLista) => void };
  vacio?: HTMLElement;
  alOrdenar?: () => void;
  ordenFecha?: 'asc' | 'desc';
}

const plegados = new Set<string>(JSON.parse(localStorage.getItem('grupos-plegados') ?? '[]'));
const guardarPlegados = () => localStorage.setItem('grupos-plegados', JSON.stringify([...plegados]));

export function crearLista(op: OpLista) {
  const raiz = el('div', { clase: 'desplaza', role: 'listbox', 'aria-label': 'Lista', tabindex: -1 });
  const cols = op.columnas ?? { proyecto: 'Proyecto', fecha: 'Fecha', estado: 'Estado' };
  const cabecera = el('div', { clase: 'columnas' },
    el('span', { clase: 'col-marca' }), el('span', { clase: 'col-titulo' }, 'Título'),
    cols.proyecto ? el('span', { clase: 'col-proyecto' }, cols.proyecto) : null,
    cols.fecha ? el('span', { clase: 'col-fecha', role: op.alOrdenar ? 'button' : undefined, on: op.alOrdenar ? { click: op.alOrdenar } : undefined },
      `${cols.fecha}${op.ordenFecha ? (op.ordenFecha === 'asc' ? ' ▴' : ' ▾') : ''}`) : null,
    cols.estado ? el('span', { clase: 'col-estado' }, cols.estado) : null);
  let filas: FilaLista[] = [];
  let nodos = new Map<string, HTMLElement>();
  let seleccion: string | null = null;

  function seleccionar(id: string | null, { foco = true, avisar = true } = {}) {
    if (seleccion && nodos.get(seleccion)) {
      nodos.get(seleccion)!.classList.remove('sel');
      nodos.get(seleccion)!.setAttribute('aria-selected', 'false');
    }
    seleccion = id && nodos.has(id) ? id : null;
    const n = seleccion ? nodos.get(seleccion)! : null;
    if (n) {
      n.classList.add('sel');
      n.setAttribute('aria-selected', 'true');
      n.scrollIntoView({ block: 'nearest' });
      if (foco) n.focus({ preventScroll: true });
    }
    if (avisar) op.alSeleccionar?.(seleccion ? filas.find((f) => f.id === seleccion) ?? null : null);
  }
  const actual = () => (seleccion ? filas.find((f) => f.id === seleccion) ?? null : null);

  function filaDom(f: FilaLista) {
    const marca = el('button', { type: 'button', clase: 'marca col-marca', tabindex: -1, 'aria-label': f.alMarcar ? 'Marcar como hecha' : undefined, title: f.alMarcar ? 'Marcar como hecha' : undefined,
      on: f.alMarcar ? { click: (e: Event) => (e.stopPropagation(), f.alMarcar!()) } : undefined }, icono(f.marca === 'idea' ? 'idea' : f.marca));
    const n = el('div', { clase: `fila ${f.clase}`, role: 'option', tabindex: -1, 'aria-selected': 'false', 'data-id': f.id, draggable: f.arrastrable ? 'true' : undefined },
      marca,
      el('span', { clase: 'col-titulo', title: f.titulo }, f.titulo),
      cols.proyecto ? el('span', { clase: 'col-proyecto' }, f.proyecto ? [el('span', { clase: `punto ${colorDe(f.proyecto.color)}` }), el('span', null, f.proyecto.nombre)] : f.proyectoTexto ? el('span', null, f.proyectoTexto) : null) : null,
      cols.fecha ? el('span', { clase: 'col-fecha' }, f.fecha ?? '') : null,
      cols.estado ? el('span', { clase: 'col-estado' }, f.estado ?? '') : null);
    n.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) seleccionar(f.id);
    });
    n.addEventListener('dblclick', () => op.alAbrir?.(f));
    n.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      seleccionar(f.id);
      const m = op.menuDe?.(f);
      if (m?.length) menu(m, { x: e.clientX, y: e.clientY });
    });
    if (f.arrastrable) {
      n.addEventListener('dragstart', (e) => {
        e.dataTransfer!.setData('application/x-organizador', f.id);
        e.dataTransfer!.effectAllowed = 'move';
      });
    }
    return n;
  }

  raiz.addEventListener('keydown', (e) => {
    const f = actual();
    const i = f ? filas.indexOf(f) : -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const visibles = filas.filter((x) => nodos.get(x.id)?.offsetParent);
      const j = visibles.indexOf(f as FilaLista);
      const sig = visibles[e.key === 'ArrowDown' ? Math.min(j + 1, visibles.length - 1) : Math.max(j - 1, 0)];
      if (sig) seleccionar(sig.id);
    } else if (!f) return;
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.preventDefault(), op.acciones?.hecha?.(f));
    else if (e.key === 'Enter' || e.key === 'F2') (e.preventDefault(), op.alAbrir?.(f));
    else if (e.key === 'Delete') (e.preventDefault(), op.acciones?.borrar?.(f));
    else if (e.key.toLowerCase() === 'c' && (e.ctrlKey || e.metaKey) && !getSelection()?.toString()) (e.preventDefault(), op.acciones?.copiar?.(f));
    else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault();
      const r = nodos.get(f.id)!.getBoundingClientRect();
      const m = op.menuDe?.(f);
      if (m?.length) menu(m, { x: r.left + 40, y: r.bottom });
    }
    void i;
  });

  function pintar(grupos: Grupo[]) {
    const antes = seleccion;
    const scroll = raiz.scrollTop;
    filas = [];
    nodos = new Map();
    raiz.replaceChildren();
    const conFilas = grupos.filter((g) => g.filas.length);
    if (!conFilas.length && op.vacio) raiz.append(op.vacio);
    for (const g of conFilas) {
      const plegado = plegados.has(g.clave) || (g.plegadoInicial && !plegados.has('!' + g.clave));
      const cuerpo = el('div', { role: 'group', 'aria-label': g.titulo, clase: plegado ? 'oculto' : '' });
      const flecha = el('span', { clase: 'i' }, icono(plegado ? 'derecha' : 'abajo', 'i12'));
      const cab = el('div', { clase: `grupo ${g.clase ?? ''}`, role: 'button', tabindex: 0, 'aria-expanded': String(!plegado) }, flecha, el('span', null, `${g.titulo} (${g.filas.length})`));
      const alternar = () => {
        const ahora = !cuerpo.classList.contains('oculto');
        cuerpo.classList.toggle('oculto', ahora);
        cab.setAttribute('aria-expanded', String(!ahora));
        flecha.replaceChildren(icono(ahora ? 'derecha' : 'abajo', 'i12'));
        plegados.delete(g.clave);
        plegados.delete('!' + g.clave);
        if (ahora && !g.plegadoInicial) plegados.add(g.clave);
        if (!ahora && g.plegadoInicial) plegados.add('!' + g.clave);
        guardarPlegados();
      };
      cab.addEventListener('click', alternar);
      cab.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), alternar()));
      for (const f of g.filas) {
        filas.push(f);
        const n = filaDom(f);
        nodos.set(f.id, n);
        cuerpo.append(n);
      }
      raiz.append(cab, cuerpo);
    }
    raiz.scrollTop = scroll;
    if (antes && nodos.has(antes)) seleccionar(antes, { foco: false, avisar: true });
    else if (antes) {
      seleccion = null;
      op.alSeleccionar?.(null);
    }
  }

  return {
    cabecera,
    raiz,
    pintar,
    seleccionar,
    actual,
    total: () => filas.length,
    posicion: () => (seleccion ? filas.findIndex((f) => f.id === seleccion) + 1 : 0),
  };
}
export type Lista = ReturnType<typeof crearLista>;

// ---------- filas a partir de los datos ----------
export function filaTarea(t: Tarea, { proyecto = true, alMarcar }: { proyecto?: boolean; alMarcar?: () => void } = {}): FilaLista {
  const h = hoy();
  const atrasada = t.estado !== 'hecha' && !!t.fecha && t.fecha < h;
  return {
    id: t.id,
    marca: t.estado === 'hecha' ? 'circulo-check' : t.estado === 'en_curso' ? 'circulo-punto' : 'circulo',
    clase: atrasada ? 'atrasada' : t.estado,
    titulo: t.texto,
    proyecto: proyecto && t.proyecto ? { nombre: t.proyecto, color: t.color } : null,
    fecha: t.estado === 'hecha' && t.hecha_en ? haceTiempo(t.hecha_en) : t.fecha ? fechaCorta(t.fecha) : '',
    estado: atrasada ? 'atrasada' : t.estado === 'en_curso' ? 'en curso' : t.estado,
    arrastrable: true,
    dato: t,
    alMarcar,
  };
}
export function filaEvento(e: Evento, { conDia = false }: { conDia?: boolean } = {}): FilaLista {
  const h = horaDe(e.inicio);
  const fin = e.fin ? horaDe(e.fin) : '';
  return {
    id: e.id,
    marca: 'evento',
    clase: 'evento',
    titulo: e.titulo,
    proyecto: e.proyecto ? { nombre: e.proyecto, color: e.color } : null,
    proyectoTexto: 'evento',
    fecha: conDia ? `${fechaCorta(e.inicio.slice(0, 10))}${h ? ' ' + h : ''}` : h ? (fin ? `${h}–${fin}` : h) : 'todo el día',
    estado: e.aviso_min !== null && h ? `aviso ${e.aviso_min} min antes` : '',
    arrastrable: true,
    dato: e,
  };
}
export function filaNota(n: Nota): FilaLista {
  const [primera, ...resto] = n.texto.split('\n');
  return {
    id: n.id,
    marca: n.tipo === 'idea' ? 'idea' : 'nota',
    clase: 'nota',
    titulo: primera + (resto.length ? ' …' : ''),
    proyecto: n.proyecto ? { nombre: n.proyecto, color: n.color } : null,
    fecha: fechaCorta(n.creado.slice(0, 10)),
    estado: n.tipo,
    arrastrable: true,
    dato: n,
  };
}

// Botón de una fila (por ejemplo «Revisar y guardar»)
export const botonFila = (texto: string, fn: () => void) => {
  const b = boton(texto, { tipo: 'agente', alPulsar: (e) => (e.stopPropagation(), fn()) });
  b.addEventListener('mousedown', (e) => e.stopPropagation());
  return b;
};
