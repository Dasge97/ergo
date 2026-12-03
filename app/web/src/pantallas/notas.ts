// Notas: arriba lo escrito con Mayús + F2 que falta por revisar; debajo las notas e ideas guardadas.
// La elegida se ve y se cambia a la derecha.
import { menu, aviso, esqueleto, errorCarga, vacioLista, botonIcono, rotular, separadorBarra } from '../ui';
import { get, post } from '../api';
import { estado } from '../estado';
import { escritorio } from '../escritorio';
import { crearLista, filaNota, botonFila, type Grupo, type FilaLista } from '../lista';
import { inspectorNota, inspectorBandeja, inspectorVacio } from '../inspector';
import { borrarElemento, copiarTexto, menuNota } from '../acciones';
import { editarElemento } from '../dialogos';
import { revisarPropuestas, resumenPropuesta } from '../propuestas';
import { haceTiempo } from '../fechas';
import type { Contexto, Pantalla } from '../marco';
import type { Nota, Hoy, ApunteBandeja } from '../tipos';

type Elegido = { tipo: 'nota'; dato: Nota } | { tipo: 'revisar'; dato: ApunteBandeja };

export function pantallaNotas(ctx: Contexto): Pantalla {
  let notas: Nota[] = [];
  let porRevisar: ApunteBandeja[] = [];
  let filtro = localStorage.getItem('notas-proyecto') ?? '';
  const porId = new Map<string, Elegido>();
  const sel = () => (lista.actual() ? porId.get(lista.actual()!.id) ?? null : null);
  const descartar = (b: ApunteBandeja) => post(`/api/bandeja/${b.id}/descartar`).catch((e) => aviso(e.message, 'error'));
  const revisar = (b: ApunteBandeja) => b.propuestas?.length && void revisarPropuestas(b.propuestas, { subtitulo: `«${b.texto}»` });
  const borrarSel = () => {
    const s = sel();
    if (s?.tipo === 'nota') borrarElemento(s.dato.id, s.dato.texto.slice(0, 60)).catch((e) => aviso(e.message, 'error'));
    if (s?.tipo === 'revisar') descartar(s.dato);
  };
  const copiarSel = () => {
    const s = sel();
    if (s) copiarTexto(s.dato.texto).catch(() => {});
  };

  const lista = crearLista({
    columnas: { proyecto: 'Proyecto', fecha: 'Fecha', estado: 'Tipo' },
    alSeleccionar: (f) => {
      ctx.seleccion(f ? `${lista.posicion()} de ${lista.total()} seleccionada` : `${lista.total()} notas`);
      const s = sel();
      const arriba = document.querySelector('.panel-derecho .panel-arriba');
      if (s?.tipo === 'nota' && arriba?.contains(document.activeElement) && arriba.getAttribute('data-id') === s.dato.id) return;
      ctx.panel(!s ? inspectorVacio('Selecciona una nota para leerla y cambiarla.') : s.tipo === 'nota' ? inspectorNota(s.dato) : inspectorBandeja(s.dato), 'detalle');
      document.querySelector('.panel-derecho .panel-arriba')?.setAttribute('data-id', s?.dato.id ?? '');
    },
    alAbrir: (f) => {
      const s = porId.get(f.id);
      if (s?.tipo === 'revisar') return revisar(s.dato);
      document.querySelector<HTMLTextAreaElement>('.panel-derecho .inspector textarea')?.focus();
    },
    menuDe: (f) => {
      const s = porId.get(f.id);
      if (!s) return [];
      if (s.tipo === 'nota') return menuNota(s.dato);
      const b = s.dato;
      return [
        { texto: 'Revisar y guardar…', desactivado: !b.propuestas?.length, fn: () => revisar(b) },
        { texto: 'Apuntar a mano…', fn: () => editarElemento({ clase: 'tarea', texto: b.texto, alGuardar: () => void descartar(b) }) },
        '-',
        { texto: 'Descartar', atajo: 'Supr', peligro: true, fn: () => descartar(b) },
      ];
    },
    acciones: { borrar: borrarSel, copiar: copiarSel },
    vacio: vacioLista('Nada apuntado todavía', 'Pulsa Mayús+F2 desde cualquier programa, escribe «idea: …» o «nota: …» al agente, o pulsa «Nueva nota».'),
  });

  const botonFiltro = botonIcono('filtro', 'Proyecto: todos');
  const pintarFiltro = () => {
    rotular(botonFiltro, `Proyecto: ${filtro || 'todos'}`);
    botonFiltro.classList.toggle('on', !!filtro);
  };
  pintarFiltro();
  botonFiltro.addEventListener('click', () => menu([
    { texto: 'Todos', marcada: !filtro, fn: () => cambiarFiltro('') },
    '-',
    ...estado.proyectos.filter((p) => p.estado !== 'cerrado').map((p) => ({ texto: p.nombre, marcada: filtro === p.nombre, fn: () => cambiarFiltro(p.nombre) })),
  ], botonFiltro));
  const cambiarFiltro = (v: string) => {
    filtro = v;
    localStorage.setItem('notas-proyecto', v);
    pintarFiltro();
    pintar();
  };
  const esc = escritorio();
  const nuevaNota = (tipo = 'nota') => editarElemento({ clase: 'nota', clases: ['nota'], tipo, proyecto: filtro || null });
  ctx.herramientas.append(
    botonIcono('nota-mas', 'Nueva nota', { atajo: 'Ctrl+Mayús+N', alPulsar: () => nuevaNota() }),
    botonIcono('idea', 'Nueva idea', { alPulsar: () => nuevaNota('idea') }),
    botonIcono('papelera', 'Borrar', { atajo: 'Supr', alPulsar: borrarSel }),
    separadorBarra(), botonFiltro);
  if (esc) ctx.herramientas.insertBefore(botonIcono('rayo', 'Apuntar rápido', { atajo: 'Mayús+F2', alPulsar: () => esc.apuntarRapido() }), ctx.herramientas.children[2]);
  ctx.contenido.append(lista.cabecera, lista.raiz);
  lista.raiz.append(esqueleto(8));
  ctx.panel(inspectorVacio('Selecciona una nota para leerla y cambiarla.'), 'detalle');
  ctx.titulo('Notas');

  function filaRevisar(b: ApunteBandeja): FilaLista {
    porId.set(b.id, { tipo: 'revisar', dato: b });
    const props = b.propuestas ?? [];
    return {
      id: b.id, marca: props.length ? 'agente' : 'bandeja', clase: props.length ? 'agente' : 'pendiente', titulo: `«${b.texto}»`,
      proyectoTexto: props.length ? resumenPropuesta(props[0]) + (props.length > 1 ? ` (+${props.length - 1})` : '') : 'sin clasificar',
      fecha: haceTiempo(b.creado),
      estado: props.length ? botonFila('Revisar y guardar', () => revisar(b)) : b.estado === 'cogida' ? 'clasificando…' : b.estado === 'propuesta' ? 'sin propuesta' : 'esperando a un PC',
    };
  }
  function pintar() {
    porId.clear();
    const visibles = filtro ? notas.filter((n) => n.proyecto === filtro) : notas;
    const tipos = ['idea', 'nota', ...new Set(visibles.map((n) => n.tipo).filter((t) => t !== 'idea' && t !== 'nota'))];
    const grupos: Grupo[] = [
      { clave: 'notas-revisar', titulo: 'Por revisar', clase: 'agente', filas: filtro ? [] : porRevisar.map(filaRevisar) },
      ...tipos.map((t) => ({
        clave: `notas-${t}`, titulo: t === 'idea' ? 'Ideas' : t === 'nota' ? 'Notas' : t.charAt(0).toUpperCase() + t.slice(1),
        filas: visibles.filter((n) => n.tipo === t).map((n) => (porId.set(n.id, { tipo: 'nota', dato: n }), filaNota(n))),
      })),
    ];
    lista.pintar(grupos);
  }
  async function cargar() {
    try {
      const [{ notas: n }, h] = await Promise.all([get<{ notas: Nota[] }>('/api/notas'), get<Hoy>('/api/hoy')]);
      notas = n;
      porRevisar = h.bandeja;
      pintar();
    } catch (e: any) {
      lista.raiz.replaceChildren(errorCarga(e.message, cargar));
    }
  }
  cargar();
  return {
    recargar: cargar,
    nuevaNota: () => nuevaNota(),
    nuevaTarea: () => editarElemento({ clase: 'tarea', clases: ['tarea'] }),
    acciones: { borrar: borrarSel, copiar: copiarSel },
  };
}
