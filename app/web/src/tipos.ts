// Datos que devuelve la API

export type EstadoTarea = 'pendiente' | 'en_curso' | 'hecha';
export type EstadoProyecto = 'activo' | 'parado' | 'cerrado';
export type Origen = 'persona' | 'chat' | 'agente';

export interface Proyecto {
  id: string;
  nombre: string;
  alias: string[];
  color: string;
  estado: EstadoProyecto;
  planner: string;
  pendientes?: number;
  atrasadas?: number;
}

interface Base {
  id: string;
  proyecto_id: string | null;
  proyecto: string | null;
  color: string;
  tipo: string;
  origen: Origen;
  visto: number;
  creado: string;
  actualizado: string;
}
export interface Tarea extends Base {
  clase?: 'tarea';
  texto: string;
  estado: EstadoTarea;
  fecha: string | null;
  hecha_en: string | null;
  notas: string;
}
export interface Evento extends Base {
  clase?: 'evento';
  titulo: string;
  inicio: string;
  fin: string | null;
  todo_dia: number;
  aviso_min: number | null;
}
export interface Nota extends Base {
  clase?: 'nota';
  texto: string;
}
export type Elemento = (Tarea & { clase: 'tarea' }) | (Evento & { clase: 'evento' }) | (Nota & { clase: 'nota' });

export interface Apunte {
  tipo: string;
  base?: string;
  texto: string;
  proyecto?: string;
  fecha?: string;
  hora?: string;
  hora_fin?: string;
  aviso_min?: number;
}
export type Accion = 'apuntar' | 'cambiar' | 'borrar' | 'crear_proyecto' | 'crear_tipo' | 'lienzo';
export interface Propuesta {
  id: string;
  lote: string;
  origen: 'chat' | 'bandeja';
  bandeja_id: string | null;
  accion: Accion;
  datos: any;
  estado: 'pendiente' | 'confirmada' | 'descartada';
  creado: string;
}
export interface ApunteBandeja {
  id: string;
  texto: string;
  estado: 'nueva' | 'cogida' | 'propuesta' | 'hecha';
  respuesta: string;
  creado: string;
  propuestas?: Propuesta[];
}
export interface Tipo {
  id: string;
  nombre: string;
  base: string;
  ejemplo: string;
  descripcion: string;
  fijo: number;
}
export interface Dispositivo {
  id: string;
  nombre: string;
  creado: string;
  ultimo_uso: string | null;
  anulado: string | null;
}
export interface Hoy {
  fecha: string;
  dia: string;
  tareasHoy: Tarea[];
  enCurso: Tarea[];
  atrasadas: Tarea[];
  hechasHoy: Tarea[];
  eventosHoy: Evento[];
  proximos: Evento[];
  novedades: Elemento[];
  bandeja: ApunteBandeja[];
}
export interface AjustesAvisos {
  hora_manana: string;
  resumen_activo: boolean;
  resumen_hora: string;
  aviso_evento_min: number;
}
