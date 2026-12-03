// Datos que usan varias pantallas: proyectos y tipos. Se recargan cuando el servidor avisa de un cambio.
import { get } from './api';
import type { Proyecto, Tipo } from './tipos';
import type { Lienzo } from './lienzo/api';

export const estado = {
  proyectos: [] as Proyecto[],
  tipos: [] as Tipo[],
  lienzos: [] as Lienzo[],
};

export async function cargarComunes() {
  const [p, t, l] = await Promise.all([
    get<{ proyectos: Proyecto[] }>('/api/proyectos'),
    get<{ tipos: Tipo[] }>('/api/tipos'),
    get<{ lienzos: Lienzo[] }>('/api/lienzos'),
  ]);
  estado.proyectos = p.proyectos;
  estado.tipos = t.tipos;
  estado.lienzos = l.lienzos;
}

export const proyectoPorId = (id: string | null) => estado.proyectos.find((p) => p.id === id) ?? null;
export const proyectosAbiertos = () => estado.proyectos.filter((p) => p.estado !== 'cerrado');
export const opcionesProyecto = (vacio = 'Sin proyecto'): [string, string][] => [
  ['', vacio],
  ...proyectosAbiertos().map((p) => [p.nombre, p.nombre] as [string, string]),
];
