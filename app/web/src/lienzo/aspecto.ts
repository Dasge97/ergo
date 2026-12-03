// Aplica el aspecto (estilo) de cada elemento con variables CSS. Los colores son nombres de la paleta;
// estilos.css da su tono en modo claro y oscuro.
import type { Color, Elemento, EstiloConexion, EstiloElemento, EstiloLienzo } from './api';

export const COLORES: Color[] = ['gris', 'rojo', 'naranja', 'amarillo', 'verde', 'turquesa', 'azul', 'morado', 'rosa'];
export const NOMBRE_COLOR: Record<string, string> = {
  gris: 'Gris',
  rojo: 'Rojo',
  naranja: 'Naranja',
  amarillo: 'Amarillo',
  verde: 'Verde',
  turquesa: 'Turquesa',
  azul: 'Azul',
  morado: 'Morado',
  rosa: 'Rosa',
  blanco: 'Blanco',
  ninguno: 'Sin color',
  '': 'Por defecto',
};
export const CLAVES_ESTILO: (keyof EstiloElemento)[] = ['fondo', 'borde', 'grosor', 'linea', 'color', 'letra', 'tamano', 'alinear'];

export const LETRAS: Record<string, string> = {
  sans: 'var(--t-ui)',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'var(--t-mono)',
  mano: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
};
const TAMANOS: Record<string, Record<string, number>> = {
  titulo: { p: 20, m: 26, g: 34, xg: 46 },
  conjunto: { p: 13, m: 15, g: 19, xg: 23 },
  normal: { p: 13, m: 15, g: 19, xg: 25 },
};
export const TRAZO: Record<string, string> = { continua: 'solid', discontinua: 'dashed', puntos: 'dotted' };
export const TRAZO_SVG: Record<string, string> = { continua: '', discontinua: '8 6', puntos: '1 6' };

const colorFondo = (v: string) => (v === 'ninguno' ? 'transparent' : v === 'blanco' ? 'var(--t-superficie)' : `var(--pal-${v}-suave)`);
const colorFuerte = (v: string) => (v === 'ninguno' ? 'transparent' : `var(--pal-${v}-fuerte)`);

function poner(n: HTMLElement, prop: string, valor: string | undefined) {
  if (valor === undefined) n.style.removeProperty(prop);
  else n.style.setProperty(prop, valor);
}

export function aplicarEstilo(n: HTMLElement, e: Elemento) {
  const s = e.estilo ?? {};
  if (e.tipo === 'punto') {
    poner(n, '--e-punto', s.color ? colorFuerte(s.color) : undefined);
    return;
  }
  poner(n, '--e-fondo', s.fondo ? colorFondo(s.fondo) : undefined);
  poner(n, '--e-borde', s.borde ? colorFuerte(s.borde) : s.grosor ? 'var(--t-borde-fuerte)' : undefined);
  poner(n, '--e-grosor', s.grosor !== undefined ? `${s.grosor}px` : undefined);
  poner(n, '--e-linea', s.linea ? TRAZO[s.linea] : undefined);
  poner(n, '--e-color', s.color ? colorFuerte(s.color) : undefined);
  poner(n, '--e-letra', s.letra ? LETRAS[s.letra] : undefined);
  const tabla = TAMANOS[e.tipo] ?? TAMANOS.normal;
  poner(n, '--e-tamano', s.tamano ? `${tabla[s.tamano]}px` : undefined);
  poner(n, '--e-alinear', s.alinear ? { izq: 'left', centro: 'center', der: 'right' }[s.alinear] : undefined);
}

export function estiloFlecha(s: EstiloConexion, sel: boolean): string {
  const partes: string[] = [];
  if (s.color && !sel) partes.push(`stroke:${colorFuerte(s.color)}`);
  partes.push(`stroke-width:${(s.grosor ?? 2) + (sel ? 1 : 0)}`);
  if (s.linea && TRAZO_SVG[s.linea]) partes.push(`stroke-dasharray:${TRAZO_SVG[s.linea]}`);
  if (s.linea === 'puntos') partes.push('stroke-linecap:round');
  return partes.join(';');
}
export const colorFlecha = (s: EstiloConexion, sel: boolean) =>
  sel ? 'var(--c-flecha-sel)' : s.color ? colorFuerte(s.color) : 'var(--c-flecha)';

// Fondo y dibujo del lienzo. El dibujo se escala con el zoom.
export function aplicarFondo(area: HTMLElement, s: EstiloLienzo, cam: { x: number; y: number; z: number }) {
  area.style.backgroundColor = s.fondo ? (s.fondo === 'blanco' ? 'var(--t-superficie)' : `var(--pal-${s.fondo}-lienzo)`) : '';
  const patron = s.patron ?? 'puntos';
  const paso = 24 * cam.z;
  if (patron === 'liso') {
    area.style.backgroundImage = 'none';
    return;
  }
  if (patron === 'cuadricula') {
    area.style.backgroundImage =
      'linear-gradient(var(--c-puntos) 1px, transparent 1px), linear-gradient(90deg, var(--c-puntos) 1px, transparent 1px)';
  } else area.style.backgroundImage = 'radial-gradient(var(--c-puntos) 1.2px, transparent 1.2px)';
  area.style.backgroundSize = `${paso}px ${paso}px`;
  area.style.backgroundPosition = `${cam.x}px ${cam.y}px`;
}
