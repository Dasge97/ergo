// Calendario: mes, semana y agenda. El día elegido se ve a la derecha. Arrastrar cambia la fecha.
import { el, boton, menu, aviso, errorCarga, vacioLista, colorDe, botonIcono, separadorBarra } from '../ui';
import { get, patch } from '../api';
import { editarElemento, pedirDia } from '../dialogos';
import { menuTarea, menuEvento, cambiarFecha } from '../acciones';
import { hoy, lunes, sumarDias, sumarMeses, aFecha, nombreDia, nombreMes, horaDe, fechaLarga } from '../fechas';
import { navegar, type Contexto, type Pantalla } from '../marco';
import type { Tarea, Evento } from '../tipos';

type Vista = 'mes' | 'semana' | 'agenda';
interface Item { id: string; dia: string; hora: string; texto: string; evento: boolean; dato: Tarea | Evento }
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function pantallaCalendario(ctx: Contexto, vistaRuta: string): Pantalla {
  const vista: Vista = vistaRuta === 'semana' || vistaRuta === 'agenda' ? vistaRuta : 'mes';
  const f = ctx.url.searchParams.get('f') || hoy();
  const enEsteMes = f.slice(0, 7) === hoy().slice(0, 7);
  let elegido = ctx.url.searchParams.get('d') || (vista === 'mes' ? (enEsteMes ? hoy() : f.slice(0, 8) + '01') : f);
  const ruta = (fecha: string, v: Vista = vista) => `/calendario/${v}?f=${fecha}`;
  const desde = vista === 'mes' ? lunes(f.slice(0, 8) + '01') : vista === 'semana' ? lunes(f) : f;
  const hasta = vista === 'mes' ? sumarDias(desde, 41) : vista === 'semana' ? sumarDias(desde, 6) : sumarDias(desde, 30);
  const titulo = vista === 'mes' ? mayuscula(nombreMes(f.slice(0, 8) + '01')) : vista === 'semana' ? semanaTexto(desde) : 'Agenda';
  const paso = (n: number) => (vista === 'mes' ? sumarMeses(f, n) : sumarDias(f, (vista === 'semana' ? 7 : 30) * n));
  let porDia = new Map<string, Item[]>();
  let arrastrando: Item | null = null;
  let recargaPendiente = false;

  ctx.herramientas.append(
    botonIcono('izquierda', vista === 'mes' ? 'Mes anterior' : 'Anterior', { alPulsar: () => navegar(ruta(paso(-1))) }),
    botonIcono('ir-hoy', 'Ir a hoy', { atajo: 'Ctrl+T', alPulsar: () => navegar(ruta(hoy())) }),
    botonIcono('derecha', vista === 'mes' ? 'Mes siguiente' : 'Siguiente', { alPulsar: () => navegar(ruta(paso(1))) }),
    separadorBarra(),
    ...(['mes', 'semana', 'agenda'] as Vista[]).map((v) => botonIcono(v === 'mes' ? 'vista-mes' : v === 'semana' ? 'vista-semana' : 'vista-lista', mayuscula(v), { activo: v === vista, alPulsar: () => navegar(ruta(f, v)) })));
  const zona = el('div', { style: 'flex:1;min-height:0;display:flex;flex-direction:column' });
  ctx.contenido.append(zona);
  ctx.titulo(titulo);

  // ---------- panel derecho: el día elegido ----------
  const horaRango = (e: Evento) => (e.fin && horaDe(e.fin) ? `${horaDe(e.inicio)}–${horaDe(e.fin)}` : horaDe(e.inicio));
  const abrir = (i: Item) => editarElemento({ clase: i.evento ? 'evento' : 'tarea', dato: i.dato });
  const menuDe = (i: Item) => (i.evento
    ? menuEvento(i.dato as Evento, () => pedirDia('Cambiar el día', i.dia, (d) => cambiarFecha(i.id, d)))
    : menuTarea(i.dato as Tarea, () => pedirDia('Cambiar la fecha', i.dia, (d) => cambiarFecha(i.id, d))));
  const esAtrasada = (i: Item) => !i.evento && (i.dato as Tarea).estado !== 'hecha' && i.dia < hoy();
  const esHecha = (i: Item) => !i.evento && (i.dato as Tarea).estado === 'hecha';

  function pintarAgendaDia() {
    const items = porDia.get(elegido) ?? [];
    const eventos = items.filter((i) => i.evento).length;
    const tareas = items.length - eventos;
    const panel = el('div', { clase: 'agenda-panel' },
      el('h2', null, `${mayuscula(nombreDia(elegido))} ${aFecha(elegido).getDate()}`),
      el('div', { clase: 'resumen' }, items.length ? `${eventos} ${eventos === 1 ? 'evento' : 'eventos'} · ${tareas} ${tareas === 1 ? 'tarea' : 'tareas'}` : 'Día libre'),
      items.map((i) => {
        const n = el('div', { clase: `agenda-fila${i.evento ? ' evento' : ''}${esHecha(i) ? ' hecha' : ''}${esAtrasada(i) ? ' atrasada' : ''}`, tabindex: 0, role: 'button' },
          el('span', { clase: 'h' }, i.evento ? (i.hora ? horaRango(i.dato as Evento) : 'todo el día') : (i.dato.proyecto ?? 'tarea')), el('span', { clase: 't' }, i.texto));
        n.addEventListener('dblclick', () => abrir(i));
        n.addEventListener('keydown', (e) => e.key === 'Enter' && abrir(i));
        n.addEventListener('contextmenu', (e) => (e.preventDefault(), menu(menuDe(i), { x: e.clientX, y: e.clientY })));
        return n;
      }),
      el('div', { style: 'margin-top:12px;display:flex;gap:8px' },
        boton('Nuevo evento', { tipo: 'secundario', alPulsar: () => editarElemento({ clase: 'evento', clases: ['evento', 'tarea'], fecha: elegido }) }),
        boton('Nueva tarea', { alPulsar: () => editarElemento({ clase: 'tarea', clases: ['tarea', 'evento'], fecha: elegido }) })));
    ctx.panel(panel, 'agenda');
    ctx.seleccion(mayuscula(fechaLarga(elegido)));
  }
  function elegir(dia: string) {
    elegido = dia;
    zona.querySelectorAll('.cal-dia.elegido').forEach((x) => x.classList.remove('elegido'));
    zona.querySelector(`[data-dia="${dia}"]`)?.classList.add('elegido');
    history.replaceState(null, '', `${ruta(f)}&d=${dia}`);
    pintarAgendaDia();
  }

  // ---------- arrastrar ----------
  async function soltar(dia: string) {
    const i = arrastrando;
    arrastrando = null;
    if (!i || i.dia === dia) return;
    try {
      await patch(`/api/elementos/${i.id}`, { fecha: dia });
      aviso(`${i.evento ? 'Evento' : 'Tarea'} movido al ${fechaLarga(dia)}.`);
    } catch (e: any) {
      aviso(e.message, 'error');
    }
  }
  function zonaDia(n: HTMLElement, dia: string) {
    n.dataset.dia = dia;
    n.addEventListener('dragover', (e) => {
      if (!arrastrando) return;
      e.preventDefault();
      n.classList.add('destino');
    });
    n.addEventListener('dragleave', () => n.classList.remove('destino'));
    n.addEventListener('drop', (e) => (e.preventDefault(), n.classList.remove('destino'), soltar(dia)));
    n.addEventListener('click', () => elegir(dia));
    n.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).closest('.cal-item')) return;
      editarElemento({ clase: 'evento', clases: ['evento', 'tarea'], fecha: dia });
    });
  }
  function item(i: Item) {
    const n = el('div', {
      clase: `cal-item${i.evento ? ' evento' : ''}${esAtrasada(i) ? ' atrasada' : ''}${esHecha(i) ? ' hecha' : ''}`,
      draggable: 'true', title: `${i.hora ? i.hora + ' ' : ''}${i.texto}${i.dato.proyecto ? ` · ${i.dato.proyecto}` : ''}`,
    }, i.dato.proyecto ? el('span', { clase: `punto ${colorDe(i.dato.color)}` }) : null, i.hora ? `${i.hora} ` : '', i.texto);
    n.addEventListener('dragstart', (e) => {
      arrastrando = i;
      e.dataTransfer?.setData('application/x-organizador', i.id);
    });
    // un aviso en directo durante el arrastre redibujaría el calendario bajo el ratón: se espera a soltar
    n.addEventListener('dragend', () => setTimeout(() => {
      arrastrando = null;
      if (recargaPendiente) {
        recargaPendiente = false;
        cargar();
      }
    }));
    n.addEventListener('dblclick', (e) => (e.stopPropagation(), abrir(i)));
    n.addEventListener('contextmenu', (e) => (e.preventDefault(), e.stopPropagation(), elegir(i.dia), menu(menuDe(i), { x: e.clientX, y: e.clientY })));
    return n;
  }

  // ---------- vistas ----------
  function mes(): HTMLElement[] {
    const h = hoy();
    const mesActual = f.slice(0, 7);
    const rejilla = el('div', { clase: 'cal-rejilla', role: 'grid', 'aria-label': titulo });
    for (let i = 0; i < 42; i++) {
      const dia = sumarDias(desde, i);
      const items = porDia.get(dia) ?? [];
      const max = 3;
      const celda = el('div', { clase: `cal-dia${dia.slice(0, 7) !== mesActual ? ' fuera' : ''}${dia === h ? ' hoy' : ''}${dia === elegido ? ' elegido' : ''}`, role: 'gridcell', 'aria-label': fechaLarga(dia) },
        el('div', { clase: 'num' }, el('span', null, aFecha(dia).getDate())),
        items.slice(0, max).map(item),
        items.length > max ? el('button', { type: 'button', clase: 'cal-mas', on: { click: (e: Event) => (e.stopPropagation(), elegir(dia)) } }, `y ${items.length - max} más`) : null);
      zonaDia(celda, dia);
      rejilla.append(celda);
    }
    return [el('div', { clase: 'cal-dias' }, Array.from({ length: 7 }, (_, i) => el('span', null, nombreDia(sumarDias(desde, i), 'short').replace('.', '')))), rejilla];
  }
  function semana(): HTMLElement[] {
    const h = hoy();
    return [el('div', { clase: 'cal-semana' }, Array.from({ length: 7 }, (_, i) => {
      const dia = sumarDias(desde, i);
      const col = el('div', { clase: `cal-dia${dia === h ? ' hoy' : ''}${dia === elegido ? ' elegido' : ''}` },
        el('div', { clase: 'num' }, el('span', null, aFecha(dia).getDate()), el('span', { clase: 'dia-nombre' }, nombreDia(dia, 'short').replace('.', ''))),
        (porDia.get(dia) ?? []).map(item));
      zonaDia(col, dia);
      return col;
    }))];
  }
  function agenda(): HTMLElement[] {
    const dias = [...porDia.keys()].sort();
    if (!dias.length) return [vacioLista('Nada en los próximos 30 días', 'Pulsa «Nuevo evento» a la derecha o haz doble clic en un día del mes para apuntar.')];
    const h = hoy();
    return [el('div', { clase: 'desplaza' }, dias.map((dia) => [
      el('div', { clase: `dia-cab${dia === h ? ' hoy' : ''}` }, mayuscula(fechaLarga(dia))),
      (porDia.get(dia) ?? []).map((i) => {
        const n = el('div', { clase: `fila ${i.evento ? 'evento' : (i.dato as Tarea).estado}${esAtrasada(i) ? ' atrasada' : ''}`, tabindex: 0 },
          el('span', { clase: 'col-fecha', style: 'width:92px;text-align:left' }, i.evento ? (i.hora ? horaRango(i.dato as Evento) : 'todo el día') : 'tarea'),
          el('span', { clase: 'col-titulo' }, i.texto),
          el('span', { clase: 'col-proyecto' }, i.dato.proyecto ? [el('span', { clase: `punto ${colorDe(i.dato.color)}` }), el('span', null, i.dato.proyecto)] : null));
        n.addEventListener('click', () => elegir(dia));
        n.addEventListener('dblclick', () => abrir(i));
        n.addEventListener('contextmenu', (e) => (e.preventDefault(), menu(menuDe(i), { x: e.clientX, y: e.clientY })));
        return n;
      }),
    ]))];
  }

  async function cargar() {
    if (arrastrando) return void (recargaPendiente = true);
    try {
      const [{ eventos }, { tareas }] = await Promise.all([
        get<{ eventos: Evento[] }>(`/api/eventos?desde=${desde}&hasta=${hasta}`),
        get<{ tareas: Tarea[] }>(`/api/tareas?desde=${desde}&hasta=${hasta}`),
      ]);
      porDia = new Map();
      const meter = (i: Item) => porDia.set(i.dia, [...(porDia.get(i.dia) ?? []), i]);
      for (const e of eventos) meter({ id: e.id, dia: e.inicio.slice(0, 10), hora: horaDe(e.inicio), texto: e.titulo, evento: true, dato: e });
      for (const t of tareas) if (vista !== 'agenda' || t.estado !== 'hecha') meter({ id: t.id, dia: t.fecha!, hora: '', texto: t.texto, evento: false, dato: t });
      // primero los eventos por hora (los de todo el día delante), después las tareas
      for (const l of porDia.values()) l.sort((a, b) => Number(!a.evento) - Number(!b.evento) || a.hora.localeCompare(b.hora));
      zona.replaceChildren(...(vista === 'mes' ? mes() : vista === 'semana' ? semana() : agenda()));
      pintarAgendaDia();
    } catch (e: any) {
      zona.replaceChildren(errorCarga(e.message, cargar));
    }
  }
  cargar();

  return {
    recargar: cargar,
    nuevaTarea: () => editarElemento({ clase: 'tarea', clases: ['tarea', 'evento'], fecha: elegido }),
    teclas: (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, .chat')) return false;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 't') return (e.preventDefault(), navegar(ruta(hoy())), true);
      const pasos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: vista === 'mes' ? -7 : -1, ArrowDown: vista === 'mes' ? 7 : 1 };
      if (!ctrl && e.key in pasos) {
        e.preventDefault();
        const nuevo = sumarDias(elegido, pasos[e.key]);
        if (nuevo < desde || nuevo > hasta) navegar(`${ruta(nuevo)}&d=${nuevo}`);
        else elegir(nuevo);
        return true;
      }
      if (e.key === 'Enter') return (editarElemento({ clase: 'evento', clases: ['evento', 'tarea'], fecha: elegido }), true);
      return false;
    },
  };
}

function semanaTexto(desde: string) {
  const a = aFecha(desde);
  const b = aFecha(sumarDias(desde, 6));
  const mesA = a.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  const mesB = b.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  return `${a.getDate()}${mesA !== mesB ? ' ' + mesA : ''} – ${b.getDate()} ${mesB} ${b.getFullYear()}`;
}
