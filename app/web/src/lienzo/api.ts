// Datos y llamadas de los lienzos (adaptado del planner). Las llamadas pasan por la API de Ergo.
import { api as pedir, ErrorApi } from '../api';

export type Tipo = 'titulo' | 'texto' | 'lista' | 'imagen' | 'conjunto' | 'punto';
export type Color = 'gris' | 'rojo' | 'naranja' | 'amarillo' | 'verde' | 'turquesa' | 'azul' | 'morado' | 'rosa';
export type Linea = 'continua' | 'discontinua' | 'puntos';
export interface Ancla {
  id: string;
  lado: 'n' | 's' | 'e' | 'o';
  t: number;
}
export interface EstiloElemento {
  fondo?: Color | 'blanco' | 'ninguno';
  borde?: Color | 'ninguno';
  grosor?: 0 | 1 | 2 | 4;
  linea?: Linea;
  color?: Color;
  letra?: 'sans' | 'serif' | 'mono' | 'mano';
  tamano?: 'p' | 'm' | 'g' | 'xg';
  alinear?: 'izq' | 'centro' | 'der';
}
export interface EstiloConexion {
  color?: Color;
  grosor?: 1 | 2 | 3 | 5;
  linea?: Linea;
  forma?: 'recta' | 'curva' | 'angulo';
  puntas?: 'ninguna' | 'fin' | 'ambas';
}
export interface EstiloLienzo {
  fondo?: Color | 'blanco';
  patron?: 'puntos' | 'cuadricula' | 'liso';
}
export interface Datos {
  texto?: string;
  items?: string[];
  nombre?: string;
  archivo?: string;
  pie?: string;
  enlace?: string;
  plegado?: boolean;
  ancla?: Ancla | null;
}
export interface Elemento {
  id: string;
  lienzo: string;
  tipo: Tipo;
  padre: string | null;
  // id del proyecto si es su tarjeta
  proyecto: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  datos: Datos;
  estilo: EstiloElemento;
  z: number;
}
export interface Conexion {
  id: string;
  lienzo: string;
  desde: string;
  hasta: string;
  texto: string;
  flecha: boolean;
  estilo: EstiloConexion;
}
export interface Lienzo {
  id: string;
  nombre: string;
  creado: string;
  actualizado: string;
  elementos?: number;
  novedades?: number;
  estilo?: EstiloLienzo;
}
export interface Copia {
  archivo: string;
  fecha: string;
  elementos: number;
  antes: boolean;
}
export interface Tarjeta {
  id: string;
  lienzo_id: string;
  proyecto_id: string;
  lienzo: string;
  proyecto: string;
}
// Lo que enseña una tarjeta: tareas abiertas y próximo evento de su proyecto
export interface ResumenProyecto {
  pendientes: number;
  atrasadas: number;
  tareas: { id: string; texto: string; fecha: string | null; estado: string }[];
  proximo: { id: string; titulo: string; inicio: string } | null;
}
export interface Novedad {
  id: string;
  lienzo: string;
  resumen: string;
  creado: string;
  ids: string[];
}
export type Evento =
  | { t: 'el'; el: Elemento }
  | { t: 'del'; id: string }
  | { t: 'cx'; cx: Conexion }
  | { t: 'delcx'; id: string }
  | { t: 'lienzo'; lienzo: Lienzo }
  | { t: 'recargar' };

export interface Cambio<T = unknown> {
  eventos: Evento[];
  resultado: T;
}
// Cambios de un elemento: en `estilo`, un valor null quita esa propiedad
export type CambioElemento = Partial<Omit<Elemento, 'estilo' | 'datos'>> & {
  datos?: Datos;
  estilo?: Record<string, string | number | null>;
};
// La sesión caducada ya la atiende la API de Ergo (vuelve a la pantalla de entrar)
export const esSesion = (e: unknown) => e instanceof ErrorApi && e.estado === 401;

const L = (id: string) => `/api/lienzos/${encodeURIComponent(id)}`;

export const api = {
  lienzos: () => pedir<{ lienzos: Lienzo[] }>('GET', '/api/lienzos'),
  crearLienzo: (nombre: string) => pedir<{ lienzo: Lienzo }>('POST', '/api/lienzos', { nombre }),
  renombrarLienzo: (id: string, nombre: string) => pedir<{ lienzo: Lienzo }>('PATCH', L(id), { nombre }),
  estiloLienzo: (id: string, estilo: Partial<Record<keyof EstiloLienzo, string | null>>) => pedir<{ lienzo: Lienzo }>('PATCH', L(id), { estilo }),
  borrarLienzo: (id: string) => pedir('DELETE', L(id)),
  tarjetas: () => pedir<{ tarjetas: Tarjeta[] }>('GET', '/api/lienzos/tarjetas'),
  copias: (id: string) => pedir<{ copias: Copia[] }>('GET', `${L(id)}/copias`),
  recuperar: (id: string, archivo: string) => pedir<{ elementos: number }>('POST', `${L(id)}/recuperar`, { archivo }),
  lienzo: (id: string) => pedir<{ lienzo: Lienzo; elementos: Elemento[]; conexiones: Conexion[] }>('GET', L(id)),
  resumen: (id: string) => pedir<{ proyectos: Record<string, ResumenProyecto> }>('GET', `${L(id)}/resumen`),
  novedades: (id: string) => pedir<{ novedades: Novedad[] }>('GET', `${L(id)}/novedades`),
  novedadesVistas: (id: string) => pedir('POST', `${L(id)}/novedades/vistas`, {}),
  novedadVista: (id: string) => pedir('POST', `/api/novedades-lienzo/${id}/vista`, {}),
  deshacerNovedad: (id: string) => pedir<Cambio>('POST', `/api/novedades-lienzo/${id}/deshacer`, {}),

  crear: (lid: string, d: Partial<Elemento>) => pedir<Cambio<Elemento>>('POST', `${L(lid)}/elementos`, d),
  cambiar: (lid: string, id: string, d: CambioElemento) => pedir<Cambio<Elemento>>('PATCH', `${L(lid)}/elementos/${id}`, d),
  borrar: (lid: string, elementos: string[], conexiones: string[]) => pedir<Cambio>('POST', `${L(lid)}/borrar`, { elementos, conexiones }),
  conectar: (lid: string, desde: string, hasta: string) => pedir<Cambio<Conexion>>('POST', `${L(lid)}/conexiones`, { desde, hasta }),
  cambiarConexion: (lid: string, id: string, d: { texto?: string; estilo?: Record<string, unknown> }) =>
    pedir<Cambio<Conexion>>('PATCH', `${L(lid)}/conexiones/${id}`, d),
  unir: (lid: string, desde: string[]) => pedir<Cambio<Elemento>>('POST', `${L(lid)}/unir`, { desde }),
  agrupar: (lid: string, ids: string[], nombre: string) => pedir<Cambio<Elemento>>('POST', `${L(lid)}/agrupar`, { ids, nombre }),
  sincronizar: (lid: string, d: unknown) => pedir<Cambio>('POST', `${L(lid)}/sincronizar`, d),

  async subirImagen(lid: string, archivo: File, donde: { padre?: string | null; x?: number; y?: number }) {
    const q = new URLSearchParams();
    if (donde.padre) q.set('padre', donde.padre);
    if (donde.x !== undefined) q.set('x', String(Math.round(donde.x)));
    if (donde.y !== undefined) q.set('y', String(Math.round(donde.y)));
    let r: Response;
    try {
      r = await fetch(`${L(lid)}/imagenes?${q}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': archivo.type, 'x-organizador': '1' },
        body: archivo,
      });
    } catch {
      throw new Error('No hay conexión con el servidor. Comprueba la red y vuelve a intentarlo.');
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? `${j.error.charAt(0).toUpperCase()}${j.error.slice(1)}.` : 'No se ha podido subir la imagen.');
    return j as Cambio<Elemento>;
  },
};
