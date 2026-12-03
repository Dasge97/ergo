// Acciones sobre tareas, eventos y notas, y sus menús de clic derecho.
import { patch, borrar as borrarApi } from './api';
import { aviso, confirmar, type EntradaMenu } from './ui';
import { estado } from './estado';
import { hoy, sumarDias, lunes } from './fechas';
import { editarElemento } from './dialogos';
import type { Tarea, Evento, Nota, EstadoTarea } from './tipos';

export async function cambiarEstado(t: Tarea, nuevo: EstadoTarea) {
  const antes = t.estado;
  await patch(`/api/elementos/${t.id}`, { estado: nuevo });
  if (nuevo === 'hecha') aviso('Tarea hecha.', 'ok', { texto: 'Deshacer', fn: () => patch(`/api/elementos/${t.id}`, { estado: antes }) });
}
export const alternarHecha = (t: Tarea) => cambiarEstado(t, t.estado === 'hecha' ? 'pendiente' : 'hecha');

export async function borrarElemento(id: string, nombre: string) {
  const que = id.startsWith('t_') ? 'la tarea' : id.startsWith('e_') ? 'el evento' : 'la nota';
  if (!(await confirmar(`¿Borrar ${que}?`, `«${nombre}» desaparece de todas las pantallas. No se puede deshacer.`, 'Borrar'))) return false;
  await borrarApi(`/api/elementos/${id}`);
  aviso('Borrado.');
  return true;
}

export async function copiarTexto(texto: string) {
  await navigator.clipboard.writeText(texto);
  aviso('Copiado.');
}

export async function cambiarFecha(id: string, fecha: string | null) {
  await patch(`/api/elementos/${id}`, { fecha });
}
export async function cambiarProyecto(id: string, proyecto: string | null) {
  await patch(`/api/elementos/${id}`, { proyecto });
}

const err = (p: Promise<unknown>) => p.catch((e) => aviso(e.message, 'error'));

// Fechas rápidas para el submenú «Cambiar fecha»
export function opcionesFecha(id: string, actual: string | null, pedir: () => void): EntradaMenu[] {
  const h = hoy();
  const proxLunes = sumarDias(lunes(h), 7);
  return [
    { texto: 'Hoy', marcada: actual === h, fn: () => err(cambiarFecha(id, h)) },
    { texto: 'Mañana', marcada: actual === sumarDias(h, 1), fn: () => err(cambiarFecha(id, sumarDias(h, 1))) },
    { texto: 'El lunes que viene', marcada: actual === proxLunes, fn: () => err(cambiarFecha(id, proxLunes)) },
    { texto: 'Dentro de una semana', fn: () => err(cambiarFecha(id, sumarDias(h, 7))) },
    '-',
    { texto: 'Elegir día…', fn: pedir },
    ...(actual && id.startsWith('t_') ? ['-' as const, { texto: 'Quitar la fecha', fn: () => err(cambiarFecha(id, null)) }] : []),
  ];
}
export function opcionesProyecto(id: string, actual: string | null): EntradaMenu[] {
  return [
    { texto: 'Sin proyecto', marcada: !actual, fn: () => err(cambiarProyecto(id, null)) },
    '-',
    ...estado.proyectos.filter((p) => p.estado !== 'cerrado').map((p) => ({ texto: p.nombre, marcada: p.nombre === actual, fn: () => err(cambiarProyecto(id, p.nombre)) })),
  ];
}

export function menuTarea(t: Tarea, alPedirFecha: () => void): EntradaMenu[] {
  return [
    t.estado === 'hecha'
      ? { texto: 'Marcar como pendiente', atajo: 'Ctrl+Intro', fn: () => err(cambiarEstado(t, 'pendiente')) }
      : { texto: 'Marcar como hecha', atajo: 'Ctrl+Intro', fn: () => err(cambiarEstado(t, 'hecha')) },
    t.estado === 'en_curso'
      ? { texto: 'Volver a pendiente', fn: () => err(cambiarEstado(t, 'pendiente')) }
      : { texto: 'Poner en curso', fn: () => err(cambiarEstado(t, 'en_curso')) },
    { texto: 'Cambiar fecha…', sub: () => opcionesFecha(t.id, t.fecha, alPedirFecha) },
    { texto: 'Cambiar de proyecto…', sub: () => opcionesProyecto(t.id, t.proyecto) },
    { texto: 'Editar…', atajo: 'F2', fn: () => editarElemento({ clase: 'tarea', dato: t }) },
    { texto: 'Copiar título', atajo: 'Ctrl+C', fn: () => err(copiarTexto(t.texto)) },
    '-',
    { texto: 'Borrar', atajo: 'Supr', peligro: true, fn: () => err(borrarElemento(t.id, t.texto)) },
  ];
}
export function menuEvento(e: Evento, alPedirFecha: () => void): EntradaMenu[] {
  return [
    { texto: 'Editar…', atajo: 'F2', fn: () => editarElemento({ clase: 'evento', dato: e }) },
    { texto: 'Cambiar día…', sub: () => opcionesFecha(e.id, e.inicio.slice(0, 10), alPedirFecha) },
    { texto: 'Cambiar de proyecto…', sub: () => opcionesProyecto(e.id, e.proyecto) },
    { texto: 'Copiar título', atajo: 'Ctrl+C', fn: () => err(copiarTexto(e.titulo)) },
    '-',
    { texto: 'Borrar', atajo: 'Supr', peligro: true, fn: () => err(borrarElemento(e.id, e.titulo)) },
  ];
}
export function menuNota(n: Nota): EntradaMenu[] {
  return [
    { texto: 'Editar…', atajo: 'F2', fn: () => editarElemento({ clase: 'nota', dato: n }) },
    { texto: n.tipo === 'idea' ? 'Pasar a nota' : 'Marcar como idea', fn: () => err(patch(`/api/elementos/${n.id}`, { tipo: n.tipo === 'idea' ? 'nota' : 'idea' })) },
    { texto: 'Cambiar de proyecto…', sub: () => opcionesProyecto(n.id, n.proyecto) },
    { texto: 'Copiar texto', atajo: 'Ctrl+C', fn: () => err(copiarTexto(n.texto)) },
    '-',
    { texto: 'Borrar', atajo: 'Supr', peligro: true, fn: () => err(borrarElemento(n.id, n.texto.slice(0, 60))) },
  ];
}
