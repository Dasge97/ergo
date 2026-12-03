// Hoy: lo que propone el agente, lo atrasado, lo de hoy, lo que está en curso y lo hecho hoy.
import { el, menu, aviso, esqueleto, errorCarga, vacioLista, botonIcono, rotular, separadorBarra } from '../ui';
import { get, post } from '../api';
import { crearLista, filaTarea, filaEvento, filaNota, botonFila, type FilaLista, type Grupo } from '../lista';
import { inspectorTarea, inspectorEvento, inspectorNota, inspectorBandeja, inspectorPropuestas, inspectorVacio } from '../inspector';
import { alternarHecha, cambiarEstado, borrarElemento, copiarTexto, menuTarea, menuEvento, menuNota, cambiarFecha } from '../acciones';
import { editarElemento, pedirDia } from '../dialogos';
import { revisarPropuestas, resumenPropuesta } from '../propuestas';
import { fechaCorta, fechaLarga, haceTiempo, horaDe, hoy } from '../fechas';
import { filaNueva } from './comun';
import { estado } from '../estado';
import type { Contexto, Pantalla } from '../marco';
import type { Hoy, Propuesta, Tarea, Evento, Nota, ApunteBandeja } from '../tipos';

type Agrupar = 'estado' | 'proyecto';

export function pantallaHoy(ctx: Contexto): Pantalla {
  let datos: Hoy | null = null;
  let lotesChat: Map<string, Propuesta[]> = new Map();
  let agrupar: Agrupar = (localStorage.getItem('hoy-agrupar') as Agrupar) || 'estado';
  const porId = new Map<string, { tipo: 'tarea' | 'evento' | 'nota' | 'bandeja' | 'lote'; dato: any }>();

  const seleccionada = () => {
    const f = lista.actual();
    return f ? porId.get(f.id) ?? null : null;
  };
  const tareaSel = () => {
    const s = seleccionada();
    return s?.tipo === 'tarea' ? (s.dato as Tarea) : null;
  };

  // ---------- acciones ----------
  const marcarHecha = () => {
    const t = tareaSel();
    if (t) alternarHecha(t).catch((e) => aviso(e.message, 'error'));
  };
  const borrarSel = () => {
    const s = seleccionada();
    if (!s) return;
    if (s.tipo === 'tarea') borrarElemento(s.dato.id, s.dato.texto).catch((e) => aviso(e.message, 'error'));
    if (s.tipo === 'evento') borrarElemento(s.dato.id, s.dato.titulo).catch((e) => aviso(e.message, 'error'));
    if (s.tipo === 'nota') borrarElemento(s.dato.id, s.dato.texto.slice(0, 60)).catch((e) => aviso(e.message, 'error'));
    if (s.tipo === 'bandeja') post(`/api/bandeja/${s.dato.id}/descartar`).catch((e) => aviso(e.message, 'error'));
  };
  const copiarSel = () => {
    const s = seleccionada();
    if (s) copiarTexto(s.dato.texto ?? s.dato.titulo ?? '').catch(() => {});
  };
  const pedirFecha = (id: string, actual: string | null) => () => pedirDia('Cambiar la fecha', actual, (f) => cambiarFecha(id, f));

  const lista = crearLista({
    alSeleccionar: (f) => {
      ctx.seleccion(f ? `${lista.posicion()} de ${lista.total()} seleccionada` : `${lista.total()} en la lista`);
      pintarPanel();
    },
    alAbrir: (f) => {
      const s = porId.get(f.id);
      if (!s) return;
      if (s.tipo === 'bandeja') return s.dato.propuestas?.length ? void revisarPropuestas(s.dato.propuestas, { subtitulo: `«${s.dato.texto}»` }) : undefined;
      if (s.tipo === 'lote') return void revisarPropuestas(s.dato);
      const campo = document.querySelector<HTMLInputElement>('.panel-derecho .inspector .titulo input');
      if (campo && campo.offsetParent) return (campo.focus(), campo.select());
      editarElemento({ clase: s.tipo, dato: s.dato });
    },
    menuDe: (f) => {
      const s = porId.get(f.id);
      if (!s) return [];
      if (s.tipo === 'tarea') return menuTarea(s.dato, pedirFecha(s.dato.id, s.dato.fecha));
      if (s.tipo === 'evento') return menuEvento(s.dato, pedirFecha(s.dato.id, s.dato.inicio.slice(0, 10)));
      if (s.tipo === 'nota') return menuNota(s.dato);
      if (s.tipo === 'lote') return [{ texto: 'Revisar y guardar…', fn: () => void revisarPropuestas(s.dato) },
        { texto: 'Descartar todo', peligro: true, fn: async () => { for (const p of s.dato as Propuesta[]) await post(`/api/propuestas/${p.id}/descartar`); } }];
      const b = s.dato as ApunteBandeja;
      return [
        ...(b.propuestas?.length ? [{ texto: 'Revisar y guardar…', fn: () => void revisarPropuestas(b.propuestas!, { subtitulo: `«${b.texto}»` }) }] : []),
        { texto: 'Apuntar a mano…', fn: () => editarElemento({ clase: 'tarea', texto: b.texto, alGuardar: () => post(`/api/bandeja/${b.id}/descartar`).catch(() => {}) }) },
        '-',
        { texto: 'Descartar', atajo: 'Supr', peligro: true, fn: () => post(`/api/bandeja/${b.id}/descartar`).catch((e) => aviso(e.message, 'error')) },
      ];
    },
    acciones: { hecha: () => marcarHecha(), borrar: () => borrarSel(), copiar: () => copiarSel() },
    vacio: vacioLista('Nada para hoy', 'Ni tareas que venzan hoy, ni atrasadas, ni nada por revisar. Pulsa Ctrl+N para apuntar algo.'),
  });

  function pintarPanel() {
    const s = seleccionada();
    // no se rehace el panel si se está escribiendo en él
    const panelActual = document.querySelector('.panel-derecho .panel-arriba');
    if (panelActual?.contains(document.activeElement) && panelActual.getAttribute('data-id') === (lista.actual()?.id ?? '')) return;
    let n: HTMLElement;
    if (!s) n = inspectorVacio();
    else if (s.tipo === 'tarea') n = inspectorTarea(s.dato);
    else if (s.tipo === 'evento') n = inspectorEvento(s.dato);
    else if (s.tipo === 'nota') n = inspectorNota(s.dato);
    else if (s.tipo === 'bandeja') n = inspectorBandeja(s.dato);
    else n = inspectorPropuestas('Propuestas del chat', s.dato);
    ctx.panel(n, 'detalle');
    document.querySelector('.panel-derecho .panel-arriba')?.setAttribute('data-id', lista.actual()?.id ?? '');
  }

  // ---------- filas ----------
  const marcar = (t: Tarea) => () => alternarHecha(t).catch((e) => aviso(e.message, 'error'));
  const conTarea = (t: Tarea) => (porId.set(t.id, { tipo: 'tarea', dato: t }), filaTarea(t, { alMarcar: marcar(t) }));
  const conEvento = (e: Evento) => (porId.set(e.id, { tipo: 'evento', dato: e }), filaEvento(e));
  function filasRevisar(h: Hoy): FilaLista[] {
    const filas: FilaLista[] = [];
    for (const b of h.bandeja) {
      porId.set(b.id, { tipo: 'bandeja', dato: b });
      const props = b.propuestas ?? [];
      if (props.length) {
        const p = props[0];
        const proyecto = p.datos.proyecto as string | undefined;
        filas.push({
          id: b.id, marca: 'agente', clase: 'agente',
          titulo: resumenPropuesta(p) + (props.length > 1 ? ` (y ${props.length - 1} más)` : ''),
          proyecto: proyecto ? { nombre: proyecto, color: colorProyecto(proyecto) } : null,
          fecha: p.datos.fecha ? fechaCorta(p.datos.fecha) : '',
          estado: botonFila('Revisar y guardar', () => void revisarPropuestas(props, { subtitulo: `«${b.texto}»` })),
        });
      } else {
        filas.push({
          id: b.id, marca: 'bandeja', clase: 'pendiente', titulo: `«${b.texto}»`, proyectoTexto: 'sin clasificar', fecha: haceTiempo(b.creado),
          estado: b.estado === 'cogida' ? 'clasificando…' : b.estado === 'propuesta' ? 'sin propuesta' : 'esperando a un PC',
        });
      }
    }
    for (const [lote, props] of lotesChat) {
      porId.set(lote, { tipo: 'lote', dato: props });
      const p = props[0];
      filas.push({
        id: lote, marca: 'agente', clase: 'agente',
        titulo: `Del chat: ${resumenPropuesta(p)}${props.length > 1 ? ` (y ${props.length - 1} más)` : ''}`,
        proyecto: p.datos.proyecto ? { nombre: p.datos.proyecto, color: colorProyecto(p.datos.proyecto) } : null,
        fecha: p.datos.fecha ? fechaCorta(p.datos.fecha) : '',
        estado: botonFila('Revisar y guardar', () => void revisarPropuestas(props)),
      });
    }
    for (const n of h.novedades) {
      const visto = botonFila('Visto', () => post('/api/novedades/vistas', { ids: [n.id] }).catch((e) => aviso(e.message, 'error')));
      let f: FilaLista;
      if (n.clase === 'tarea') f = conTarea(n as Tarea);
      else if (n.clase === 'evento') f = { ...conEvento(n as Evento), fecha: fechaCorta((n as Evento).inicio.slice(0, 10)) };
      else (porId.set(n.id, { tipo: 'nota', dato: n }), (f = filaNota(n as Nota)));
      filas.push({ ...f, marca: 'agente', clase: 'agente', titulo: `Apuntado por un agente: ${f.titulo}`, estado: visto });
    }
    return filas;
  }
  const colorProyecto = (nombre: string) => estado.proyectos.find((p) => p.nombre === nombre)?.color ?? 'c4';

  function grupos(h: Hoy): Grupo[] {
    porId.clear();
    const revisar: Grupo = { clave: 'hoy-revisar', titulo: 'Para revisar', clase: 'agente', filas: filasRevisar(h) };
    const manana = h.eventosHoy.filter((e) => !e.todo_dia && horaDe(e.inicio) < '14:00');
    const tarde = h.eventosHoy.filter((e) => e.todo_dia || horaDe(e.inicio) >= '14:00');
    const hechas: Grupo = { clave: 'hoy-hechas', titulo: 'Hechas hoy', filas: h.hechasHoy.map(conTarea) };
    if (agrupar === 'proyecto') {
      const todas = [...h.atrasadas.map(conTarea), ...manana.map(conEvento), ...h.tareasHoy.map(conTarea), ...tarde.map(conEvento), ...h.enCurso.map(conTarea)];
      const porProyecto = new Map<string, FilaLista[]>();
      for (const f of todas) {
        const k = f.proyecto?.nombre ?? 'Sin proyecto';
        porProyecto.set(k, [...(porProyecto.get(k) ?? []), f]);
      }
      return [revisar, ...[...porProyecto].sort(([a], [b]) => (a === 'Sin proyecto' ? 1 : b === 'Sin proyecto' ? -1 : a.localeCompare(b)))
        .map(([k, filas]) => ({ clave: `hoy-p-${k}`, titulo: k, filas })), hechas];
    }
    return [
      revisar,
      { clave: 'hoy-atrasadas', titulo: 'Atrasadas', clase: 'atrasadas', filas: h.atrasadas.map(conTarea) },
      { clave: 'hoy-hoy', titulo: 'Hoy', filas: [...manana.map(conEvento), ...h.tareasHoy.map(conTarea), ...tarde.map(conEvento)] },
      { clave: 'hoy-curso', titulo: 'En curso', filas: h.enCurso.map(conTarea) },
      hechas,
    ];
  }

  // ---------- barra de herramientas ----------
  const zonaNueva = el('div');
  const botonAgrupar = botonIcono('capas', `Agrupar: por ${agrupar}`);
  botonAgrupar.addEventListener('click', () => menu((['estado', 'proyecto'] as Agrupar[]).map((a) => ({
    texto: `Por ${a}`, marcada: agrupar === a,
    fn: () => {
      agrupar = a;
      localStorage.setItem('hoy-agrupar', a);
      rotular(botonAgrupar, `Agrupar: por ${a}`);
      if (datos) lista.pintar(grupos(datos));
    },
  })), botonAgrupar));
  const nuevaTarea = () => filaNueva(zonaNueva, { fecha: hoy(), alCrear: () => {} });
  ctx.herramientas.append(
    botonIcono('mas', 'Nueva tarea', { atajo: 'Ctrl+N', alPulsar: nuevaTarea }),
    botonIcono('check', 'Marcar hecha', { atajo: 'Ctrl+Intro', alPulsar: marcarHecha }),
    botonIcono('papelera', 'Borrar', { atajo: 'Supr', alPulsar: borrarSel }),
    separadorBarra(),
    botonAgrupar);
  ctx.contenido.append(zonaNueva, lista.cabecera, lista.raiz);
  lista.raiz.append(esqueleto(10));
  ctx.panel(inspectorVacio(), 'detalle');

  async function cargar() {
    try {
      const [h, { propuestas }] = await Promise.all([get<Hoy>('/api/hoy'), get<{ propuestas: Propuesta[] }>('/api/propuestas?origen=chat')]);
      datos = h;
      lotesChat = new Map();
      for (const p of propuestas) lotesChat.set(p.lote, [...(lotesChat.get(p.lote) ?? []), p]);
      ctx.titulo('Hoy');
      ctx.seleccion(lista.actual() ? `${lista.posicion()} de ${lista.total()} seleccionada` : `${lista.total()} en la lista · ${fechaLarga(h.fecha)}`);
      lista.pintar(grupos(h));
    } catch (e: any) {
      lista.raiz.replaceChildren(errorCarga(e.message, cargar));
    }
  }
  cargar();

  return {
    recargar: cargar,
    nuevaTarea,
    teclas: (e) => {
      if (e.key === 'Escape' && !(e.target as HTMLElement).closest('input, textarea')) {
        lista.seleccionar(null);
        return true;
      }
      return false;
    },
    acciones: {
      hecha: marcarHecha,
      enCurso: () => {
        const t = tareaSel();
        if (t) cambiarEstado(t, t.estado === 'en_curso' ? 'pendiente' : 'en_curso').catch((er) => aviso(er.message, 'error'));
      },
      borrar: borrarSel,
      copiar: copiarSel,
    },
  };
}
