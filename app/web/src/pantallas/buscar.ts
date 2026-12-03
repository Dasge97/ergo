// Resultados de buscar en todo, agrupados por clase. El elegido se ve y se cambia a la derecha.
import { aviso, esqueleto, errorCarga, vacioLista } from '../ui';
import { get } from '../api';
import { crearLista, filaTarea, filaEvento, filaNota, type FilaLista } from '../lista';
import { inspectorTarea, inspectorEvento, inspectorNota, inspectorVacio } from '../inspector';
import { alternarHecha, borrarElemento, copiarTexto, menuTarea, menuEvento, menuNota, cambiarFecha } from '../acciones';
import { pedirDia } from '../dialogos';
import { navegar, type Contexto, type Pantalla } from '../marco';
import type { Tarea, Evento, Nota, Proyecto } from '../tipos';

export function pantallaBuscar(ctx: Contexto): Pantalla {
  const q = ctx.url.searchParams.get('q') ?? '';
  const porId = new Map<string, any>();
  const lista = crearLista({
    alSeleccionar: (f) => {
      const x = f ? porId.get(f.id) : null;
      ctx.seleccion(f ? `${lista.posicion()} de ${lista.total()}` : `${lista.total()} resultados`);
      if (x?.clase === 'proyecto' || !x) return ctx.panel(inspectorVacio('Selecciona un resultado para ver sus detalles.'), 'detalle');
      ctx.panel(x.clase === 'tarea' ? inspectorTarea(x) : x.clase === 'evento' ? inspectorEvento(x) : inspectorNota(x), 'detalle');
    },
    alAbrir: (f) => {
      const x = porId.get(f.id);
      if (x?.clase === 'proyecto') navegar(`/proyectos/${x.id}`);
    },
    menuDe: (f) => {
      const x = porId.get(f.id);
      if (!x) return [];
      if (x.clase === 'proyecto') return [{ texto: 'Abrir proyecto', fn: () => navegar(`/proyectos/${x.id}`) }];
      if (x.clase === 'tarea') return menuTarea(x, () => pedirDia('Cambiar la fecha', x.fecha, (d) => cambiarFecha(x.id, d)));
      if (x.clase === 'evento') return menuEvento(x, () => pedirDia('Cambiar el día', x.inicio.slice(0, 10), (d) => cambiarFecha(x.id, d)));
      return menuNota(x);
    },
    acciones: {
      hecha: (f) => porId.get(f.id)?.clase === 'tarea' && alternarHecha(porId.get(f.id)).catch((e) => aviso(e.message, 'error')),
      borrar: (f) => {
        const x = porId.get(f.id);
        if (x && x.clase !== 'proyecto') borrarElemento(x.id, x.texto ?? x.titulo).catch((e) => aviso(e.message, 'error'));
      },
      copiar: (f) => copiarTexto(f.titulo),
    },
    vacio: vacioLista('Sin resultados', `No hay nada con «${q}». Prueba con otra palabra o con menos letras.`),
  });
  ctx.herramientas.classList.add('oculto');
  ctx.contenido.append(lista.cabecera, lista.raiz);
  ctx.titulo(q ? `Buscar: ${q}` : 'Buscar');
  ctx.panel(inspectorVacio('Selecciona un resultado para ver sus detalles.'), 'detalle');
  lista.raiz.append(esqueleto(6));

  async function cargar() {
    if (!q.trim()) return lista.pintar([]);
    try {
      const { resultados } = await get<{ resultados: any[] }>(`/api/buscar?q=${encodeURIComponent(q)}`);
      porId.clear();
      const de = (c: string) => resultados.filter((r) => r.clase === c);
      const con = (x: any, f: FilaLista) => (porId.set(x.id, x), f);
      lista.pintar([
        { clave: 'b-proyectos', titulo: 'Proyectos', filas: de('proyecto').map((p: Proyecto) => con(p, { id: p.id, marca: 'circulo', clase: 'pendiente', titulo: p.nombre, proyectoTexto: p.alias.join(', '), estado: p.estado })) },
        { clave: 'b-tareas', titulo: 'Tareas', filas: de('tarea').map((t: Tarea) => con(t, filaTarea(t))) },
        { clave: 'b-eventos', titulo: 'Eventos', filas: de('evento').map((e: Evento) => con(e, filaEvento(e, { conDia: true }))) },
        { clave: 'b-notas', titulo: 'Notas e ideas', filas: de('nota').map((n: Nota) => con(n, filaNota(n))) },
      ]);
      ctx.seleccion(`${resultados.length} resultados`);
    } catch (e: any) {
      lista.raiz.replaceChildren(errorCarga(e.message, cargar));
    }
  }
  cargar();
  return { recargar: cargar };
}
