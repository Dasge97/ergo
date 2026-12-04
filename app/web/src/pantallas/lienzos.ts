// Pantalla Lienzos: el lienzo infinito (lienzo/vista.ts) con su barra en la fila de las pestañas.
// En la barra lateral están los lienzos para cambiar de uno a otro. En el panel derecho, lo que han hecho en este
// lienzo las sesiones de Claude de fuera de Ergo (novedades), con «Ver», «Vale» y «Deshacer».
import '../lienzo/lienzo.css';
import { el, menu, aviso, botonIcono, separadorBarra, rotular, confirmar, pedirTexto, boton, vaciar } from '../ui';
import { estado, cargarComunes } from '../estado';
import { editarProyecto } from '../dialogos';
import { haceTiempo } from '../fechas';
import { navegar, soloContenido, type Contexto, type Pantalla } from '../marco';
import { VistaLienzo } from '../lienzo/vista';
import { api, type Novedad, type Tarjeta } from '../lienzo/api';

const ULTIMO = 'lienzo-ultimo';

// Crea un lienzo nuevo y lo abre
export async function nuevoLienzo() {
  const nombre = await pedirTexto('Lienzo nuevo', 'Nombre del lienzo', '', 'Crear lienzo');
  if (!nombre) return;
  try {
    const { lienzo } = await api.crearLienzo(nombre);
    await cargarComunes();
    navegar(`/lienzos/${lienzo.id}`);
  } catch (e: any) {
    aviso(e.message, 'error');
  }
}

export async function borrarLienzo(id: string, nombre: string) {
  const si = await confirmar(`¿Borrar el lienzo «${nombre}»?`, 'Se borra con todo lo que tiene dentro. Los proyectos de sus tarjetas no se borran: siguen en Ergo, sin tarjeta.', 'Borrar lienzo');
  if (!si) return;
  try {
    await api.borrarLienzo(id);
    if (localStorage.getItem(ULTIMO) === id) localStorage.removeItem(ULTIMO);
    await cargarComunes();
    aviso('Lienzo borrado.');
    if (location.pathname.startsWith(`/lienzos/${id}`)) navegar('/lienzos', { reemplazar: true });
  } catch (e: any) {
    aviso(e.message, 'error');
  }
}

export function pantallaLienzos(ctx: Contexto, id?: string): Pantalla {
  // sin lienzo en la dirección: el último abierto o el primero
  if (!id) {
    const ultimo = localStorage.getItem(ULTIMO);
    const elegido = estado.lienzos.find((l) => l.id === ultimo) ?? estado.lienzos[0];
    if (elegido) {
      queueMicrotask(() => navegar(`/lienzos/${elegido.id}`, { reemplazar: true }));
      return {};
    }
    ctx.titulo('Lienzos');
    ctx.herramientas.append(botonIcono('mas', 'Lienzo nuevo', { alPulsar: nuevoLienzo }));
    ctx.contenido.append(el('div', { clase: 'lz-vacio' }, el('div', { clase: 'caja' },
      el('h2', null, 'Todavía no hay lienzos'),
      el('p', null, 'Un lienzo es una pizarra infinita para pensar y ordenar. Pon en él las tarjetas de tus proyectos, que enseñan sus tareas, y alrededor lo que quieras: textos, listas, cajas y flechas.'),
      boton('Crear un lienzo', { tipo: 'principal', grande: true, alPulsar: nuevoLienzo }))));
    return {};
  }
  const lid: string = id;
  localStorage.setItem(ULTIMO, lid);

  // ---------- barra de la pantalla ----------
  const botones: Record<string, HTMLButtonElement> = {};
  const herr = (h: string, icono: string, titulo: string, atajo?: string) => {
    const b = botonIcono(icono, titulo, { atajo, alPulsar: () => vista.herramienta(h) });
    botones[h] = b;
    return b;
  };
  const tarjeta = botonIcono('tarjeta', 'Tarjeta de un proyecto');
  tarjeta.addEventListener('click', () => void menuTarjeta());
  const novedades = botonIcono('agente', 'Cambios del agente');
  novedades.classList.add('oculto');
  novedades.addEventListener('click', () => pintarPanel(true));
  const indice = botonIcono('buscar', 'Índice del lienzo', { atajo: 'Ctrl+F', alPulsar: () => vista.accion('indice') });
  const solo = botonIcono('maximizar', 'Ver solo el lienzo: esconde o vuelve a poner los paneles', { atajo: 'Ctrl+Mayús+F', alPulsar: soloContenido });
  botones.indice = indice;
  const mas = botonIcono('abajo', 'Más opciones del lienzo');
  mas.addEventListener('click', () => menu([
    { texto: 'Cambiar el nombre…', fn: () => vista.renombrar() },
    { texto: 'Fondo del lienzo…', fn: () => vista.accion('fondo') },
    { texto: 'Versiones guardadas…', fn: () => vista.versiones() },
    '-',
    { texto: 'Lienzo nuevo…', fn: nuevoLienzo },
    { texto: 'Borrar este lienzo…', peligro: true, fn: () => borrarLienzo(id, vista.nombreLienzo) },
  ], mas));
  ctx.herramientas.append(
    tarjeta,
    herr('titulo', 'titulo', 'Título'),
    herr('texto', 'texto', 'Texto'),
    herr('lista', 'lista', 'Lista'),
    herr('conjunto', 'conjunto', 'Caja'),
    herr('imagen', 'imagen', 'Imagen'),
    herr('punto', 'punto', 'Punto'),
    separadorBarra(),
    herr('flecha', 'flecha', 'Flecha'),
    herr('unir', 'unir', 'Unir en un punto'),
    herr('seleccionar', 'seleccionar', 'Elegir varios'),
    separadorBarra(),
    herr('borrar', 'papelera', 'Borrar', 'Supr'),
    herr('deshacer', 'deshacer', 'Deshacer', 'Ctrl+Z'),
    herr('rehacer', 'rehacer', 'Rehacer', 'Ctrl+Y'),
    separadorBarra(),
    novedades,
    indice,
    solo,
    mas,
  );

  // ---------- la vista ----------
  const zona = el('div', { style: 'flex:1;min-height:0;display:flex' });
  ctx.contenido.append(zona);
  const vista = new VistaLienzo(zona, id, {
    botones,
    alCambiarNombre: (n) => ctx.titulo(n),
    abrirProyecto: (pid) => navegar(`/proyectos/${pid}`),
    editarProyecto: (pid) => {
      const p = estado.proyectos.find((x) => x.id === pid);
      if (p) editarProyecto(p);
    },
    irALienzo: (lid) => navegar(`/lienzos/${lid}`),
    alCambiarSeleccion: (t) => ctx.seleccion(t),
  }, ctx.url.searchParams.get('ver'));

  // ---------- tarjetas de proyecto ----------
  async function menuTarjeta() {
    let tarjetas: Tarjeta[] = [];
    try {
      tarjetas = (await api.tarjetas()).tarjetas;
    } catch (e: any) {
      return aviso(e.message, 'error');
    }
    const donde = new Map(tarjetas.map((t) => [t.proyecto_id, t]));
    const proyectos = estado.proyectos.filter((p) => p.estado !== 'cerrado');
    if (!proyectos.length) return aviso('Todavía no hay proyectos. Crea uno y pon aquí su tarjeta.', 'info');
    menu(proyectos.map((p) => {
      const t = donde.get(p.id);
      if (!t) return { texto: p.nombre, fn: () => vista.crearTarjeta(p.id) };
      if (t.lienzo_id === id) return { texto: `${p.nombre} (ya está aquí)`, fn: () => vista.enfocarElemento(t.id) };
      return { texto: `${p.nombre} (en «${t.lienzo}»)`, fn: () => navegar(`/lienzos/${t.lienzo_id}?ver=${t.id}`) };
    }), tarjeta);
  }

  // ---------- novedades: lo que han hecho las sesiones de Claude de fuera ----------
  let lista: Novedad[] = [];
  let panelAbierto = false;
  async function cargarNovedades() {
    try {
      lista = (await api.novedades(lid)).novedades;
    } catch {
      return;
    }
    vista.ponerNovedades(lista.flatMap((n) => n.ids));
    novedades.classList.toggle('oculto', !lista.length);
    rotular(novedades, lista.length ? `Cambios del agente sin revisar (${lista.length})` : 'Cambios del agente');
    pintarPanel(panelAbierto || lista.length > 0);
  }
  function pintarPanel(abrir: boolean) {
    panelAbierto = abrir && lista.length > 0;
    if (!panelAbierto) return ctx.panel(null);
    // lista compacta, como un panel de escritorio: una fila por cambio, con sus acciones en iconos
    const cuerpo = el('div', { clase: 'novedades-lienzo' },
      el('div', { clase: 'cabecera-panel', title: 'Lo ha hecho una sesión de Claude fuera de Ergo. Lo nuevo está marcado en el lienzo.' },
        'Cambios del agente',
        el('span', { clase: 'cuenta' }, String(lista.length)),
        el('span', { clase: 'derecha' }, botonIcono('doble-check', 'Marcar todo como revisado', { alPulsar: () => api.novedadesVistas(lid) }))),
      lista.map((n) => {
        const fila = el('div', { clase: 'nov', title: n.resumen },
          el('div', { clase: 'txt' },
            el('span', { clase: 'r' }, n.resumen),
            el('span', { clase: 'c' }, haceTiempo(n.creado))),
          el('div', { clase: 'b' },
            n.ids.length ? botonIcono('ojo', 'Ver en el lienzo', { alPulsar: () => vista.enfocarVarios(n.ids) }) : null,
            botonIcono('check', 'Revisado', { alPulsar: () => api.novedadVista(n.id) }),
            botonIcono('deshacer', 'Deshacer este cambio', {
              alPulsar: async () => {
                if (!(await confirmar('¿Deshacer este cambio?', 'Lo que tocó el agente vuelve a estar como antes. Si después lo has cambiado tú, también se pierde ese cambio.', 'Deshacer'))) return;
                await api.deshacerNovedad(n.id);
                aviso('Deshecho.');
              },
            })));
        if (n.ids.length) fila.addEventListener('dblclick', () => vista.enfocarVarios(n.ids));
        return fila;
      }));
    ctx.panel(cuerpo);
  }
  cargarNovedades();

  return {
    teclas: (e) => vista.tecla(e),
    // el marco la llama cuando cambia algo fuera del lienzo (tareas, proyectos, novedades)
    recargar: () => void cargarNovedades(),
    destruir: () => {
      vista.destruir();
      vaciar(zona);
    },
  };
}
