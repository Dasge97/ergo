// Ficha de un proyecto (tareas por estado, notas a la derecha) y lista de todos los proyectos.
import { el, menu, aviso, esqueleto, errorCarga, vacioLista, colorDe, icono, botonIcono, rotular, separadorBarra } from '../ui';
import { get, patch } from '../api';
import { crearLista, filaTarea, type Grupo, type FilaLista } from '../lista';
import { inspectorTarea } from '../inspector';
import { alternarHecha, cambiarEstado, borrarElemento, copiarTexto, menuTarea, menuNota, cambiarFecha } from '../acciones';
import { editarElemento, editarProyecto, pedirDia } from '../dialogos';
import { escritorio } from '../escritorio';
import { hoy, haceTiempo, fechaCorta } from '../fechas';
import { filaNueva } from './comun';
import { navegar, type Contexto, type Pantalla } from '../marco';
import { api as apiLienzos } from '../lienzo/api';
import type { Proyecto, Tarea, Nota, Evento, EstadoProyecto } from '../tipos';

// Lleva a la tarjeta del proyecto en su lienzo; si no tiene, deja elegir en qué lienzo ponerla
async function irALaTarjeta(proyectoId: string, boton: HTMLElement) {
  try {
    const t = (await apiLienzos.tarjetas()).tarjetas.find((x) => x.proyecto_id === proyectoId);
    if (t) return navegar(`/lienzos/${t.lienzo_id}?ver=${t.id}`);
    const { lienzos } = await apiLienzos.lienzos();
    if (!lienzos.length) return aviso('Todavía no hay lienzos. Crea uno en Lienzos y pon allí la tarjeta.', 'info');
    menu([
      { texto: 'Poner la tarjeta en…', desactivado: true },
      ...lienzos.map((l) => ({
        texto: l.nombre,
        fn: async () => {
          try {
            const r = await apiLienzos.crear(l.id, { tipo: 'conjunto', proyecto: proyectoId });
            navegar(`/lienzos/${l.id}?ver=${r.resultado.id}`);
          } catch (e: any) {
            aviso(e.message, 'error');
          }
        },
      })),
    ], boton);
  } catch (e: any) {
    aviso(e.message, 'error');
  }
}

const NOMBRE_ESTADO: Record<EstadoProyecto, string> = { activo: 'activo', parado: 'parado', cerrado: 'cerrado' };

export function pantallaProyecto(ctx: Contexto, id: string): Pantalla {
  let p: Proyecto | null = null;
  let tareas: Tarea[] = [];
  let notas: Nota[] = [];
  let carpeta: string | null = null;
  const esc = escritorio();
  const porId = new Map<string, Tarea>();
  const sel = () => (lista.actual() ? porId.get(lista.actual()!.id) ?? null : null);
  const pedirFecha = (t: Tarea) => () => pedirDia('Cambiar la fecha', t.fecha, (f) => cambiarFecha(t.id, f));
  const marcarHecha = () => {
    const t = sel();
    if (t) alternarHecha(t).catch((e) => aviso(e.message, 'error'));
  };
  const borrarSel = () => {
    const t = sel();
    if (t) borrarElemento(t.id, t.texto).catch((e) => aviso(e.message, 'error'));
  };

  const lista = crearLista({
    alSeleccionar: (f) => {
      ctx.seleccion(f ? `${lista.posicion()} de ${lista.total()} seleccionada` : `${lista.total()} tareas`);
      pintarPanel();
    },
    alAbrir: (f) => {
      const campo = document.querySelector<HTMLInputElement>('.panel-derecho .inspector .titulo input');
      if (campo && campo.offsetParent) return (campo.focus(), campo.select());
      const t = porId.get(f.id);
      if (t) editarElemento({ clase: 'tarea', dato: t });
    },
    menuDe: (f) => {
      const t = porId.get(f.id);
      return t ? menuTarea(t, pedirFecha(t)) : [];
    },
    acciones: { hecha: marcarHecha, borrar: borrarSel, copiar: () => sel() && copiarTexto(sel()!.texto) },
    vacio: vacioLista('Proyecto listo para empezar', 'Pulsa «Nueva tarea» (Ctrl+N) o díselo al agente.'),
  });

  // panel derecho: detalle de la tarea elegida, o las notas e ideas del proyecto
  function pintarPanel() {
    const t = sel();
    const arriba = document.querySelector('.panel-derecho .panel-arriba');
    if (t && arriba?.contains(document.activeElement) && arriba.getAttribute('data-id') === t.id) return;
    if (t) {
      ctx.panel(inspectorTarea(t), 'detalle');
      document.querySelector('.panel-derecho .panel-arriba')?.setAttribute('data-id', t.id);
      return;
    }
    const ideas = notas.filter((n) => n.tipo === 'idea').length;
    ctx.panel(el('div', { clase: 'agenda-panel' },
      el('h2', null, 'Notas e ideas'),
      el('div', { clase: 'resumen' }, notas.length ? `${notas.length - ideas} ${notas.length - ideas === 1 ? 'nota' : 'notas'} · ${ideas} ${ideas === 1 ? 'idea' : 'ideas'}` : 'Todavía no hay notas en este proyecto.'),
      notas.map((n) => {
        const [primera, ...resto] = n.texto.split('\n');
        const b = el('button', { type: 'button', clase: 'nota-panel' },
          el('span', { clase: 't' }, (n.tipo === 'idea' ? 'Idea: ' : '') + primera),
          el('span', { clase: 'r' }, `${haceTiempo(n.actualizado)}${resto.join(' ').trim() ? ' · ' + resto.join(' ').trim().slice(0, 120) : ''}`));
        b.addEventListener('click', () => editarElemento({ clase: 'nota', dato: n }));
        b.addEventListener('contextmenu', (e) => (e.preventDefault(), menu(menuNota(n), { x: e.clientX, y: e.clientY })));
        return b;
      })), 'agenda');
  }

  function grupos(): Grupo[] {
    const h = hoy();
    porId.clear();
    const fila = (t: Tarea): FilaLista => (porId.set(t.id, t), filaTarea(t, { alMarcar: () => alternarHecha(t).catch((e) => aviso(e.message, 'error')) }));
    const abiertas = tareas.filter((t) => t.estado === 'pendiente');
    return [
      { clave: `p-atrasadas`, titulo: 'Atrasadas', clase: 'atrasadas', filas: abiertas.filter((t) => t.fecha && t.fecha < h).map(fila) },
      { clave: `p-hoy`, titulo: 'Hoy', filas: abiertas.filter((t) => t.fecha === h).map(fila) },
      { clave: `p-proximas`, titulo: 'Próximas', filas: abiertas.filter((t) => t.fecha && t.fecha > h).map(fila) },
      { clave: `p-sinfecha`, titulo: 'Sin fecha', filas: abiertas.filter((t) => !t.fecha).map(fila) },
      { clave: `p-curso`, titulo: 'En curso', filas: tareas.filter((t) => t.estado === 'en_curso').map(fila) },
      { clave: `p-hechas`, titulo: 'Hechas', filas: tareas.filter((t) => t.estado === 'hecha').map(fila), plegadoInicial: true },
    ];
  }

  const cabecera = el('div', { clase: 'ficha-cabecera' });
  const zonaNueva = el('div');
  const botonEstado = botonIcono('bandera', 'Estado del proyecto');
  botonEstado.addEventListener('click', () => p && menu((['activo', 'parado', 'cerrado'] as EstadoProyecto[]).map((x) => ({
    texto: NOMBRE_ESTADO[x], marcada: p!.estado === x, fn: () => patch(`/api/proyectos/${id}`, { estado: x }).then(() => aviso('Estado cambiado.')).catch((e) => aviso(e.message, 'error')),
  })), botonEstado));
  const nuevaTarea = () => filaNueva(zonaNueva, { proyecto: p?.nombre ?? '' });
  const nuevaNota = () => editarElemento({ clase: 'nota', clases: ['nota'], proyecto: p?.nombre ?? null });
  ctx.herramientas.append(
    botonIcono('mas', 'Nueva tarea', { atajo: 'Ctrl+N', alPulsar: nuevaTarea }),
    botonIcono('nota-mas', 'Nueva nota', { atajo: 'Ctrl+Mayús+N', alPulsar: nuevaNota }),
    separadorBarra(),
    botonEstado,
    botonIcono('editar', 'Editar proyecto', { alPulsar: () => p && editarProyecto(p) }));
  const botonLienzo = botonIcono('lienzo', 'Ver su tarjeta en el lienzo');
  botonLienzo.addEventListener('click', () => void irALaTarjeta(id, botonLienzo));
  ctx.herramientas.append(botonLienzo);
  if (esc) ctx.herramientas.append(botonIcono('carpeta', 'Carpeta del proyecto en este PC (el agente la puede leer)', { alPulsar: async () => {
      const r = await esc.carpetas.elegir(id, carpeta ?? undefined);
      if (r) aviso('Carpeta guardada. El agente ya puede leer este proyecto.');
    } }));
  const zonaLista = el('div', { clase: 'desplaza' }, cabecera, el('div', { clase: 'ficha-lista' }, lista.raiz));
  lista.raiz.classList.remove('desplaza');
  ctx.contenido.append(zonaNueva, zonaLista);
  lista.raiz.append(esqueleto(8));

  function pintarCabecera() {
    if (!p) return;
    const abiertas = tareas.filter((t) => t.estado !== 'hecha').length;
    const atrasadas = tareas.filter((t) => t.estado !== 'hecha' && t.fecha && t.fecha < hoy()).length;
    const ultima = [...tareas, ...notas].map((x) => x.actualizado).sort().pop();
    rotular(botonEstado, `Estado del proyecto: ${NOMBRE_ESTADO[p.estado]}`);
    cabecera.replaceChildren(
      el('h1', null, el('span', { clase: `punto ${colorDe(p.color)}`, style: 'width:10px;height:10px' }), p.nombre),
      el('div', { clase: 'resumen' }, [
        p.estado.charAt(0).toUpperCase() + p.estado.slice(1),
        `${abiertas} ${abiertas === 1 ? 'tarea abierta' : 'tareas abiertas'}`,
        atrasadas ? `${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}` : null,
        ultima ? `última actividad ${ultima.slice(0, 10) === hoy() ? 'hoy' : fechaCorta(ultima.slice(0, 10))}` : null,
      ].filter(Boolean).join(' · ')),
      el('div', { clase: 'datos' },
        p.alias.length ? el('span', null, `Alias: ${p.alias.join(', ')}`) : null,
        esc ? el('span', { style: 'display:flex;gap:6px;align-items:center' }, icono('carpeta', 'i12'), carpeta ? el('span', { clase: 'mono' }, carpeta) : 'sin carpeta en este PC') : null));
  }

  async function cargar() {
    try {
      const d = await get<{ proyecto: Proyecto; tareas: Tarea[]; notas: Nota[]; eventos: Evento[] }>(`/api/proyectos/${id}`);
      p = d.proyecto;
      tareas = d.tareas;
      notas = d.notas;
      if (esc) carpeta = (await esc.carpetas.lista()).find((c) => c.proyecto_id === id)?.ruta ?? null;
      ctx.titulo(p.nombre);
      pintarCabecera();
      lista.pintar(grupos());
      if (!lista.actual()) pintarPanel();
    } catch (e: any) {
      lista.raiz.replaceChildren(errorCarga(e.message, cargar));
    }
  }
  cargar();

  return {
    recargar: cargar,
    nuevaTarea,
    nuevaNota,
    teclas: (e) => {
      if (e.key === 'Escape' && !(e.target as HTMLElement).closest('input, textarea')) return (lista.seleccionar(null), true);
      return false;
    },
    acciones: {
      hecha: marcarHecha,
      enCurso: () => {
        const t = sel();
        if (t) cambiarEstado(t, t.estado === 'en_curso' ? 'pendiente' : 'en_curso').catch((er) => aviso(er.message, 'error'));
      },
      borrar: borrarSel,
      copiar: () => sel() && copiarTexto(sel()!.texto),
    },
  };
}

// ---------- todos los proyectos ----------
export function pantallaProyectos(ctx: Contexto): Pantalla {
  const porId = new Map<string, Proyecto>();
  const lista = crearLista({
    columnas: { proyecto: 'Alias', fecha: 'Abiertas', estado: 'Atrasadas' },
    alAbrir: (f) => navegar(`/proyectos/${f.id}`),
    alSeleccionar: (f) => ctx.seleccion(f ? `${lista.posicion()} de ${lista.total()} seleccionado` : `${lista.total()} proyectos`),
    menuDe: (f) => {
      const p = porId.get(f.id)!;
      return [
        { texto: 'Abrir', atajo: 'Intro', fn: () => navegar(`/proyectos/${p.id}`) },
        { texto: 'Editar proyecto…', fn: () => editarProyecto(p) },
        '-',
        ...(['activo', 'parado', 'cerrado'] as EstadoProyecto[]).filter((x) => x !== p.estado).map((x) => ({
          texto: x === 'activo' ? 'Reactivar' : x === 'parado' ? 'Dejar parado' : 'Cerrar proyecto',
          fn: () => patch(`/api/proyectos/${p.id}`, { estado: x }).catch((e) => aviso(e.message, 'error')),
        })),
      ];
    },
    vacio: vacioLista('Todavía no hay proyectos', 'Crea el primero con «Nuevo proyecto» o díselo al agente: «idea: proyecto nuevo recetas».'),
  });
  ctx.herramientas.append(botonIcono('mas', 'Nuevo proyecto', { alPulsar: () => editarProyecto(undefined, (p) => navegar(`/proyectos/${p.id}`)) }));
  ctx.contenido.append(lista.cabecera, lista.raiz);
  ctx.titulo('Proyectos');
  async function cargar() {
    try {
      const { proyectos } = await get<{ proyectos: Proyecto[] }>('/api/proyectos');
      porId.clear();
      const fila = (p: Proyecto): FilaLista => (porId.set(p.id, p), {
        id: p.id, marca: 'circulo', clase: p.atrasadas ? 'pendiente' : 'pendiente', titulo: p.nombre,
        proyectoTexto: p.alias.join(', ') || '—', fecha: String(p.pendientes ?? 0), estado: p.atrasadas ? String(p.atrasadas) : '',
      });
      lista.pintar(([['activo', 'Activos'], ['parado', 'Parados'], ['cerrado', 'Cerrados']] as [EstadoProyecto, string][]).map(([e, t]) => ({
        clave: `proy-${e}`, titulo: t, filas: proyectos.filter((p) => p.estado === e).map(fila), plegadoInicial: e === 'cerrado',
      })));
      ctx.seleccion(`${proyectos.length} proyectos`);
    } catch (e: any) {
      lista.raiz.replaceChildren(errorCarga(e.message, cargar));
    }
  }
  cargar();
  return { recargar: cargar };
}
