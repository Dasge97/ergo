// Cálculos de posición: bordes de las cajas, puntos pegados a un borde y trazado de las flechas.
import type { Ancla } from './api';

export type P = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Lado = Ancla['lado'];

const NORMAL: Record<Lado, P> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, o: { x: -1, y: 0 } };

export const centro = (r: Rect): P => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const largo = (v: P) => Math.hypot(v.x, v.y) || 1;
const norm = (v: P): P => ({ x: v.x / largo(v), y: v.y / largo(v) });
const resta = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });

// Punto del borde en la dirección de otro punto, separado `hueco` hacia fuera, y el lado por el que sale
export function bordeHacia(r: Rect, hacia: P, hueco = 0): P & { lado: Lado } {
  const c = centro(r);
  const dx = hacia.x - c.x;
  const dy = hacia.y - c.y;
  if (!dx && !dy) return { x: r.x + r.w + hueco, y: c.y, lado: 'e' };
  const sx = dx ? r.w / 2 / Math.abs(dx) : Infinity;
  const sy = dy ? r.h / 2 / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  const extra = hueco / Math.hypot(dx, dy);
  const lado: Lado = sx < sy ? (dx > 0 ? 'e' : 'o') : dy > 0 ? 's' : 'n';
  return { x: c.x + dx * (s + extra), y: c.y + dy * (s + extra), lado };
}

// Punto del contorno más cercano a p (esté p dentro o fuera), con su lado y posición t de 0 a 1
export function puntoEnBorde(r: Rect, p: P): Ancla & P {
  const x = Math.min(Math.max(p.x, r.x), r.x + r.w);
  const y = Math.min(Math.max(p.y, r.y), r.y + r.h);
  const d = { n: y - r.y, s: r.y + r.h - y, o: x - r.x, e: r.x + r.w - x };
  const lado = (Object.keys(d) as Lado[]).reduce((a, b) => (d[b] < d[a] ? b : a));
  const t = lado === 'n' || lado === 's' ? (x - r.x) / (r.w || 1) : (y - r.y) / (r.h || 1);
  return { id: '', lado, t, ...posAncla(r, { lado, t }) };
}

export function posAncla(r: Rect, a: { lado: Lado; t: number }): P {
  switch (a.lado) {
    case 'n':
      return { x: r.x + a.t * r.w, y: r.y };
    case 's':
      return { x: r.x + a.t * r.w, y: r.y + r.h };
    case 'e':
      return { x: r.x + r.w, y: r.y + a.t * r.h };
    default:
      return { x: r.x, y: r.y + a.t * r.h };
  }
}

// Distancia de un punto al contorno de un rectángulo (dentro o fuera)
export function distanciaBorde(r: Rect, p: P): { dist: number; dentro: boolean } {
  const dentro = p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  if (dentro) return { dentro, dist: Math.min(p.x - r.x, r.x + r.w - p.x, p.y - r.y, r.y + r.h - p.y) };
  const dx = Math.max(r.x - p.x, 0, p.x - r.x - r.w);
  const dy = Math.max(r.y - p.y, 0, p.y - r.y - r.h);
  return { dentro, dist: Math.hypot(dx, dy) };
}

export interface Trazado {
  d: string;
  medio: P;
  dirFin: P; // dirección con la que la línea llega al final
  dirIni: P; // dirección con la que la línea llega al principio (mirando hacia atrás)
}

const f = (n: number) => n.toFixed(1);

// Línea entre dos puntos: recta, curva o en ángulo recto. Los lados indican hacia dónde sale cada extremo.
export function trazado(p1: P, l1: Lado | null, p2: P, l2: Lado | null, forma: 'recta' | 'curva' | 'angulo'): Trazado {
  if (forma === 'curva') {
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const k = Math.min(160, Math.max(30, dist * 0.4));
    const n1 = l1 ? NORMAL[l1] : norm(resta(p2, p1));
    const n2 = l2 ? NORMAL[l2] : norm(resta(p1, p2));
    const c1 = { x: p1.x + n1.x * k, y: p1.y + n1.y * k };
    const c2 = { x: p2.x + n2.x * k, y: p2.y + n2.y * k };
    return {
      d: `M${f(p1.x)} ${f(p1.y)}C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(p2.x)} ${f(p2.y)}`,
      medio: {
        x: 0.125 * p1.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * p2.x,
        y: 0.125 * p1.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * p2.y,
      },
      dirFin: norm(resta(p2, c2)),
      dirIni: norm(resta(p1, c1)),
    };
  }
  if (forma === 'angulo') {
    const horiz1 = l1 ? l1 === 'e' || l1 === 'o' : Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y);
    const horiz2 = l2 ? l2 === 'e' || l2 === 'o' : horiz1;
    let pts: P[];
    if (horiz1 && horiz2) {
      const mx = (p1.x + p2.x) / 2;
      pts = [p1, { x: mx, y: p1.y }, { x: mx, y: p2.y }, p2];
    } else if (!horiz1 && !horiz2) {
      const my = (p1.y + p2.y) / 2;
      pts = [p1, { x: p1.x, y: my }, { x: p2.x, y: my }, p2];
    } else if (horiz1) pts = [p1, { x: p2.x, y: p1.y }, p2];
    else pts = [p1, { x: p1.x, y: p2.y }, p2];
    // punto medio a lo largo del recorrido
    const tramos = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    let resto = tramos.reduce((a, b) => a + b, 0) / 2;
    let medio = p1;
    for (let i = 0; i < tramos.length; i++) {
      if (resto <= tramos[i]) {
        const k = tramos[i] ? resto / tramos[i] : 0;
        medio = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
        break;
      }
      resto -= tramos[i];
    }
    const n = pts.length;
    return {
      d: 'M' + pts.map((p) => `${f(p.x)} ${f(p.y)}`).join('L'),
      medio,
      dirFin: norm(resta(pts[n - 1], pts[n - 2])),
      dirIni: norm(resta(pts[0], pts[1])),
    };
  }
  return {
    d: `M${f(p1.x)} ${f(p1.y)}L${f(p2.x)} ${f(p2.y)}`,
    medio: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
    dirFin: norm(resta(p2, p1)),
    dirIni: norm(resta(p1, p2)),
  };
}

// Triángulo de la punta de una flecha, con el vértice en p mirando hacia dir
export function punta(p: P, dir: P, tam: number): string {
  const bx = p.x - dir.x * tam;
  const by = p.y - dir.y * tam;
  const px = -dir.y * tam * 0.5;
  const py = dir.x * tam * 0.5;
  return `M${f(p.x)} ${f(p.y)}L${f(bx + px)} ${f(by + py)}L${f(bx - px)} ${f(by - py)}Z`;
}
