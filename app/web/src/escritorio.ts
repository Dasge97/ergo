// Lo que ofrece la aplicación de escritorio (preload de Electron). En el navegador no existe.

export type Modelo = 'haiku' | 'sonnet' | 'opus';
export type EventoChat =
  | { t: 'estado'; ocupado: boolean; modelo: Modelo; arrancado: boolean }
  | { t: 'usuario'; texto: string; adjuntos?: string[] }
  | { t: 'texto'; delta: string }
  | { t: 'herramienta'; nombre: string }
  | { t: 'fin'; texto: string; turno: string; ms: number }
  | { t: 'error'; mensaje: string }
  | { t: 'reinicio'; motivo: string };

export interface MensajeChat {
  de: 'yo' | 'agente' | 'sistema' | 'error';
  texto: string;
  turno?: string;
  adjuntos?: string[];
}

// Un archivo adjunto al chat: la aplicación lo guarda en la carpeta del agente y le pasa la ruta
export interface Adjunto {
  nombre: string;
  datos: Uint8Array;
}

export interface EstadoEscritorio {
  version: string;
  dispositivo: { id: string; nombre: string } | null;
  claude: { instalado: boolean; sesion: boolean; mensaje: string };
  mcp: boolean;
}

// En qué paso está la actualización. Las aplicaciones 1.4.x solo mandan { version } (ya descargada) y la 1.5.0
// { version, descargada, progreso }; desde la 1.6.0 también `fase`.
export interface EstadoActualizacion {
  fase?: 'buscando' | 'descargando' | 'lista' | 'instalando' | 'al-dia' | 'error';
  version?: string;
  descargada?: boolean;
  progreso?: number;
  mensaje?: string;
  instalarAlDescargar?: boolean;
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
    enviar(texto: string, adjuntos?: Adjunto[]): Promise<void>;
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
    // desde la 1.6.0: buscar ya, con aviso si no hay nada nuevo
    buscar?(): Promise<void>;
  };
  // desde la 1.6.0: abrir Ergo al iniciar Windows
  inicio?: {
    estado(): Promise<boolean>;
    poner(si: boolean): Promise<void>;
  };
  // desde la 1.6.0: la web avisa de que ya está pintada (se cierra la pantalla de carga)
  lista?(): Promise<void>;
}

declare global {
  interface Window {
    organizador?: Escritorio;
  }
}

export const escritorio = (): Escritorio | null => window.organizador ?? null;
