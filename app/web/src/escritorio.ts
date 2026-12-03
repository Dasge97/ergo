// Lo que ofrece la aplicación de escritorio (preload de Electron). En el navegador no existe.

export type Modelo = 'haiku' | 'sonnet' | 'opus';
export type EventoChat =
  | { t: 'estado'; ocupado: boolean; modelo: Modelo; arrancado: boolean }
  | { t: 'usuario'; texto: string }
  | { t: 'texto'; delta: string }
  | { t: 'herramienta'; nombre: string }
  | { t: 'fin'; texto: string; turno: string; ms: number }
  | { t: 'error'; mensaje: string }
  | { t: 'reinicio'; motivo: string };

export interface MensajeChat {
  de: 'yo' | 'agente' | 'sistema' | 'error';
  texto: string;
  turno?: string;
}

export interface EstadoEscritorio {
  version: string;
  dispositivo: { id: string; nombre: string } | null;
  claude: { instalado: boolean; sesion: boolean; mensaje: string };
  mcp: boolean;
}

export interface EstadoActualizacion {
  version: string;
  descargada?: boolean;
  progreso?: number;
}

export interface Escritorio {
  esEscritorio: true;
  estado(): Promise<EstadoEscritorio>;
  sesionIniciada(): Promise<EstadoEscritorio>;
  cerrarSesion(): Promise<void>;
  // colores de los botones nativos de minimizar, maximizar y cerrar
  colores(c: { fondo: string; texto: string }): Promise<void>;
  apuntarRapido(): Promise<void>;
  chat: {
    enviar(texto: string): Promise<void>;
    nueva(): Promise<void>;
    modelo(m: Modelo): Promise<void>;
    historial(): Promise<{ mensajes: MensajeChat[]; modelo: Modelo; ocupado: boolean }>;
    alEvento(fn: (e: EventoChat) => void): () => void;
  };
  carpetas: {
    elegir(proyectoId: string, rutaActual?: string): Promise<string | null>;
    quitar(proyectoId: string): Promise<void>;
    lista(): Promise<{ proyecto_id: string; proyecto: string; ruta: string }[]>;
  };
  // desde la 1.4.0: la versión nueva de Ergo que tiene el servidor y cómo va su descarga, e instalarla.
  // Las 1.4.x solo mandan { version } y solo cuando ya está descargada.
  actualizacion?: {
    estado(): Promise<EstadoActualizacion | null>;
    instalar(): Promise<void>;
    alCambiar(fn: (e: EstadoActualizacion | null) => void): () => void;
    alError?(fn: (mensaje: string) => void): () => void;
  };
}

declare global {
  interface Window {
    organizador?: Escritorio;
  }
}

export const escritorio = (): Escritorio | null => window.organizador ?? null;
