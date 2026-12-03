// Ventanita de edición del aspecto: se abre junto al botón de editar (en el móvil, desde abajo).
import { NOMBRE_COLOR } from './aspecto';
import { esc } from './comun';
import { iconoHtml as icono } from '../ui';

export type Opcion = { valor: string; etiqueta: string; html?: string };
export type Control =
  | {
      tipo: 'colores';
      etiqueta: string;
      valor: string | undefined;
      opciones: string[];
      muestra: 'suave' | 'fuerte' | 'lienzo';
      cambiar(v: string): void;
    }
  | { tipo: 'segmentos'; etiqueta: string; valor: string | undefined; opciones: Opcion[]; cambiar(v: string): void }
  | { tipo: 'texto'; etiqueta: string; valor: string; placeholder: string; cambiar(v: string): void }
  | { tipo: 'enlace'; etiqueta: string; valor: string; destinos: Opcion[]; cambiar(v: string): void }
  | { tipo: 'interruptor'; etiqueta: string; valor: boolean; cambiar(v: boolean): void }
  | { tipo: 'acciones'; botones: { etiqueta: string; desactivado?: boolean; hacer(): void }[] };

function muestra(v: string, tipo: 'suave' | 'fuerte' | 'lienzo'): string {
  if (v === '') return 'var(--t-superficie)';
  if (v === 'ninguno') return 'transparent';
  if (v === 'blanco') return 'var(--t-superficie)';
  return `var(--pal-${v}-${tipo})`;
}

export class Panel {
  private nodo: HTMLElement | null = null;
  private alCerrar: (() => void) | null = null;

  constructor(private area: HTMLElement) {}

  get abierto() {
    return !!this.nodo;
  }
  contiene(t: EventTarget | null) {
    return !!this.nodo && t instanceof Node && this.nodo.contains(t);
  }

  // `evitar`: zona de pantalla (lo que se está editando) que la ventanita no debe tapar
  abrir(
    titulo: string,
    controles: Control[],
    pos: { x: number; y: number },
    alCerrar?: () => void,
    evitar?: { x: number; y: number; w: number; h: number },
  ) {
    const anterior = this.nodo;
    this.alCerrar = alCerrar ?? null;
    const n = document.createElement('div');
    n.className = 'panel-estilo';
    n.setAttribute('role', 'dialog');
    n.setAttribute('aria-label', titulo);
    n.innerHTML = `<div class="panel-cab"><h2>${esc(titulo)}</h2>
      <button type="button" class="btn cuadro" data-cerrar aria-label="Cerrar" title="Cerrar">${icono('x')}</button></div>
      <div class="panel-cuerpo">${controles.map((c, i) => this.html(c, i)).join('')}</div>`;
    n.addEventListener('pointerdown', (e) => e.stopPropagation());
    n.addEventListener('wheel', (e) => e.stopPropagation());
    n.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') this.cerrar();
    });
    n.querySelector('[data-cerrar]')!.addEventListener('click', () => this.cerrar());
    controles.forEach((c, i) => this.conectar(n, c, i));
    if (anterior) anterior.replaceWith(n);
    else this.area.append(n);
    this.nodo = n;
    // colocar junto al botón, sin salirse del lienzo (en el móvil lo coloca el CSS)
    if (this.area.clientWidth >= 720) {
      const W = this.area.clientWidth;
      const H = this.area.clientHeight;
      const w = n.offsetWidth;
      const h = n.offsetHeight;
      let x = pos.x + 12;
      if (evitar) {
        // a la derecha de lo editado si cabe; si no, a su izquierda; si tampoco, donde menos tape
        const derecha = evitar.x + evitar.w + 16;
        const izquierda = evitar.x - w - 16;
        x = derecha + w <= W - 8 ? derecha : izquierda >= 8 ? izquierda : derecha;
      }
      n.style.left = `${Math.min(Math.max(8, x), W - w - 8)}px`;
      n.style.top = `${Math.min(Math.max(8, pos.y - 8), Math.max(8, H - h - 8))}px`;
    }
  }

  cerrar() {
    if (!this.nodo) return;
    this.nodo.remove();
    this.nodo = null;
    const f = this.alCerrar;
    this.alCerrar = null;
    f?.();
  }

  private html(c: Control, i: number): string {
    const fila = (etiqueta: string, dentro: string) =>
      `<div class="panel-fila"><span class="panel-etiqueta">${esc(etiqueta)}</span>${dentro}</div>`;
    switch (c.tipo) {
      case 'colores':
        return fila(
          c.etiqueta,
          `<div class="muestras" role="group" aria-label="${esc(c.etiqueta)}">${c.opciones
            .map(
              (v) =>
                `<button type="button" class="muestra${v === '' ? ' defecto' : ''}${v === 'ninguno' ? ' sin-color' : ''}" data-c="${i}" data-v="${v}"
                  aria-pressed="${(c.valor ?? '') === v}" title="${NOMBRE_COLOR[v] ?? v}" aria-label="${NOMBRE_COLOR[v] ?? v}"
                  style="--m:${muestra(v, c.muestra)}"></button>`,
            )
            .join('')}</div>`,
        );
      case 'segmentos':
        return fila(
          c.etiqueta,
          `<div class="segmentos" role="group" aria-label="${esc(c.etiqueta)}">${c.opciones
            .map(
              (o) =>
                `<button type="button" data-c="${i}" data-v="${o.valor}" aria-pressed="${(c.valor ?? '') === o.valor}" title="${esc(o.etiqueta)}" aria-label="${esc(o.etiqueta)}">${o.html ?? esc(o.etiqueta)}</button>`,
            )
            .join('')}</div>`,
        );
      case 'texto':
        return fila(c.etiqueta, `<input class="panel-input" data-c="${i}" value="${esc(c.valor)}" placeholder="${esc(c.placeholder)}" maxlength="300">`);
      case 'enlace': {
        const esWeb = /^https?:/.test(c.valor);
        return fila(
          c.etiqueta,
          `<div class="panel-enlace">
            <select class="panel-input" data-c="${i}" data-parte="destino" aria-label="Destino del enlace">
              <option value="">Sin enlace</option>
              <option value="web"${esWeb ? ' selected' : ''}>Una página web…</option>
              ${c.destinos.map((d) => `<option value="${esc(d.valor)}"${d.valor === c.valor ? ' selected' : ''}>${esc(d.etiqueta)}</option>`).join('')}
            </select>
            <input class="panel-input${esWeb ? '' : ' oculto'}" data-c="${i}" data-parte="web" type="url" placeholder="https://…" value="${esWeb ? esc(c.valor) : ''}">
            <span class="panel-error" aria-live="polite"></span>
          </div>`,
        );
      }
      case 'interruptor':
        return fila(
          c.etiqueta,
          `<button type="button" class="interruptor" role="switch" data-c="${i}" aria-checked="${c.valor}"><span></span></button>`,
        );
      case 'acciones':
        return `<div class="panel-acciones">${c.botones
          .map((b, j) => `<button type="button" class="btn secundario" data-c="${i}" data-b="${j}"${b.desactivado ? ' disabled' : ''}>${esc(b.etiqueta)}</button>`)
          .join('')}</div>`;
    }
  }

  private conectar(n: HTMLElement, c: Control, i: number) {
    const de = (sel: string) => [...n.querySelectorAll<HTMLElement>(`[data-c="${i}"]${sel}`)];
    switch (c.tipo) {
      case 'colores':
      case 'segmentos':
        for (const b of de('[data-v]')) {
          b.addEventListener('click', () => {
            for (const x of de('[data-v]')) x.setAttribute('aria-pressed', String(x === b));
            c.cambiar(b.dataset.v!);
          });
        }
        break;
      case 'texto': {
        const input = de('')[0] as HTMLInputElement;
        const hecho = () => input.value.trim() !== c.valor && c.cambiar(input.value.trim());
        input.addEventListener('change', hecho);
        input.addEventListener('keydown', (e) => e.key === 'Enter' && input.blur());
        break;
      }
      case 'enlace': {
        const sel = de('[data-parte=destino]')[0] as HTMLSelectElement;
        const web = de('[data-parte=web]')[0] as HTMLInputElement;
        const error = web.parentElement!.querySelector<HTMLElement>('.panel-error')!;
        sel.addEventListener('change', () => {
          if (sel.value === 'web') {
            web.classList.remove('oculto');
            web.focus();
            return;
          }
          web.classList.add('oculto');
          error.textContent = '';
          c.cambiar(sel.value);
        });
        const guardarWeb = () => {
          const v = web.value.trim();
          if (!v) return;
          if (!/^https?:\/\/\S{3,}$/.test(v)) {
            error.textContent = 'Escribe una dirección que empiece por https://';
            return;
          }
          error.textContent = '';
          if (v !== c.valor) c.cambiar(v);
        };
        web.addEventListener('change', guardarWeb);
        web.addEventListener('keydown', (e) => e.key === 'Enter' && guardarWeb());
        break;
      }
      case 'interruptor': {
        const b = de('')[0];
        b.addEventListener('click', () => {
          const v = b.getAttribute('aria-checked') !== 'true';
          b.setAttribute('aria-checked', String(v));
          c.cambiar(v);
        });
        break;
      }
      case 'acciones':
        for (const b of de('[data-b]')) b.addEventListener('click', () => c.botones[Number(b.dataset.b)].hacer());
        break;
    }
  }
}
