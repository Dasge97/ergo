// Llamadas a la API del servidor y avisos en directo por WebSocket.

export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string) {
    super(mensaje);
  }
}

let alSalir: () => void = () => {};
export const cuandoCaduque = (fn: () => void) => (alSalir = fn);

export async function api<T = any>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(ruta, {
      method: metodo,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-organizador': '1' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Comprueba la red y vuelve a intentarlo.');
  }
  let datos: any = null;
  try {
    datos = await r.json();
  } catch {
    /* sin cuerpo */
  }
  if (r.status === 401 && ruta !== '/api/entrar') {
    alSalir();
    throw new ErrorApi(401, 'Tu sesión ha caducado. Vuelve a entrar.');
  }
  if (!r.ok) throw new ErrorApi(r.status, primeraMayuscula(datos?.error ?? 'Algo ha fallado en el servidor. Vuelve a intentarlo.'));
  return datos as T;
}
const primeraMayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');

export const get = <T = any>(ruta: string) => api<T>('GET', ruta);
export const post = <T = any>(ruta: string, cuerpo?: unknown) => api<T>('POST', ruta, cuerpo ?? {});
export const patch = <T = any>(ruta: string, cuerpo: unknown) => api<T>('PATCH', ruta, cuerpo);
export const put = <T = any>(ruta: string, cuerpo: unknown) => api<T>('PUT', ruta, cuerpo);
export const borrar = <T = any>(ruta: string) => api<T>('DELETE', ruta);

// ---------- avisos en directo ----------
export interface EventoVivo {
  t: 'cambio' | 'propuestas' | 'bandeja' | 'lienzo';
  lote?: string;
  dispositivo?: string;
  contexto?: boolean;
  // t: 'lienzo': qué lienzo cambia y sus eventos (los aplica la vista del lienzo)
  lienzo?: string;
  eventos?: any[];
}
const oyentes = new Set<(e: EventoVivo) => void>();
export const escuchar = (fn: (e: EventoVivo) => void) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};

let ws: WebSocket | null = null;
export let conectado = false;
const oyentesConexion = new Set<(c: boolean) => void>();
export const alCambiarConexion = (fn: (c: boolean) => void) => {
  oyentesConexion.add(fn);
  return () => oyentesConexion.delete(fn);
};
const ponerConexion = (c: boolean) => {
  conectado = c;
  for (const fn of oyentesConexion) fn(c);
};
let espera = 1000;
export function conectarVivo() {
  if (ws) return;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  ws = new WebSocket(url);
  ws.onopen = () => {
    espera = 1000;
    ponerConexion(true);
  };
  ws.onmessage = (m) => {
    try {
      const e = JSON.parse(m.data) as EventoVivo;
      for (const fn of oyentes) fn(e);
    } catch {
      /* mensaje no válido */
    }
  };
  ws.onclose = () => {
    ws = null;
    ponerConexion(false);
    setTimeout(conectarVivo, espera);
    espera = Math.min(espera * 2, 30_000);
  };
}
