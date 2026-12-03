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
  // desde la 1.4.0: una versión nueva de la aplicación ya descargada, y reiniciar para instalarla
  actualizacion?: {
    estado(): Promise<{ version: string } | null>;
    instalar(): Promise<void>;
    alCambiar(fn: (e: { version: string } | null) => void): () => void;
  };
}

declare global {
  interface Window {
    organizador?: Escritorio;
  }
}

export const escritorio = (): Escritorio | null => window.organizador ?? null;
