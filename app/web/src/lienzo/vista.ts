// Vista de un lienzo (adaptada del planner): dibujo, gestos, edición, aspecto, deshacer y cambios en directo.
//
// Coordenadas: el "mundo" es el plano infinito. En pantalla: pantalla = mundo × zoom + desplazamiento.
// Los elementos guardan x e y relativos a su caja; aquí se calculan las posiciones absolutas.
// Un punto con `ancla` va pegado al borde de otro elemento y su posición sale de ese borde.
// Una caja con `proyecto` es la tarjeta de ese proyecto: su cabecera es más alta y enseña sus tareas abiertas.
// La barra de herramientas la pone la pantalla (pantallas/lienzos.ts) en la fila de las pestañas.
import {
  api,
  esSesion,
  type CambioElemento,
  type Conexion,
  type Datos,
  type Elemento,
  type EstiloElemento,
  type EstiloLienzo,
  type Evento,
  type ResumenProyecto,
  type Tipo,
} from './api';
import { aplicarEstilo, aplicarFondo, CLAVES_ESTILO, COLORES, colorFlecha, estiloFlecha, LETRAS } from './aspecto';
import { bordeHacia, centro, distanciaBorde, posAncla, punta, puntoEnBorde, trazado, type Lado, type P, type Rect } from './geometria';
import { Panel, type Control, type Opcion } from './panel';
import { esc } from './comun';
import { aviso as avisoErgo, confirmar, iconoHtml as icono, pedirTexto, dialogo, boton, el as nodo, colorDe } from '../ui';
import { escuchar, alCambiarConexion } from '../api';
import { estado } from '../estado';
import { fechaCorta, horaDe, hoy } from '../fechas';

const aviso = (texto: string, error = false) => avisoErgo(texto, error ? 'error' : 'ok');
// Lo que la vista pide a la pantalla que la contiene
export interface Anfitrion {
  botones: Record<string, HTMLButtonElement>;
  alCambiarNombre: (nombre: string) => void;
  abrirProyecto: (id: string) => void;
  editarProyecto: (id: string) => void;
  irALienzo: (id: string) => void;
  alCambiarSeleccion: (texto: string) => void;
}

type Cambio = { eventos: Evento[]; resultado?: unknown };
interface Paso {
  el: Map<string, { antes: Elemento | null; despues: Elemento | null }>;
  cx: Map<string, { antes: Conexion | null; despues: Conexion | null }>;
}
type Gesto =
  | { tipo: 'el'; id: string; p0: P; mov: boolean; shift: boolean; largo?: number; largoHecho?: boolean }
  | { tipo: 'fondo'; conj: string | null; p0: P; cam0: { x: number; y: number }; mov: boolean; marq: boolean }
  | { tipo: 'redim'; id: string; p0: P; w0: number; h0: number }
  | { tipo: 'cx'; id: string; p0: P }
  | { tipo: 'tirar'; id: string; p0: P; mov: boolean };

// cabecera de una caja plegada. La de una tarjeta desplegada es más alta (172, en lienzos.js del servidor)
const CABECERA = 44;
const TEXTUALES = new Set<Tipo>(['titulo', 'texto', 'lista']);
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 3;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const NOMBRE_TIPO: Record<Tipo, string> = {
  titulo: 'Título',
  texto: 'Texto',
  lista: 'Lista',
  imagen: 'Imagen',
  conjunto: 'Caja',
  punto: 'Punto',
};
const TEXTO_VACIO: Record<string, string> = { titulo: 'Título', texto: 'Texto', lista: 'Lista vacía' };
const PISTA: Record<string, string> = {
  titulo: 'Escribe un título',
  texto: 'Escribe un texto',
  lista: 'Un elemento por línea',
  conjunto: 'Nombre de la caja',
};
const linea = (d: string) =>
  `<svg viewBox="0 0 32 8" class="muestra-linea" aria-hidden="true"><path d="M2 4h28" stroke="currentColor" stroke-width="2" ${d}/></svg>`;
const OP_LINEA: Opcion[] = [
  { valor: 'continua', etiqueta: 'Continua', html: linea('') },
  { valor: 'discontinua', etiqueta: 'Discontinua', html: linea('stroke-dasharray="6 4"') },
  { valor: 'puntos', etiqueta: 'De puntos', html: linea('stroke-dasharray="1 4" stroke-linecap="round"') },
];

export class VistaLienzo {
  private raiz: HTMLElement;
  private area!: HTMLElement;
  private mundo!: HTMLElement;
  private capaFlechas!: SVGGElement;
  private capaUi!: HTMLElement;
  private marquesina!: HTMLElement;
  private estado!: HTMLElement;
  private panelIndice!: HTMLElement;
  private zoomTxt!: HTMLElement;
  private selectorArchivo!: HTMLInputElement;
  private panel!: Panel;
  private minimapa!: HTMLCanvasElement;
  private verMapa = false;
  // escala del mapa: mapa = (mundo - origen) × escala + margen
  private mapaEscala = { s: 1, ox: 0, oy: 0, mx: 0, my: 0 };

  private nombre = '';
  private estiloLienzo: EstiloLienzo = {};
  private el = new Map<string, Elemento>();
  private cx = new Map<string, Conexion>();
  private nodos = new Map<string, HTMLElement>();
  private firmas = new Map<string, string>();
  private abs = new Map<string, Rect>();
  private prof = new Map<string, number>();
  private hijos = new Map<string | null, Elemento[]>();
  private ocultos = new Set<string>();
  private mediosCx = new Map<string, P>();

  private sel = new Set<string>();
  private selCx: string | null = null;
  private cam = { x: 0, y: 0, z: 1 };
  private modo: 'normal' | 'flecha' | 'multi' = 'normal';
  private origenFlecha: string | null = null;
  private editando: string | null = null;
  private editandoNuevo = false;
  private editandoUnir = false;
  private arrastre: { raices: Set<string>; sub: Set<string>; dx: number; dy: number; destino: string | null } | null = null;
  private redim: { id: string; w: number; h: number } | null = null;
  private provisional: { desde: string; hasta: P; destino: string | null } | null = null;
  private gesto: Gesto | null = null;
  private punteros = new Map<number, P>();
  private pellizco: { d0: number; z0: number; m0: P; cam0: { x: number; y: number } } | null = null;
  private ultimoToque = { clave: '', t: 0, p: { x: 0, y: 0 } };
  private copiaEstilo: EstiloElemento | null = null;
  private sesionPanel = 0;
  private cola: Promise<unknown> = Promise.resolve();

  private historial: Paso[] = [];
  private rehacerPila: Paso[] = [];
  private medidas = new Map<string, { w?: number; h: number }>();
  private temporizadorMedidas = 0;
  private temporizadorCamara = 0;
  private raf = 0;
  private cerrado = false;
  private cargado = false;
  private quitar = new AbortController();
  private quitarEscucha: () => void = () => {};
  private quitarConexion: () => void = () => {};
  // tareas abiertas y próximo evento de cada proyecto con tarjeta en este lienzo
  private resumen: Record<string, ResumenProyecto> = {};
  // elementos que han tocado las sesiones de Claude de fuera de Ergo y aún no se han revisado
  private novedades = new Set<string>();

  constructor(contenedor: HTMLElement, private id: string, private anfitrion: Anfitrion, private enfocarAlCargar: string | null = null) {
    this.raiz = contenedor;
    this.montar();
    this.cargar();
  }

  destruir() {
    this.cerrado = true;
    this.quitar.abort();
    this.quitarEscucha();
    this.quitarConexion();
    this.panel.cerrar();
    cancelAnimationFrame(this.raf);
    clearTimeout(this.temporizadorCamara);
    this.guardarCamara();
  }

  get nombreLienzo() {
    return this.nombre;
  }

  // ---------- Montaje ----------
  private montar() {
    this.raiz.innerHTML = `
      <div class="lz">
        <div class="lz-area" tabindex="-1">
          <div class="lz-mundo">
            <svg class="lz-flechas" aria-hidden="true"><g class="capa"></g></svg>
          </div>
          <div class="capa-ui"></div>
          <div class="marquesina oculto"></div>
          <div class="estado-lienzo"><div class="caja"><p>Cargando el lienzo…</p></div></div>
          <div class="zoom">
            <button type="button" class="btn cuadro" data-a="menos" title="Alejar" aria-label="Alejar">${icono('menos')}</button>
            <span id="zoom">100 %</span>
            <button type="button" class="btn cuadro" data-a="mas" title="Acercar" aria-label="Acercar">${icono('mas')}</button>
            <button type="button" class="btn cuadro" data-a="vertodo" title="Ver todo" aria-label="Ver todo">${icono('vertodo')}</button>
            <button type="button" class="btn cuadro" data-a="mapa" title="Mapa del lienzo" aria-label="Mapa del lienzo">${icono('mapa')}</button>
          </div>
          <canvas class="minimapa oculto" aria-label="Mapa del lienzo: pulsa para ir a esa zona"></canvas>
          <aside class="indice oculto" aria-label="Índice del lienzo">
            <div class="indice-cab"><h2>Índice</h2>
              <button type="button" class="btn cuadro" data-a="cerrar-indice" aria-label="Cerrar índice" title="Cerrar índice">${icono('x')}</button></div>
            <div class="indice-buscar"><input class="campo" type="search" placeholder="Buscar en este lienzo" aria-label="Buscar en este lienzo"></div>
            <div class="indice-lista"></div>
          </aside>
          <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden>
        </div>
      </div>`;
    const q = <T extends Element>(s: string) => this.raiz.querySelector<T>(s)!;
    this.area = q('.lz-area');
    this.mundo = q('.lz-mundo');
    this.capaFlechas = q('.lz-flechas .capa');
    this.capaUi = q('.capa-ui');
    this.marquesina = q('.marquesina');
    this.estado = q('.estado-lienzo');
    this.panelIndice = q('.indice');
    this.zoomTxt = q('#zoom');
    this.selectorArchivo = q('input[type=file]');
    this.panel = new Panel(this.area);
    this.minimapa = q('.minimapa');
    const preferencia = localStorage.getItem('lienzo-mapa');
    this.verMapa = preferencia ? preferencia === 'si' : true;

    const s = { signal: this.quitar.signal };
    this.area.addEventListener('pointerdown', this.alPulsar, s);
    this.area.addEventListener('pointermove', this.alMover, s);
    this.area.addEventListener('pointerup', this.alSoltar, s);
    this.area.addEventListener('pointercancel', this.alCancelar, s);
    this.area.addEventListener('click', this.alClic, s);
    this.area.addEventListener('wheel', this.alRueda, { ...s, passive: false });
    this.area.addEventListener('contextmenu', (e) => e.preventDefault(), s);
    this.area.addEventListener('dragover', (e) => e.preventDefault(), s);
    this.area.addEventListener('drop', this.alSoltarArchivo, s);
    // mapa: pulsar o arrastrar lleva la vista a esa zona
    const irA = (ev: PointerEvent) => {
      const r = this.minimapa.getBoundingClientRect();
      const m = this.mapaEscala;
      const w = { x: (ev.clientX - r.left - m.mx) / m.s + m.ox, y: (ev.clientY - r.top - m.my) / m.s + m.oy };
      this.cam.x = this.area.clientWidth / 2 - w.x * this.cam.z;
      this.cam.y = this.area.clientHeight / 2 - w.y * this.cam.z;
      this.programar();
      this.guardarCamaraPronto();
    };
    this.minimapa.addEventListener(
      'pointerdown',
      (ev) => {
        ev.stopPropagation();
        this.minimapa.setPointerCapture(ev.pointerId);
        irA(ev);
      },
      s,
    );
    this.minimapa.addEventListener('pointermove', (ev) => this.minimapa.hasPointerCapture(ev.pointerId) && irA(ev), s);
    window.addEventListener('paste', this.alPegar, s);
    window.addEventListener('resize', () => this.programar(), s);
    new ResizeObserver(() => this.programar()).observe(this.area);

    this.raiz.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) =>
      b.addEventListener('click', () => this.accion(b.dataset.a!, b), s),
    );
    this.panelIndice.querySelector('input')!.addEventListener('input', () => this.pintarIndice(), s);
    this.selectorArchivo.addEventListener(
      'change',
      () => {
        const archivos = [...(this.selectorArchivo.files ?? [])];
        this.selectorArchivo.value = '';
        this.subirImagenes(archivos);
      },
      s,
    );
  }

  async renombrar() {
    const n = await pedirTexto('Cambiar el nombre del lienzo', 'Nombre del lienzo', this.nombre, 'Guardar nombre');
    if (!n || n === this.nombre) return;
    try {
      await api.renombrarLienzo(this.id, n);
      this.ponerNombre(n);
    } catch (e) {
      this.fallo(e);
    }
  }

  private ponerNombre(n: string) {
    this.nombre = n;
    this.anfitrion.alCambiarNombre(n);
  }

  // ---------- Carga y cambios en directo ----------
  private async cargar() {
    try {
      const [d, r] = await Promise.all([api.lienzo(this.id), api.resumen(this.id)]);
      if (this.cerrado) return;
      this.ponerNombre(d.lienzo.nombre);
      this.estiloLienzo = d.lienzo.estilo ?? {};
      this.el = new Map(d.elementos.map((e) => [e.id, e]));
      this.cx = new Map(d.conexiones.map((c) => [c.id, c]));
      this.resumen = r.proyectos;
      this.cargado = true;
      const guardada = localStorage.getItem(`lienzo-cam-${this.id}`);
      if (guardada) this.cam = JSON.parse(guardada);
      this.render();
      if (this.enfocarAlCargar && this.el.has(this.enfocarAlCargar)) this.enfocar(this.enfocarAlCargar);
      else if (!guardada) this.verTodo();
      this.conectarAvisos();
    } catch (e) {
      if (esSesion(e)) return;
      this.estado.innerHTML = `<div class="caja"><h2>No se ha podido abrir el lienzo</h2>
        <p>${esc((e as Error).message)}</p>
        <div class="acciones"><button type="button" class="btn principal grande" data-reintentar>Volver a intentarlo</button></div></div>`;
      this.estado.querySelector('[data-reintentar]')!.addEventListener('click', () => {
        this.estado.innerHTML = '<div class="caja"><p>Cargando el lienzo…</p></div>';
        this.cargar();
      });
    }
  }

  // Los cambios llegan por el WebSocket de Ergo. Los de las tareas y proyectos cambian lo que enseñan las tarjetas.
  private conectarAvisos() {
    let espera = 0;
    this.quitarEscucha = escuchar((ev) => {
      if (ev.t === 'lienzo' && ev.lienzo === this.id && ev.eventos) this.aplicar(ev.eventos as Evento[]);
      else if (ev.t === 'cambio') {
        clearTimeout(espera);
        espera = window.setTimeout(() => (ev.contexto ? this.recargar() : this.recargarResumen()), 250);
      }
    });
    let antes = true;
    // tras una desconexión se recarga entero, por si se perdió algún cambio
    this.quitarConexion = alCambiarConexion((c) => {
      if (c && !antes) this.recargar();
      antes = c;
    });
  }

  private async recargarResumen() {
    try {
      this.resumen = (await api.resumen(this.id)).proyectos;
      this.programar();
    } catch {
      /* se reintentará con el siguiente aviso */
    }
  }

  // Elementos que tocó un agente de fuera y aún no se han revisado
  ponerNovedades(ids: Iterable<string>) {
    this.novedades = new Set(ids);
    this.firmas.clear();
    this.programar();
  }
  // Lleva la vista a unos elementos y los selecciona
  enfocarVarios(ids: string[]) {
    this.calcular();
    const rs = ids.map((i) => this.abs.get(this.visible(i) ?? i)).filter((r): r is Rect => !!r);
    if (!rs.length) return;
    const x = Math.min(...rs.map((r) => r.x));
    const y = Math.min(...rs.map((r) => r.y));
    this.encuadrar({ x: x - 40, y: y - 40, w: Math.max(...rs.map((r) => r.x + r.w)) - x + 80, h: Math.max(...rs.map((r) => r.y + r.h)) - y + 80 }, 1.25);
    this.sel = new Set(ids.filter((i) => this.el.has(i)));
    this.selCx = null;
  }
  enfocarElemento(id: string) {
    if (this.el.has(id)) this.enfocar(id);
  }

  async recargar() {
    try {
      const [d, r] = await Promise.all([api.lienzo(this.id), api.resumen(this.id)]);
      if (this.cerrado) return;
      this.estiloLienzo = d.lienzo.estilo ?? {};
      this.el = new Map(d.elementos.map((e) => [e.id, e]));
      this.cx = new Map(d.conexiones.map((c) => [c.id, c]));
      this.resumen = r.proyectos;
      this.ponerNombre(d.lienzo.nombre);
      this.firmas.clear();
      this.programar();
    } catch {
      /* se reintentará con el siguiente aviso */
    }
  }

  private aplicar(eventos: Evento[]) {
    for (const ev of eventos) {
      if (ev.t === 'el') this.el.set(ev.el.id, ev.el);
      else if (ev.t === 'del') {
        this.el.delete(ev.id);
        this.sel.delete(ev.id);
      } else if (ev.t === 'cx') this.cx.set(ev.cx.id, ev.cx);
      else if (ev.t === 'delcx') {
        this.cx.delete(ev.id);
        if (this.selCx === ev.id) this.selCx = null;
      } else if (ev.t === 'lienzo') {
        this.estiloLienzo = ev.lienzo.estilo ?? {};
        this.ponerNombre(ev.lienzo.nombre);
      } else if (ev.t === 'recargar') {
        // se ha recuperado una versión: el historial ya no vale
        this.historial = [];
        this.rehacerPila = [];
        this.sel.clear();
        this.recargar();
      }
    }
    this.programar();
  }

  private fallo(e: unknown) {
    if (esSesion(e)) return;
    aviso((e as Error).message, true);
  }

  // ---------- Cambios con historial ----------
  private async ejecutar<T extends Cambio>(
    fn: () => Promise<T>,
    opc: { historial?: boolean; unir?: boolean; antes?: { el: Map<string, Elemento>; cx: Map<string, Conexion> } } = {},
  ): Promise<T | null> {
    const antesEl = opc.antes?.el ?? new Map(this.el);
    const antesCx = opc.antes?.cx ?? new Map(this.cx);
    let r: T;
    try {
      r = await fn();
    } catch (e) {
      this.fallo(e);
      this.recargar();
      return null;
    }
    this.aplicar(r.eventos);
    if (opc.historial === false) return r;
    const unir = opc.unir && this.historial.length > 0;
    const paso: Paso = unir ? this.historial[this.historial.length - 1] : { el: new Map(), cx: new Map() };
    for (const ev of r.eventos) {
      if (ev.t === 'el' || ev.t === 'del') {
        const id = ev.t === 'el' ? ev.el.id : ev.id;
        const previo = paso.el.get(id);
        paso.el.set(id, { antes: previo ? previo.antes : antesEl.get(id) ?? null, despues: this.el.get(id) ?? null });
      } else if (ev.t === 'cx' || ev.t === 'delcx') {
        const id = ev.t === 'cx' ? ev.cx.id : ev.id;
        const previo = paso.cx.get(id);
        paso.cx.set(id, { antes: previo ? previo.antes : antesCx.get(id) ?? null, despues: this.cx.get(id) ?? null });
      }
    }
    if (!unir) {
      this.historial.push(paso);
      if (this.historial.length > 200) this.historial.shift();
    }
    this.rehacerPila = [];
    return r;
  }

  // Cambios seguidos de la ventanita de edición: en orden, y todos en un mismo paso del historial
  private enCola(fn: () => Promise<Cambio>) {
    this.cola = this.cola.then(() => this.ejecutar(fn, { unir: this.sesionPanel++ > 0 }));
    return this.cola;
  }

  private async aplicarPaso(p: Paso, lado: 'antes' | 'despues') {
    const restaurar = { elementos: [] as Elemento[], conexiones: [] as Conexion[] };
    const borrar = { elementos: [] as string[], conexiones: [] as string[] };
    for (const [id, v] of p.el) v[lado] ? restaurar.elementos.push(v[lado]!) : borrar.elementos.push(id);
    for (const [id, v] of p.cx) v[lado] ? restaurar.conexiones.push(v[lado]!) : borrar.conexiones.push(id);
    try {
      const r = await api.sincronizar(this.id, { restaurar, borrar });
      this.aplicar(r.eventos);
      return true;
    } catch (e) {
      this.fallo(e);
      return false;
    }
  }

  private async deshacer() {
    this.terminarEdicion(true);
    const p = this.historial.pop();
    if (!p) return;
    if (await this.aplicarPaso(p, 'antes')) this.rehacerPila.push(p);
    else this.historial.push(p);
    this.programar();
  }
  private async rehacer() {
    const p = this.rehacerPila.pop();
    if (!p) return;
    if (await this.aplicarPaso(p, 'despues')) this.historial.push(p);
    else this.rehacerPila.push(p);
    this.programar();
  }

  // ---------- Cálculo y dibujo ----------
  private programar() {
    // una vez cerrada la pantalla no se dibuja nada (puede quedar una respuesta del servidor en camino)
    if (this.raf || this.cerrado) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.render();
    });
  }

  private calcular() {
    this.hijos.clear();
    for (const e of this.el.values()) {
      const p = e.padre && this.el.has(e.padre) ? e.padre : null;
      if (!this.hijos.has(p)) this.hijos.set(p, []);
      this.hijos.get(p)!.push(e);
    }
    for (const l of this.hijos.values()) l.sort((a, b) => a.z - b.z);
    this.abs.clear();
    this.prof.clear();
    this.ocultos.clear();
    const a = this.arrastre;
    const r = this.redim;
    const visitar = (padre: string | null, ox: number, oy: number, d: number, oculto: boolean) => {
      for (const e of this.hijos.get(padre) ?? []) {
        let x = ox + e.x;
        let y = oy + e.y;
        if (a?.raices.has(e.id)) {
          x += a.dx;
          y += a.dy;
        }
        const w = r?.id === e.id ? r.w : e.w;
        let h = r?.id === e.id ? r.h : e.h;
        const plegado = e.tipo === 'conjunto' && !!e.datos.plegado;
        if (plegado) h = CABECERA;
        this.abs.set(e.id, { x, y, w, h });
        this.prof.set(e.id, d);
        if (oculto) this.ocultos.add(e.id);
        visitar(e.id, x, y, d + 1, oculto || plegado);
      }
    };
    visitar(null, 0, 0, 0, false);
    this.colocarPuntosAnclados();
  }

  // Los puntos pegados a un borde toman su posición de ese borde
  private colocarPuntosAnclados() {
    const a = this.arrastre;
    for (const e of this.el.values()) {
      const an = e.tipo === 'punto' ? e.datos.ancla : null;
      if (!an) continue;
      const r = this.abs.get(an.id);
      if (!r) continue;
      if (this.ocultos.has(an.id)) {
        this.ocultos.add(e.id);
        continue;
      }
      const p = posAncla(r, an);
      let x = p.x - 8;
      let y = p.y - 8;
      if (a?.raices.has(e.id)) {
        x += a.dx;
        y += a.dy;
      }
      this.abs.set(e.id, { x, y, w: 16, h: 16 });
    }
  }

  // El elemento visible que representa a otro: él mismo, o el conjunto plegado que lo oculta
  private visible(id: string): string | null {
    let actual: string | null | undefined = id;
    let vueltas = 0;
    while (actual && this.ocultos.has(actual) && vueltas++ < 100) {
      const e: Elemento | undefined = this.el.get(actual);
      actual = e?.tipo === 'punto' && e.datos.ancla ? e.datos.ancla.id : e?.padre;
    }
    return actual && this.abs.has(actual) ? actual : null;
  }

  private contarDentro(id: string): number {
    let n = 0;
    for (const h of this.hijos.get(id) ?? []) n += 1 + this.contarDentro(h.id);
    return n;
  }

  private contenido(e: Elemento, tirador: boolean): string {
    const d = e.datos;
    const enlace = d.enlace
      ? `<button type="button" class="enlace-el" data-enlace title="Abrir enlace" aria-label="Abrir enlace">${icono('enlace')}</button>`
      : '';
    let html = '';
    switch (e.tipo) {
      case 'titulo':
      case 'texto':
        html = d.texto ? esc(d.texto) : `<span class="vacio-texto">${TEXTO_VACIO[e.tipo]}</span>`;
        break;
      case 'lista':
        html = d.items?.length
          ? `<ul>${d.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
          : `<span class="vacio-texto">${TEXTO_VACIO.lista}</span>`;
        break;
      case 'imagen':
        html = `<img src="/imagenes/${esc(d.archivo)}" alt="${esc(d.pie || 'Imagen')}" loading="lazy" draggable="false">${
          d.pie ? `<figcaption>${esc(d.pie)}</figcaption>` : ''
        }`;
        break;
      case 'conjunto': {
        if (e.proyecto) return this.contenidoTarjeta(e, tirador, enlace);
        const pleg = !!d.plegado;
        html = `<div class="cj-cab">
          <button type="button" class="cj-plegar" data-plegar title="${pleg ? 'Desplegar' : 'Plegar'}" aria-label="${pleg ? 'Desplegar' : 'Plegar'}">${icono(pleg ? 'plegado' : 'desplegado')}</button>
          <span class="cj-nombre">${esc(d.nombre)}</span>${pleg ? `<span class="cj-cuenta">${this.contarDentro(e.id)}</span>` : ''}${enlace}</div>`;
        return html + (tirador && !pleg ? '<div class="tirador" title="Cambiar tamaño"></div>' : '');
      }
    }
    const conTirador = tirador && e.tipo !== 'punto' && e.tipo !== 'titulo';
    return html + enlace + (conTirador ? '<div class="tirador" title="Cambiar tamaño"></div>' : '');
  }

  // Tarjeta de un proyecto: cabecera con su color, nombre y tareas abiertas; debajo, hasta cuatro tareas y el próximo evento
  private contenidoTarjeta(e: Elemento, tirador: boolean, enlace: string): string {
    const d = e.datos;
    const pleg = !!d.plegado;
    const p = estado.proyectos.find((x) => x.id === e.proyecto);
    const r = this.resumen[e.proyecto!];
    const cuentas = r
      ? `<span class="cj-cuenta" title="Tareas abiertas">${r.pendientes}</span>${r.atrasadas ? `<span class="cj-cuenta atrasadas" title="Tareas atrasadas">${r.atrasadas}</span>` : ''}`
      : '';
    let html = `<div class="cj-cab tj-cab">
      <button type="button" class="cj-plegar" data-plegar title="${pleg ? 'Desplegar' : 'Plegar'}" aria-label="${pleg ? 'Desplegar' : 'Plegar'}">${icono(pleg ? 'plegado' : 'desplegado')}</button>
      <span class="punto"></span><span class="cj-nombre">${esc(d.nombre)}</span>${p?.estado === 'parado' ? '<span class="tj-estado">parado</span>' : ''}
      ${pleg ? `<span class="cj-cuenta" title="Elementos dentro">${this.contarDentro(e.id)}</span>` : cuentas}
      <button type="button" class="tj-abrir" data-abrir title="Abrir el proyecto" aria-label="Abrir el proyecto">${icono('abrir')}</button>${enlace}</div>`;
    if (!pleg) {
      const h = hoy();
      const tareas = (r?.tareas ?? [])
        .map((t) => `<li class="${t.fecha && t.fecha < h ? 'atrasada' : ''}${t.estado === 'en_curso' ? ' en-curso' : ''}"><span class="t">${esc(t.texto)}</span>${t.fecha ? `<span class="f">${esc(fechaCorta(t.fecha))}</span>` : ''}</li>`)
        .join('');
      const mas = r && r.pendientes > r.tareas.length ? `<li class="mas">y ${r.pendientes - r.tareas.length} más</li>` : '';
      const vacio = r && !r.pendientes ? '<li class="vacio">Sin tareas abiertas</li>' : '';
      const ev = r?.proximo;
      const prox = ev
        ? `<div class="tj-proximo"><span class="f">${esc(fechaCorta(ev.inicio.slice(0, 10)))}${horaDe(ev.inicio) ? ` ${horaDe(ev.inicio)}` : ''}</span><span class="t">${esc(ev.titulo)}</span></div>`
        : '<div class="tj-proximo vacio">Sin eventos próximos</div>';
      html += `<div class="tj-resumen"><ul>${tareas}${mas}${vacio}</ul>${prox}</div>`;
    }
    // rótulo grande encima de la tarjeta: se ve con el lienzo alejado (mismo tamaño en pantalla con cualquier zoom)
    html += `<div class="tj-rotulo" aria-hidden="true"><span class="punto"></span>${esc(d.nombre)}</div>`;
    return html + (tirador && !pleg ? '<div class="tirador" title="Cambiar tamaño"></div>' : '');
  }

  private render() {
    if (!this.cargado || this.cerrado) return;
    this.calcular();
    const a = this.arrastre;
    const ids = [...this.sel].filter((i) => this.el.has(i));
    const unico = ids.length === 1 ? ids[0] : null;
    const vivos = new Set<string>();
    for (const [id, e] of this.el) {
      const r = this.abs.get(id);
      if (!r) continue;
      vivos.add(id);
      let n = this.nodos.get(id);
      if (!n) {
        n = document.createElement('div');
        n.dataset.id = id;
        this.mundo.append(n);
        this.nodos.set(id, n);
      }
      if (this.ocultos.has(id)) {
        n.style.display = 'none';
        continue;
      }
      n.style.display = '';
      const enArrastre = !!a?.sub.has(id);
      const proyecto = e.proyecto ? estado.proyectos.find((x) => x.id === e.proyecto) : null;
      n.className =
        `el el-${e.tipo}` +
        (e.proyecto ? ` tarjeta ${colorDe(proyecto?.color ?? '')}` : '') +
        (this.novedades.has(id) ? ' novedad' : '') +
        (e.tipo === 'conjunto' && e.datos.plegado ? ' plegado' : '') +
        (this.sel.has(id) ? ' sel' : '') +
        (enArrastre ? ' arrastrando' : '') +
        (a?.destino === id ? ' destino' : '') +
        (this.provisional?.destino === id ? ' destino-union' : '') +
        (this.origenFlecha === id ? ' origen-flecha' : '');
      n.style.left = `${r.x}px`;
      n.style.top = `${r.y}px`;
      // el título toma el ancho de su texto; al editarlo, un ancho cómodo para escribir
      n.style.width = e.tipo === 'titulo' ? (this.editando === id ? `${Math.max(r.w, 360)}px` : '') : `${r.w}px`;
      n.style.height = TEXTUALES.has(e.tipo) ? '' : `${r.h}px`;
      const d = this.prof.get(id) ?? 0;
      n.style.zIndex = String(
        e.tipo === 'conjunto' ? (enArrastre ? 200 : 1) + d : e.tipo === 'punto' ? 160 : enArrastre ? 300 : 100 + d,
      );
      aplicarEstilo(n, e);
      if (this.editando !== id) {
        let extra = e.tipo === 'conjunto' && e.datos.plegado ? `|${this.contarDentro(id)}` : '';
        if (e.proyecto) extra += `|${JSON.stringify(this.resumen[e.proyecto] ?? null)}|${proyecto?.estado ?? ''}`;
        const firma = JSON.stringify(e.datos) + extra + (unico === id ? '|t' : '');
        if (this.firmas.get(id) !== firma) {
          this.firmas.set(id, firma);
          n.innerHTML = this.contenido(e, unico === id);
        }
      }
    }
    for (const [id, n] of this.nodos) {
      if (!vivos.has(id)) {
        n.remove();
        this.nodos.delete(id);
        this.firmas.delete(id);
      }
    }
    // Tamaño real del texto: se usa para las flechas y se guarda si cambia
    for (const [id, e] of this.el) {
      if (!TEXTUALES.has(e.tipo) || this.ocultos.has(id)) continue;
      const n = this.nodos.get(id);
      const r = this.abs.get(id);
      if (!n || !r) continue;
      const h = n.offsetHeight;
      r.h = h;
      if (e.tipo === 'titulo') r.w = n.offsetWidth;
      if (this.editando === id) continue;
      if (Math.abs(h - e.h) > 2 || (e.tipo === 'titulo' && Math.abs(r.w - e.w) > 2)) {
        this.pedirMedida(id, { h, ...(e.tipo === 'titulo' ? { w: r.w } : {}) });
      }
    }
    this.colocarPuntosAnclados();
    for (const [id, e] of this.el) {
      if (e.tipo !== 'punto' || !e.datos.ancla || this.ocultos.has(id)) continue;
      const r = this.abs.get(id)!;
      const n = this.nodos.get(id)!;
      n.style.left = `${r.x}px`;
      n.style.top = `${r.y}px`;
    }
    this.dibujarFlechas();
    this.mundo.style.transform = `translate(${this.cam.x}px, ${this.cam.y}px) scale(${this.cam.z})`;
    this.mundo.style.setProperty('--z', String(this.cam.z));
    this.area.classList.toggle('lejos', this.cam.z < 0.6);
    aplicarFondo(this.area, this.estiloLienzo, this.cam);
    this.zoomTxt.textContent = `${Math.round(this.cam.z * 100)} %`;
    this.area.classList.toggle('modo-flecha', this.modo === 'flecha');
    this.pintarUi();
    this.pintarMapa();
    this.pintarEstado();
    this.pintarHerramientas();
    if (!this.panelIndice.classList.contains('oculto')) this.pintarIndice();
  }

  private pintarEstado() {
    if (this.el.size) {
      this.estado.classList.add('oculto');
      return;
    }
    this.estado.classList.remove('oculto');
    this.estado.classList.add('bienvenida');
    this.estado.innerHTML = `<div class="caja"><h2>Tu lienzo está listo</h2>
      <p>Pon la tarjeta de un proyecto, un título, un texto o una caja con la barra de arriba, o haz doble clic en cualquier sitio para escribir.</p></div>`;
  }

  // Extremo de una flecha en un elemento: el centro si es un punto, el borde si es una caja
  private extremo(id: string, hacia: P, hueco: number): P & { lado: Lado | null } {
    const r = this.abs.get(id)!;
    const e = this.el.get(id)!;
    if (e.tipo === 'punto') return { ...centro(r), lado: e.datos.ancla?.lado ?? null };
    return bordeHacia(r, hacia, hueco);
  }

  private dibujarFlechas() {
    const partes: string[] = [];
    const hechas = new Set<string>();
    this.mediosCx.clear();
    for (const c of this.cx.values()) {
      const da = this.visible(c.desde);
      const db = this.visible(c.hasta);
      if (!da || !db || da === db) continue;
      // con conjuntos plegados, varias flechas pueden acabar iguales: se dibuja una
      const clave = `${da}|${db}`;
      if ((da !== c.desde || db !== c.hasta) && hechas.has(clave)) continue;
      hechas.add(clave);
      const st = c.estilo ?? {};
      const puntas = st.puntas ?? (c.flecha ? 'fin' : 'ninguna');
      const p1 = this.extremo(da, centro(this.abs.get(db)!), 4);
      const p2 = this.extremo(db, centro(this.abs.get(da)!), puntas === 'ninguna' ? 4 : 5);
      // un punto pegado al borde de su destino ya está en él: no hace falta línea, solo su texto
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 10) {
        if (c.texto) {
          const lado = p1.lado ?? 'n';
          const dx = lado === 'e' ? 14 : lado === 'o' ? -14 : 0;
          const dy = lado === 's' ? 24 : lado === 'n' ? -14 : 4;
          const ancla = lado === 'e' ? 'start' : lado === 'o' ? 'end' : 'middle';
          partes.push(`<text x="${(p1.x + dx).toFixed(1)}" y="${(p1.y + dy).toFixed(1)}" text-anchor="${ancla}">${esc(c.texto)}</text>`);
        }
        continue;
      }
      const sel = this.selCx === c.id;
      const t = trazado(p1, p1.lado, p2, p2.lado, st.forma ?? 'recta');
      const color = colorFlecha(st, sel);
      const tam = 9 + (st.grosor ?? 2) * 1.5;
      partes.push(`<path class="cx${sel ? ' sel' : ''}" d="${t.d}" style="stroke:${color};${estiloFlecha(st, sel)}"/>`);
      if (puntas !== 'ninguna') partes.push(`<path class="punta" d="${punta(p2, t.dirFin, tam)}" style="fill:${color}"/>`);
      if (puntas === 'ambas') partes.push(`<path class="punta" d="${punta(p1, t.dirIni, tam)}" style="fill:${color}"/>`);
      partes.push(`<path class="golpe" data-cx="${c.id}" d="${t.d}"/>`);
      if (c.texto) {
        partes.push(
          `<text x="${t.medio.x.toFixed(1)}" y="${(t.medio.y - 8).toFixed(1)}" text-anchor="middle">${esc(c.texto)}</text>`,
        );
      }
      this.mediosCx.set(c.id, t.medio);
    }
    const pv = this.provisional;
    if (pv && this.abs.has(pv.desde)) {
      const fin = pv.destino ? this.extremo(pv.destino, centro(this.abs.get(pv.desde)!), 5) : { ...pv.hasta, lado: null };
      const ini = this.extremo(pv.desde, fin, 4);
      const t = trazado(ini, ini.lado, fin, fin.lado, 'recta');
      partes.push(`<path class="cx provisional" d="${t.d}"/>`);
      partes.push(`<path class="punta" d="${punta(fin, t.dirFin, 12)}" style="fill:var(--c-flecha-sel)"/>`);
    }
    this.capaFlechas.innerHTML = partes.join('');
  }

  // Tiradores para unir y botón de editar, en coordenadas de pantalla (no cambian de tamaño con el zoom)
  private pintarUi() {
    const z = this.cam.z;
    const pant = (x: number, y: number) => ({ x: x * z + this.cam.x, y: y * z + this.cam.y });
    const partes: string[] = [];
    const quieto = !this.arrastre && !this.redim && !this.editando && this.gesto?.tipo !== 'tirar' && !this.pellizco;
    const ids = [...this.sel].filter((i) => this.abs.has(i) && !this.ocultos.has(i));
    const boton = (p: P) =>
      `<button type="button" class="boton-editar" style="left:${p.x}px;top:${p.y}px" title="Editar aspecto" aria-label="Editar aspecto">${icono('editar')}</button>`;
    if (quieto && ids.length === 1) {
      const id = ids[0];
      const r = this.abs.get(id)!;
      const e = this.el.get(id)!;
      const a = pant(r.x, r.y);
      const b = pant(r.x + r.w, r.y + r.h);
      const tir = (lado: string, x: number, y: number) =>
        `<div class="tirador-union" data-lado="${lado}" style="left:${x}px;top:${y}px" title="Arrastra para unir con otro elemento"></div>`;
      if (e.tipo === 'punto') partes.push(tir('e', b.x + 16, (a.y + b.y) / 2));
      else {
        const cxp = (a.x + b.x) / 2;
        const cyp = (a.y + b.y) / 2;
        partes.push(tir('n', cxp, a.y - 16), tir('s', cxp, b.y + 16), tir('e', b.x + 16, cyp), tir('o', a.x - 16, cyp));
      }
      partes.push(boton({ x: b.x + 6, y: a.y - 38 }));
    } else if (quieto && ids.length > 1) {
      const rs = ids.map((i) => this.abs.get(i)!);
      const b = pant(Math.max(...rs.map((r) => r.x + r.w)), Math.min(...rs.map((r) => r.y)));
      partes.push(boton({ x: b.x + 6, y: b.y - 38 }));
    } else if (quieto && this.selCx && this.mediosCx.has(this.selCx)) {
      const m = this.mediosCx.get(this.selCx)!;
      const p = pant(m.x, m.y);
      partes.push(boton({ x: p.x + 10, y: p.y - 44 }));
    }
    const html = partes.join('');
    if (this.capaUi.dataset.html !== html) {
      this.capaUi.dataset.html = html;
      this.capaUi.innerHTML = html;
    }
  }

  // Mapa del lienzo: todo lo visible en pequeño y un recuadro con la zona que se está viendo
  private pintarMapa() {
    const cv = this.minimapa;
    const visible = this.verMapa && this.el.size > 0;
    cv.classList.toggle('oculto', !visible);
    this.raiz.querySelector('[data-a=mapa]')!.setAttribute('aria-pressed', String(this.verMapa));
    if (!visible) return;
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // zona del mundo que se ve ahora
    const vista = {
      x: -this.cam.x / this.cam.z,
      y: -this.cam.y / this.cam.z,
      w: this.area.clientWidth / this.cam.z,
      h: this.area.clientHeight / this.cam.z,
    };
    const rs = [...this.abs].filter(([id]) => !this.ocultos.has(id));
    let x1 = vista.x;
    let y1 = vista.y;
    let x2 = vista.x + vista.w;
    let y2 = vista.y + vista.h;
    for (const [, r] of rs) {
      x1 = Math.min(x1, r.x);
      y1 = Math.min(y1, r.y);
      x2 = Math.max(x2, r.x + r.w);
      y2 = Math.max(y2, r.y + r.h);
    }
    const margen = 8;
    const s = Math.min((W - 2 * margen) / Math.max(x2 - x1, 1), (H - 2 * margen) / Math.max(y2 - y1, 1));
    const mx = (W - (x2 - x1) * s) / 2;
    const my = (H - (y2 - y1) * s) / 2;
    this.mapaEscala = { s, ox: x1, oy: y1, mx, my };
    const a = (x: number, y: number) => [(x - x1) * s + mx, (y - y1) * s + my];
    const css = getComputedStyle(this.area);
    const v = (n: string) => css.getPropertyValue(n).trim();
    // conjuntos primero (de fuera adentro), después lo demás
    const orden = rs.sort(([ia], [ib]) => {
      const ca = this.el.get(ia)!.tipo === 'conjunto' ? 0 : 1;
      const cb = this.el.get(ib)!.tipo === 'conjunto' ? 0 : 1;
      return ca - cb || (this.prof.get(ia) ?? 0) - (this.prof.get(ib) ?? 0);
    });
    for (const [id, r] of orden) {
      const e = this.el.get(id)!;
      const [px, py] = a(r.x, r.y);
      const pw = Math.max(r.w * s, 2);
      const ph = Math.max(r.h * s, 2);
      if (e.tipo === 'conjunto') {
        ctx.fillStyle = v('--c-conjunto');
        ctx.strokeStyle = v('--c-conjunto-borde');
        ctx.lineWidth = 1;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      } else {
        ctx.fillStyle = e.tipo === 'punto' ? v('--c-acento') : this.sel.has(id) ? v('--c-activo') : v('--c-borde-fuerte');
        ctx.fillRect(px, py, pw, ph);
      }
    }
    const [vx, vy] = a(vista.x, vista.y);
    ctx.strokeStyle = v('--c-activo');
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = v('--c-activo');
    ctx.fillRect(vx, vy, vista.w * s, vista.h * s);
    ctx.globalAlpha = 1;
    ctx.strokeRect(vx, vy, vista.w * s, vista.h * s);
  }

  private pintarHerramientas() {
    const b = this.anfitrion.botones;
    const n = [...this.sel].filter((id) => this.el.has(id)).length;
    const pulsado = (x: HTMLButtonElement | undefined, si: boolean) => {
      if (!x) return;
      x.classList.toggle('on', si);
      x.setAttribute('aria-pressed', String(si));
    };
    if (b.unir) b.unir.disabled = n < 2;
    if (b.borrar) b.borrar.disabled = !n && !this.selCx;
    if (b.deshacer) b.deshacer.disabled = !this.historial.length;
    if (b.rehacer) b.rehacer.disabled = !this.rehacerPila.length;
    pulsado(b.flecha, this.modo === 'flecha');
    pulsado(b.seleccionar, this.modo === 'multi');
    pulsado(b.indice, !this.panelIndice.classList.contains('oculto'));
    if (b.conjunto) {
      const t = n >= 2 ? 'Meter lo seleccionado en una caja nueva' : 'Caja';
      b.conjunto.title = t;
      b.conjunto.setAttribute('aria-label', t);
    }
    const texto = this.selCx ? 'Flecha seleccionada' : n ? `${n} ${n === 1 ? 'elemento seleccionado' : 'elementos seleccionados'}` : `${this.el.size} elementos`;
    if (texto !== this.textoSeleccion) {
      this.textoSeleccion = texto;
      this.anfitrion.alCambiarSeleccion(texto);
    }
  }
  private textoSeleccion = '';

  // Guarda el tamaño real medido en pantalla (sin pasar por el historial)
  private pedirMedida(id: string, m: { w?: number; h: number }) {
    this.medidas.set(id, m);
    clearTimeout(this.temporizadorMedidas);
    this.temporizadorMedidas = window.setTimeout(async () => {
      const lote = [...this.medidas];
      this.medidas.clear();
      for (const [eid, med] of lote) {
        const e = this.el.get(eid);
        if (!e || (Math.abs(e.h - med.h) <= 2 && (med.w === undefined || Math.abs(e.w - med.w) <= 2))) continue;
        try {
          const r = await api.cambiar(this.id, eid, med);
          this.aplicar(r.eventos);
        } catch {
          /* la medida se repetirá en el siguiente dibujo */
        }
      }
    }, 250);
  }

  // ---------- Utilidades de posición ----------
  private posArea(ev: { clientX: number; clientY: number }): P {
    const r = this.area.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }
  private aMundo(p: P): P {
    return { x: (p.x - this.cam.x) / this.cam.z, y: (p.y - this.cam.y) / this.cam.z };
  }
  private ancestros(id: string): string[] {
    const out: string[] = [];
    let p = this.el.get(id)?.padre;
    while (p && this.el.has(p) && !out.includes(p)) {
      out.push(p);
      p = this.el.get(p)!.padre;
    }
    return out;
  }
  private descendientes(id: string, en = new Set<string>()): Set<string> {
    en.add(id);
    for (const h of this.hijos.get(id) ?? []) this.descendientes(h.id, en);
    return en;
  }
  // El conjunto más profundo (visible y desplegado) que contiene un punto del mundo
  private conjuntoEn(p: P, excluir: Set<string>): string | null {
    let mejor: string | null = null;
    let prof = -1;
    for (const e of this.el.values()) {
      if (e.tipo !== 'conjunto' || excluir.has(e.id) || this.ocultos.has(e.id)) continue;
      const r = this.abs.get(e.id);
      if (!r || p.x < r.x || p.y < r.y || p.x > r.x + r.w || p.y > r.y + r.h) continue;
      const d = this.prof.get(e.id) ?? 0;
      if (d > prof) {
        prof = d;
        mejor = e.id;
      }
    }
    return mejor;
  }
  // El elemento que hay bajo un punto: primero puntos, después cajas y por último conjuntos
  private elementoEn(p: P, excluir: Set<string>): string | null {
    let mejor: string | null = null;
    let nota = -1;
    for (const [id, r] of this.abs) {
      if (excluir.has(id) || this.ocultos.has(id)) continue;
      const e = this.el.get(id)!;
      const m = e.tipo === 'punto' ? 8 / this.cam.z : 0;
      if (p.x < r.x - m || p.y < r.y - m || p.x > r.x + r.w + m || p.y > r.y + r.h + m) continue;
      const d = this.prof.get(id) ?? 0;
      const n = e.tipo === 'punto' ? 3000 : e.tipo === 'conjunto' ? d : 1000 + d;
      if (n > nota) {
        nota = n;
        mejor = id;
      }
    }
    return mejor;
  }
  // Dónde se pega un punto que se suelta en p: dentro o cerca de una caja, o cerca del borde de un conjunto
  private anclaPara(p: P, excluir: Set<string>) {
    const tol = 14 / this.cam.z;
    let mejor: string | null = null;
    let nota = Infinity;
    for (const [id, r] of this.abs) {
      if (excluir.has(id) || this.ocultos.has(id)) continue;
      const e = this.el.get(id)!;
      if (e.tipo === 'punto') continue;
      const { dist, dentro } = distanciaBorde(r, p);
      const vale = e.tipo === 'conjunto' ? dist <= tol : dentro || dist <= tol;
      if (!vale) continue;
      const n = (e.tipo === 'conjunto' ? 1000 : 0) + dist - (this.prof.get(id) ?? 0);
      if (n < nota) {
        nota = n;
        mejor = id;
      }
    }
    if (!mejor) return null;
    return { ...puntoEnBorde(this.abs.get(mejor)!, p), id: mejor };
  }

  // ---------- Cámara ----------
  private zoomEn(p: P, z: number) {
    z = clamp(z, ZOOM_MIN, ZOOM_MAX);
    const w = this.aMundo(p);
    this.cam = { x: p.x - w.x * z, y: p.y - w.y * z, z };
    this.programar();
    this.guardarCamaraPronto();
  }
  private encuadrar(r: Rect, zMax = 1) {
    const W = this.area.clientWidth;
    const H = this.area.clientHeight;
    const margen = W < 720 ? 24 : 64;
    const abajo = 96;
    const z = clamp(Math.min((W - 2 * margen) / Math.max(r.w, 1), (H - margen - abajo) / Math.max(r.h, 1)), ZOOM_MIN, zMax);
    this.cam = { z, x: W / 2 - (r.x + r.w / 2) * z, y: (H - abajo + margen) / 2 - (r.y + r.h / 2) * z };
    this.programar();
    this.guardarCamaraPronto();
  }
  private verTodo() {
    this.calcular();
    const rs = [...this.abs].filter(([id]) => !this.ocultos.has(id)).map(([, r]) => r);
    if (!rs.length) {
      this.cam = { x: this.area.clientWidth / 2, y: this.area.clientHeight / 3, z: 1 };
      this.programar();
      return;
    }
    const x = Math.min(...rs.map((r) => r.x));
    const y = Math.min(...rs.map((r) => r.y));
    this.encuadrar({ x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y });
  }
  private enfocar(id: string) {
    this.calcular();
    const v = this.visible(id) ?? id;
    const r = this.abs.get(v);
    if (!r) return;
    this.encuadrar({ x: r.x - 40, y: r.y - 40, w: r.w + 80, h: r.h + 80 }, 1.25);
    this.sel = new Set([v]);
    this.selCx = null;
    if (this.area.clientWidth < 720) this.panelIndice.classList.add('oculto');
  }
  private guardarCamaraPronto() {
    clearTimeout(this.temporizadorCamara);
    this.temporizadorCamara = window.setTimeout(() => this.guardarCamara(), 400);
  }
  private guardarCamara() {
    if (this.cargado) localStorage.setItem(`lienzo-cam-${this.id}`, JSON.stringify(this.cam));
  }

  // ---------- Gestos ----------
  private alPulsar = (ev: PointerEvent) => {
    const t = ev.target as HTMLElement;
    if (t.closest('.herramientas, .zoom, .indice, .editor, .editor-cx, .panel-estilo, .estado-lienzo:not(.bienvenida)')) return;
    // botones dentro del lienzo: se atienden con su clic
    if (t.closest('.boton-editar, [data-plegar], [data-enlace], [data-abrir]')) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0 && ev.button !== 1) return;
    if (this.panel.abierto) this.panel.cerrar();
    if (this.editando) this.terminarEdicion(true);
    const p = this.posArea(ev);
    this.punteros.set(ev.pointerId, p);
    this.area.setPointerCapture(ev.pointerId);
    if (this.punteros.size === 2) {
      // dos dedos: zoom con pellizco
      this.cancelarGesto();
      const [a, b] = [...this.punteros.values()];
      this.pellizco = {
        d0: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        z0: this.cam.z,
        m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        cam0: { x: this.cam.x, y: this.cam.y },
      };
      return;
    }
    if (this.punteros.size > 2) return;
    const marq = ev.shiftKey || this.modo === 'multi';
    if (ev.button === 1) {
      this.gesto = { tipo: 'fondo', conj: null, p0: p, cam0: { ...this.cam }, mov: false, marq: false };
      return;
    }
    if (t.closest('.tirador-union')) {
      const id = [...this.sel][0];
      if (id) this.gesto = { tipo: 'tirar', id, p0: p, mov: false };
      return;
    }
    if (t.closest('.tirador')) {
      const id = t.closest<HTMLElement>('[data-id]')!.dataset.id!;
      const r = this.abs.get(id)!;
      this.gesto = { tipo: 'redim', id, p0: p, w0: r.w, h0: r.h };
      return;
    }
    const golpe = t.closest<SVGElement>('[data-cx]');
    if (golpe) {
      this.gesto = { tipo: 'cx', id: golpe.dataset.cx!, p0: p };
      return;
    }
    const n = t.closest<HTMLElement>('[data-id]');
    if (n) {
      const id = n.dataset.id!;
      const e = this.el.get(id);
      if (e?.tipo === 'conjunto' && !e.datos.plegado && !t.closest('.cj-cab')) {
        this.gesto = { tipo: 'fondo', conj: id, p0: p, cam0: { ...this.cam }, mov: false, marq };
        return;
      }
      const g: Gesto = { tipo: 'el', id, p0: p, mov: false, shift: ev.shiftKey || ev.ctrlKey || ev.metaKey };
      if (ev.pointerType !== 'mouse') {
        // mantener pulsado: añadir o quitar de la selección
        g.largo = window.setTimeout(() => {
          if (this.gesto === g && !g.mov) {
            g.largoHecho = true;
            this.alternarSel(id);
            navigator.vibrate?.(10);
          }
        }, 500);
      }
      this.gesto = g;
      return;
    }
    this.gesto = { tipo: 'fondo', conj: null, p0: p, cam0: { ...this.cam }, mov: false, marq };
  };

  private alMover = (ev: PointerEvent) => {
    if (!this.punteros.has(ev.pointerId)) return;
    const p = this.posArea(ev);
    this.punteros.set(ev.pointerId, p);
    if (this.pellizco) {
      const [a, b] = [...this.punteros.values()];
      if (!b) return;
      const pc = this.pellizco;
      const z = clamp((pc.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / pc.d0, ZOOM_MIN, ZOOM_MAX);
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const w = { x: (pc.m0.x - pc.cam0.x) / pc.z0, y: (pc.m0.y - pc.cam0.y) / pc.z0 };
      this.cam = { x: m.x - w.x * z, y: m.y - w.y * z, z };
      this.programar();
      return;
    }
    const g = this.gesto;
    if (!g) return;
    const dx = p.x - g.p0.x;
    const dy = p.y - g.p0.y;
    const lejos = Math.hypot(dx, dy) > (ev.pointerType === 'mouse' ? 4 : 10);
    if (g.tipo === 'el') {
      if (!g.mov && lejos) {
        clearTimeout(g.largo);
        g.mov = true;
        this.empezarArrastre(g.id, g.shift || !!g.largoHecho);
        this.area.classList.add('moviendo');
      }
      if (g.mov && this.arrastre) {
        this.arrastre.dx = dx / this.cam.z;
        this.arrastre.dy = dy / this.cam.z;
        this.arrastre.destino = this.conjuntoEn(this.aMundo(p), this.arrastre.sub);
        this.programar();
      }
    } else if (g.tipo === 'tirar') {
      if (!g.mov && lejos) g.mov = true;
      if (g.mov) {
        const w = this.aMundo(p);
        this.provisional = { desde: g.id, hasta: w, destino: this.elementoEn(w, new Set([g.id])) };
        this.programar();
      }
    } else if (g.tipo === 'fondo') {
      if (!g.mov && lejos) g.mov = true;
      if (!g.mov) return;
      if (g.marq) {
        const x = Math.min(g.p0.x, p.x);
        const y = Math.min(g.p0.y, p.y);
        Object.assign(this.marquesina.style, {
          left: `${x}px`,
          top: `${y}px`,
          width: `${Math.abs(dx)}px`,
          height: `${Math.abs(dy)}px`,
        });
        this.marquesina.classList.remove('oculto');
      } else {
        this.cam.x = g.cam0.x + dx;
        this.cam.y = g.cam0.y + dy;
        this.area.classList.add('moviendo');
        this.programar();
      }
    } else if (g.tipo === 'redim') {
      const e = this.el.get(g.id);
      if (!e) return;
      const min = e.tipo === 'conjunto' ? { w: 160, h: 100 } : e.tipo === 'imagen' ? { w: 40, h: 40 } : { w: 120, h: 24 };
      const w = Math.max(min.w, g.w0 + dx / this.cam.z);
      let h = Math.max(min.h, g.h0 + dy / this.cam.z);
      if (e.tipo === 'imagen') h = (w * g.h0) / g.w0;
      this.redim = { id: g.id, w: Math.round(w), h: Math.round(h) };
      this.programar();
    }
  };

  private alSoltar = (ev: PointerEvent) => {
    if (!this.punteros.has(ev.pointerId)) return;
    this.punteros.delete(ev.pointerId);
    if (this.pellizco) {
      if (this.punteros.size < 2) {
        this.pellizco = null;
        this.guardarCamaraPronto();
      }
      this.gesto = null;
      return;
    }
    const g = this.gesto;
    this.gesto = null;
    this.area.classList.remove('moviendo');
    this.marquesina.classList.add('oculto');
    if (!g) return;
    const p = this.posArea(ev);
    if (g.tipo === 'el') {
      clearTimeout(g.largo);
      if (g.mov) this.soltarArrastre();
      else if (!g.largoHecho) this.tocar(g.id, g.shift, p);
    } else if (g.tipo === 'fondo') {
      if (!g.mov) this.tocarFondo(g.conj, p, ev.shiftKey);
      else if (g.marq) this.seleccionarZona(g.p0, p, ev.shiftKey || this.modo === 'multi');
      else this.guardarCamaraPronto();
    } else if (g.tipo === 'tirar') {
      if (g.mov) this.terminarUnion();
      else this.programar();
    } else if (g.tipo === 'redim') this.soltarRedim();
    else if (g.tipo === 'cx') this.tocarCx(g.id, p);
  };

  private alCancelar = (ev: PointerEvent) => {
    this.punteros.delete(ev.pointerId);
    this.cancelarGesto();
    this.pellizco = null;
  };

  private cancelarGesto() {
    const g = this.gesto;
    if (g?.tipo === 'el') clearTimeout(g.largo);
    this.gesto = null;
    this.arrastre = null;
    this.redim = null;
    this.provisional = null;
    this.marquesina.classList.add('oculto');
    this.area.classList.remove('moviendo');
    this.programar();
  }

  // Clics en botones dentro del lienzo: editar aspecto, plegar y abrir enlace
  private alClic = (ev: MouseEvent) => {
    const t = ev.target as HTMLElement;
    if (t.closest('.boton-editar')) {
      const b = t.closest<HTMLElement>('.boton-editar')!.getBoundingClientRect();
      const a = this.area.getBoundingClientRect();
      this.abrirPanel({ x: b.right - a.left, y: b.top - a.top });
      return;
    }
    const nodo = t.closest<HTMLElement>('[data-id]');
    if (!nodo) return;
    const id = nodo.dataset.id!;
    if (t.closest('[data-plegar]')) {
      const e = this.el.get(id);
      if (e) this.ejecutar(() => api.cambiar(this.id, id, { datos: { plegado: !e.datos.plegado } }));
    } else if (t.closest('[data-enlace]')) this.seguirEnlace(this.el.get(id)?.datos.enlace);
    else if (t.closest('[data-abrir]')) {
      const p = this.el.get(id)?.proyecto;
      if (p) this.anfitrion.abrirProyecto(p);
    }
  };

  private alRueda = (ev: WheelEvent) => {
    if ((ev.target as HTMLElement).closest('.indice, .herramientas, .panel-estilo')) return;
    ev.preventDefault();
    const p = this.posArea(ev);
    const raton = ev.deltaMode !== 0 || (ev.deltaX === 0 && Math.abs(ev.deltaY) >= 50 && Number.isInteger(ev.deltaY));
    if (ev.ctrlKey || ev.metaKey || raton) {
      this.zoomEn(p, this.cam.z * Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015)));
    } else {
      this.cam.x -= ev.deltaX;
      this.cam.y -= ev.deltaY;
      this.programar();
      this.guardarCamaraPronto();
    }
  };

  private esDoble(clave: string, p: P) {
    const ahora = Date.now();
    const u = this.ultimoToque;
    const doble = u.clave === clave && ahora - u.t < 400 && Math.hypot(u.p.x - p.x, u.p.y - p.y) < 24;
    this.ultimoToque = { clave: doble ? '' : clave, t: ahora, p };
    return doble;
  }

  private alternarSel(id: string) {
    if (this.sel.has(id)) this.sel.delete(id);
    else this.sel.add(id);
    this.selCx = null;
    this.programar();
  }

  private async tocar(id: string, shift: boolean, p: P) {
    if (this.modo === 'flecha') return this.tocarEnModoFlecha(id);
    if (this.esDoble(id, p)) {
      this.sel = new Set([id]);
      this.selCx = null;
      this.render();
      const e = this.el.get(id);
      if (e?.tipo === 'imagen') return this.editarPie(id);
      return this.editar(id);
    }
    if (shift || this.modo === 'multi') this.alternarSel(id);
    else {
      this.sel = new Set([id]);
      this.selCx = null;
      this.programar();
    }
  }

  private async tocarEnModoFlecha(id: string) {
    if (!this.origenFlecha) {
      this.origenFlecha = id;
      aviso('Ahora toca el destino de la flecha.');
    } else if (this.origenFlecha !== id) {
      const o = this.origenFlecha;
      this.origenFlecha = null;
      this.modo = 'normal';
      await this.ejecutar(() => api.conectar(this.id, o, id));
    }
    this.programar();
  }

  private tocarFondo(conj: string | null, p: P, shift: boolean) {
    if (this.modo === 'flecha') {
      if (conj) this.tocarEnModoFlecha(conj);
      return;
    }
    if (this.esDoble(`fondo:${conj ?? ''}`, p)) {
      this.crear('texto', this.aMundo(p));
      return;
    }
    if (conj) {
      if (shift || this.modo === 'multi') this.alternarSel(conj);
      else this.sel = new Set([conj]);
    } else if (!shift && this.modo !== 'multi') this.sel.clear();
    this.selCx = null;
    this.programar();
  }

  private tocarCx(id: string, p: P) {
    this.sel.clear();
    this.selCx = id;
    this.programar();
    if (this.esDoble(`cx:${id}`, p)) this.editarEtiqueta(id, p);
  }

  private seleccionarZona(a: P, b: P, sumar: boolean) {
    const m1 = this.aMundo({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) });
    const m2 = this.aMundo({ x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) });
    if (!sumar) this.sel.clear();
    for (const [id, r] of this.abs) {
      if (this.ocultos.has(id)) continue;
      if (r.x >= m1.x && r.y >= m1.y && r.x + r.w <= m2.x && r.y + r.h <= m2.y) this.sel.add(id);
    }
    this.selCx = null;
    this.programar();
  }

  // ---------- Unir arrastrando desde un tirador ----------
  private async terminarUnion() {
    const pv = this.provisional;
    this.provisional = null;
    if (!pv) return;
    if (pv.destino) {
      await this.ejecutar(() => api.conectar(this.id, pv.desde, pv.destino!));
      this.programar();
      return;
    }
    // soltado en vacío: se crea un punto ahí, unido al origen
    const c = this.conjuntoEn(pv.hasta, new Set());
    const o = c ? this.abs.get(c)! : { x: 0, y: 0 };
    const r = await this.ejecutar(async () => {
      const r1 = await api.crear(this.id, {
        tipo: 'punto',
        padre: c,
        x: Math.round(pv.hasta.x - o.x - 8),
        y: Math.round(pv.hasta.y - o.y - 8),
        datos: {},
      });
      const r2 = await api.conectar(this.id, pv.desde, r1.resultado.id);
      return { eventos: [...r1.eventos, ...r2.eventos], resultado: r1.resultado };
    });
    if (r) this.sel = new Set([(r.resultado as Elemento).id]);
    this.programar();
  }

  // ---------- Arrastrar y cambiar tamaño ----------
  private empezarArrastre(id: string, sumar: boolean) {
    if (!this.sel.has(id)) {
      if (sumar || this.modo === 'multi') this.sel.add(id);
      else this.sel = new Set([id]);
    }
    this.selCx = null;
    const ids = [...this.sel].filter((i) => this.el.has(i));
    const elegidos = new Set(ids);
    const raices = new Set(ids.filter((i) => !this.ancestros(i).some((a) => elegidos.has(a))));
    const sub = new Set<string>();
    for (const r of raices) this.descendientes(r, sub);
    this.arrastre = { raices, sub, dx: 0, dy: 0, destino: null };
  }

  private soltarArrastre() {
    const a = this.arrastre;
    if (!a) return;
    if (Math.abs(a.dx) < 1 && Math.abs(a.dy) < 1) {
      this.arrastre = null;
      this.programar();
      return;
    }
    this.calcular();
    const cambios: { id: string; d: CambioElemento }[] = [];
    const solo = a.raices.size === 1 ? this.el.get([...a.raices][0]) : null;
    const ancla = solo?.tipo === 'punto' ? this.anclaPara(centro(this.abs.get(solo.id)!), a.sub) : null;
    if (solo && ancla) {
      // un punto soltado sobre una caja o junto a un borde se pega a ese borde
      const destino = this.el.get(ancla.id)!;
      const padre = destino.padre ?? null;
      const o = padre ? this.abs.get(padre)! : { x: 0, y: 0 };
      cambios.push({
        id: solo.id,
        d: {
          padre,
          x: Math.round(ancla.x - 8 - o.x),
          y: Math.round(ancla.y - 8 - o.y),
          datos: { ancla: { id: ancla.id, lado: ancla.lado, t: ancla.t } },
        },
      });
    } else {
      const destino = a.destino;
      const origen = destino ? this.abs.get(destino)! : { x: 0, y: 0 };
      for (const id of a.raices) {
        const e = this.el.get(id)!;
        const r = this.abs.get(id)!;
        const d: CambioElemento = { x: Math.round(r.x - origen.x), y: Math.round(r.y - origen.y) };
        if ((e.padre ?? null) !== destino) d.padre = destino;
        if (e.tipo === 'punto' && e.datos.ancla) d.datos = { ancla: null };
        cambios.push({ id, d });
      }
    }
    const antes = { el: new Map(this.el), cx: new Map(this.cx) };
    // se aplica ya en pantalla para que no salte; el servidor confirma
    for (const c of cambios) {
      const e = this.el.get(c.id)!;
      const datos: Datos = c.d.datos ? { ...e.datos, ...c.d.datos } : e.datos;
      if (datos.ancla === null) delete datos.ancla;
      this.el.set(c.id, {
        ...e,
        x: c.d.x ?? e.x,
        y: c.d.y ?? e.y,
        padre: 'padre' in c.d ? (c.d.padre ?? null) : e.padre,
        datos,
      });
    }
    this.arrastre = null;
    this.programar();
    this.ejecutar(
      async () => {
        const eventos: Evento[] = [];
        for (const c of cambios) eventos.push(...(await api.cambiar(this.id, c.id, c.d)).eventos);
        return { eventos };
      },
      { antes },
    );
  }

  private soltarRedim() {
    const r = this.redim;
    if (!r) return;
    this.redim = null;
    const e = this.el.get(r.id);
    if (!e) return;
    const d: CambioElemento = TEXTUALES.has(e.tipo) ? { w: r.w } : { w: r.w, h: r.h };
    const antes = { el: new Map(this.el), cx: new Map(this.cx) };
    this.el.set(r.id, { ...e, w: d.w ?? e.w, h: d.h ?? e.h });
    this.programar();
    this.ejecutar(() => api.cambiar(this.id, r.id, d), { antes });
  }

  // ---------- Edición del contenido ----------
  private editar(id: string, nuevo = false, unir = false) {
    const e = this.el.get(id);
    if (!e || e.tipo === 'punto' || e.tipo === 'imagen') return;
    if (e.proyecto) return this.anfitrion.editarProyecto(e.proyecto);
    this.terminarEdicion(true);
    const n = this.nodos.get(id);
    if (!n) return;
    this.editando = id;
    this.editandoNuevo = nuevo;
    this.editandoUnir = unir;
    const ta = document.createElement('textarea');
    ta.className = 'editor';
    ta.rows = 1;
    ta.placeholder = PISTA[e.tipo] ?? '';
    ta.value =
      e.tipo === 'lista' ? (e.datos.items ?? []).join('\n') : e.tipo === 'conjunto' ? e.datos.nombre ?? '' : e.datos.texto ?? '';
    if (e.tipo === 'conjunto') {
      n.innerHTML = '<div class="cj-cab"></div>';
      n.querySelector('.cj-cab')!.append(ta);
    } else {
      n.innerHTML = '';
      n.append(ta);
    }
    this.firmas.set(id, 'editando');
    const ajustar = () => {
      ta.style.height = 'auto';
      ta.style.height = `${ta.scrollHeight}px`;
      this.programar();
    };
    ta.addEventListener('input', ajustar);
    ta.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.terminarEdicion(false);
      } else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey || ((e.tipo === 'titulo' || e.tipo === 'conjunto') && !ev.shiftKey))) {
        ev.preventDefault();
        this.terminarEdicion(true);
      }
    });
    ta.addEventListener('blur', () => this.terminarEdicion(true));
    ajustar();
    ta.focus({ preventScroll: true });
    if (nuevo || e.tipo === 'conjunto') ta.select();
    else ta.setSelectionRange(ta.value.length, ta.value.length);
    this.programar();
  }

  private terminarEdicion(guardar: boolean) {
    const id = this.editando;
    if (!id) return;
    const ta = this.nodos.get(id)?.querySelector('textarea');
    const valor = ta?.value ?? '';
    const nuevo = this.editandoNuevo;
    const unir = this.editandoUnir;
    this.editando = null;
    this.editandoNuevo = false;
    this.editandoUnir = false;
    this.firmas.delete(id);
    const e = this.el.get(id);
    if (!e) return this.programar();
    let datos: Datos;
    if (e.tipo === 'lista') datos = { items: valor.split('\n').map((s) => s.trim()).filter(Boolean) };
    else if (e.tipo === 'conjunto') datos = { nombre: valor.trim() || e.datos.nombre || 'Conjunto' };
    else datos = { texto: e.tipo === 'titulo' ? valor.trim() : valor.replace(/\s+$/, '') };
    const vacio = e.tipo === 'lista' ? !datos.items!.length : e.tipo !== 'conjunto' && !datos.texto;
    if (nuevo && (vacio || !guardar)) {
      // un elemento recién creado que se deja vacío desaparece, también del historial
      this.historial.pop();
      this.ejecutar(() => api.borrar(this.id, [id], []), { historial: false });
      return;
    }
    const cambia = Object.entries(datos).some(([k, v]) => JSON.stringify(v) !== JSON.stringify(e.datos[k as keyof Datos]));
    if (!guardar || !cambia) return this.programar();
    this.ejecutar(() => api.cambiar(this.id, id, { datos }), { unir: nuevo || unir });
  }

  private async editarPie(id: string) {
    const e = this.el.get(id);
    if (!e) return;
    const pie = await pedirTexto('Pie de la imagen', 'Texto que se ve debajo (opcional)', e.datos.pie ?? '', 'Guardar pie', true);
    if (pie === null || pie === (e.datos.pie ?? '')) return;
    this.ejecutar(() => api.cambiar(this.id, id, { datos: { pie } }));
  }

  private editarEtiqueta(id: string, p: P) {
    const c = this.cx.get(id);
    if (!c) return;
    this.raiz.querySelector('.editor-cx')?.remove();
    const input = document.createElement('input');
    input.className = 'editor-cx';
    input.placeholder = 'Texto de la flecha';
    input.value = c.texto;
    input.style.left = `${p.x}px`;
    input.style.top = `${p.y}px`;
    this.area.append(input);
    input.focus();
    input.select();
    let hecho = false;
    const terminar = (guardar: boolean) => {
      if (hecho) return;
      hecho = true;
      input.remove();
      const texto = input.value.trim();
      if (guardar && texto !== c.texto) this.ejecutar(() => api.cambiarConexion(this.id, id, { texto }));
    };
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') terminar(true);
      if (ev.key === 'Escape') terminar(false);
    });
    input.addEventListener('blur', () => terminar(true));
  }

  // ---------- Aspecto: ventanita de edición ----------
  private abrirPanel(pos: P) {
    this.terminarEdicion(true);
    this.sesionPanel = 0;
    if (this.selCx) return this.panelFlecha(this.selCx, pos);
    const ids = [...this.sel].filter((i) => this.el.has(i));
    if (ids.length) this.panelElementos(ids, pos);
  }

  private cambiarEstilo(ids: string[], cambios: Record<string, string | number | null>) {
    return this.enCola(async () => {
      const eventos: Evento[] = [];
      for (const id of ids) eventos.push(...(await api.cambiar(this.id, id, { estilo: cambios })).eventos);
      return { eventos };
    });
  }

  private destinosEnlace(propio: string): Opcion[] {
    const out: Opcion[] = [];
    for (const e of this.el.values()) {
      if (e.tipo !== 'conjunto' || e.id === propio) continue;
      out.push({ valor: `conjunto:${e.id}`, etiqueta: `Conjunto: ${this.ruta(e.id)}` });
    }
    out.sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'));
    for (const l of this.lienzosCache) if (l.id !== this.id) out.push({ valor: `lienzo:${l.id}`, etiqueta: `Lienzo: ${l.nombre}` });
    return out;
  }
  private lienzosCache: { id: string; nombre: string }[] = [];

  private async panelElementos(ids: string[], pos: P) {
    if (!this.lienzosCache.length) this.lienzosCache = (await api.lienzos().catch(() => ({ lienzos: [] }))).lienzos;
    const els = ids.map((i) => this.el.get(i)!).filter(Boolean);
    const tipos = new Set(els.map((e) => e.tipo));
    const hay = (...t: Tipo[]) => t.some((x) => tipos.has(x));
    const comun = (k: keyof EstiloElemento, defecto = '') => {
      const v = els.map((e) => (e.estilo?.[k] === undefined ? defecto : String(e.estilo[k])));
      return v.every((x) => x === v[0]) ? v[0] : undefined;
    };
    const cambiar = (k: keyof EstiloElemento) => (v: string) =>
      this.cambiarEstilo(ids, { [k]: v === '' ? null : k === 'grosor' ? Number(v) : v });
    const c: Control[] = [];
    if (hay('punto')) {
      c.push({ tipo: 'colores', etiqueta: 'Color del punto', valor: comun('color'), opciones: ['', ...COLORES], muestra: 'fuerte', cambiar: cambiar('color') });
    }
    if (hay('titulo', 'texto', 'lista', 'conjunto')) {
      c.push({ tipo: 'colores', etiqueta: 'Fondo', valor: comun('fondo'), opciones: ['', 'blanco', 'ninguno', ...COLORES], muestra: 'suave', cambiar: cambiar('fondo') });
    }
    if (hay('titulo', 'texto', 'lista', 'conjunto', 'imagen')) {
      c.push(
        { tipo: 'colores', etiqueta: 'Borde', valor: comun('borde'), opciones: ['', 'ninguno', ...COLORES], muestra: 'fuerte', cambiar: cambiar('borde') },
        {
          tipo: 'segmentos',
          etiqueta: 'Grosor del borde',
          valor: comun('grosor'),
          opciones: [{ valor: '', etiqueta: 'Auto' }, ...[0, 1, 2, 4].map((g) => ({ valor: String(g), etiqueta: `${g} px` }))],
          cambiar: cambiar('grosor'),
        },
        { tipo: 'segmentos', etiqueta: 'Línea del borde', valor: comun('linea', 'continua'), opciones: OP_LINEA, cambiar: cambiar('linea') },
      );
    }
    if (hay('titulo', 'texto', 'lista', 'conjunto')) {
      c.push(
        { tipo: 'colores', etiqueta: 'Color del texto', valor: comun('color'), opciones: ['', ...COLORES], muestra: 'fuerte', cambiar: cambiar('color') },
        {
          tipo: 'segmentos',
          etiqueta: 'Letra',
          valor: comun('letra', 'sans'),
          opciones: [
            { valor: 'sans', etiqueta: 'Sin remates' },
            { valor: 'serif', etiqueta: 'Con remates' },
            { valor: 'mono', etiqueta: 'Monoespaciada' },
            { valor: 'mano', etiqueta: 'A mano' },
          ].map((o) => ({ ...o, html: `<span style="font-family:${LETRAS[o.valor]}">Aa</span>` })),
          cambiar: cambiar('letra'),
        },
        {
          tipo: 'segmentos',
          etiqueta: 'Tamaño',
          valor: comun('tamano', 'm'),
          opciones: [
            { valor: 'p', etiqueta: 'Pequeño', html: 'P' },
            { valor: 'm', etiqueta: 'Normal', html: 'M' },
            { valor: 'g', etiqueta: 'Grande', html: 'G' },
            { valor: 'xg', etiqueta: 'Muy grande', html: 'XG' },
          ],
          cambiar: cambiar('tamano'),
        },
      );
    }
    if (hay('titulo', 'texto', 'lista')) {
      c.push({
        tipo: 'segmentos',
        etiqueta: 'Alinear',
        valor: comun('alinear', 'izq'),
        opciones: [
          { valor: 'izq', etiqueta: 'A la izquierda', html: icono('izq') },
          { valor: 'centro', etiqueta: 'Al centro', html: icono('centro') },
          { valor: 'der', etiqueta: 'A la derecha', html: icono('der') },
        ],
        cambiar: cambiar('alinear'),
      });
    }
    if (els.length === 1) {
      const e = els[0];
      if (e.tipo === 'conjunto') {
        c.push({
          tipo: 'interruptor',
          etiqueta: 'Plegado',
          valor: !!e.datos.plegado,
          cambiar: (v) => this.enCola(() => api.cambiar(this.id, e.id, { datos: { plegado: v } })),
        });
      }
      c.push({
        tipo: 'enlace',
        etiqueta: 'Enlace',
        valor: e.datos.enlace ?? '',
        destinos: this.destinosEnlace(e.id),
        cambiar: (v) => this.enCola(() => api.cambiar(this.id, e.id, { datos: { enlace: v } })),
      });
    }
    c.push({
      tipo: 'acciones',
      botones: [
        ...(els.length === 1 ? [{ etiqueta: 'Copiar estilo', hacer: () => this.copiarEstilo(els[0].id) }] : []),
        { etiqueta: 'Pegar estilo', desactivado: !this.copiaEstilo, hacer: () => this.pegarEstilo(pos) },
        { etiqueta: 'Quitar estilo', hacer: () => this.quitarEstilo(ids, pos) },
      ],
    });
    const titulo = els.length > 1 ? `${els.length} elementos` : NOMBRE_TIPO[els[0].tipo];
    this.panel.abrir(titulo, c, pos, () => (this.sesionPanel = 0), this.zonaEnPantalla(ids));
  }

  // Rectángulo de pantalla que ocupan unos elementos (para que la ventanita no los tape)
  private zonaEnPantalla(ids: string[]) {
    const rs = ids.map((i) => this.abs.get(i)).filter((r): r is Rect => !!r);
    if (!rs.length) return undefined;
    const z = this.cam.z;
    const x = Math.min(...rs.map((r) => r.x));
    const y = Math.min(...rs.map((r) => r.y));
    const x2 = Math.max(...rs.map((r) => r.x + r.w));
    const y2 = Math.max(...rs.map((r) => r.y + r.h));
    return { x: x * z + this.cam.x, y: y * z + this.cam.y, w: (x2 - x) * z, h: (y2 - y) * z };
  }

  private panelFlecha(id: string, pos: P) {
    const cx = this.cx.get(id);
    if (!cx) return;
    const st = cx.estilo ?? {};
    const cambiar = (k: string) => (v: string) =>
      this.enCola(() => api.cambiarConexion(this.id, id, { estilo: { [k]: v === '' ? null : k === 'grosor' ? Number(v) : v } }));
    const c: Control[] = [
      { tipo: 'colores', etiqueta: 'Color', valor: st.color ?? '', opciones: ['', ...COLORES], muestra: 'fuerte', cambiar: cambiar('color') },
      {
        tipo: 'segmentos',
        etiqueta: 'Grosor',
        valor: String(st.grosor ?? 2),
        opciones: [1, 2, 3, 5].map((g) => ({ valor: String(g), etiqueta: `${g} px` })),
        cambiar: cambiar('grosor'),
      },
      { tipo: 'segmentos', etiqueta: 'Línea', valor: st.linea ?? 'continua', opciones: OP_LINEA, cambiar: cambiar('linea') },
      {
        tipo: 'segmentos',
        etiqueta: 'Forma',
        valor: st.forma ?? 'recta',
        opciones: [
          { valor: 'recta', etiqueta: 'Recta', html: icono('recta') },
          { valor: 'curva', etiqueta: 'Curva', html: icono('curva') },
          { valor: 'angulo', etiqueta: 'En ángulo recto', html: icono('angulo') },
        ],
        cambiar: cambiar('forma'),
      },
      {
        tipo: 'segmentos',
        etiqueta: 'Puntas',
        valor: st.puntas ?? (cx.flecha ? 'fin' : 'ninguna'),
        opciones: [
          { valor: 'ninguna', etiqueta: 'Sin punta', html: icono('sinpunta') },
          { valor: 'fin', etiqueta: 'Punta al final', html: icono('punta') },
          { valor: 'ambas', etiqueta: 'Punta en los dos extremos', html: icono('puntas') },
        ],
        cambiar: cambiar('puntas'),
      },
      {
        tipo: 'texto',
        etiqueta: 'Texto',
        valor: cx.texto,
        placeholder: 'Qué relación hay (opcional)',
        cambiar: (v) => this.enCola(() => api.cambiarConexion(this.id, id, { texto: v })),
      },
      {
        tipo: 'acciones',
        botones: [
          {
            etiqueta: 'Quitar estilo',
            hacer: () =>
              this.enCola(() =>
                api.cambiarConexion(this.id, id, { estilo: { color: null, grosor: null, linea: null, forma: null } }),
              ).then(() => this.panelFlecha(id, pos)),
          },
        ],
      },
    ];
    const m = this.mediosCx.get(id);
    const zona = m ? { x: m.x * this.cam.z + this.cam.x - 40, y: m.y * this.cam.z + this.cam.y - 40, w: 80, h: 80 } : undefined;
    this.panel.abrir('Flecha', c, pos, () => (this.sesionPanel = 0), zona);
  }

  private copiarEstilo(id: string) {
    const e = this.el.get(id);
    if (!e) return;
    this.copiaEstilo = { ...e.estilo };
    aviso('Estilo copiado. Selecciona otros elementos y pulsa Pegar estilo.');
    this.panel.cerrar();
  }
  private async pegarEstilo(pos?: P) {
    const ids = [...this.sel].filter((i) => this.el.has(i));
    if (!this.copiaEstilo || !ids.length) return;
    const copia = this.copiaEstilo;
    await this.cambiarEstilo(ids, Object.fromEntries(CLAVES_ESTILO.map((k) => [k, (copia[k] as string | number | undefined) ?? null])));
    if (pos && this.panel.abierto) this.panelElementos(ids, pos);
  }
  private async quitarEstilo(ids: string[], pos: P) {
    await this.cambiarEstilo(ids, Object.fromEntries(CLAVES_ESTILO.map((k) => [k, null])));
    this.panelElementos(ids, pos);
  }

  private panelFondo(pos: P) {
    const s = this.estiloLienzo;
    const cambiar = (k: 'fondo' | 'patron') => async (v: string) => {
      try {
        const { lienzo } = await api.estiloLienzo(this.id, { [k]: v === '' ? null : v });
        this.estiloLienzo = lienzo.estilo ?? {};
        this.programar();
      } catch (e) {
        this.fallo(e);
      }
    };
    this.panel.abrir(
      'Fondo del lienzo',
      [
        { tipo: 'colores', etiqueta: 'Color', valor: s.fondo ?? '', opciones: ['', 'blanco', ...COLORES], muestra: 'lienzo', cambiar: cambiar('fondo') },
        {
          tipo: 'segmentos',
          etiqueta: 'Dibujo',
          valor: s.patron ?? 'puntos',
          opciones: [
            { valor: 'puntos', etiqueta: 'Puntos' },
            { valor: 'cuadricula', etiqueta: 'Cuadrícula' },
            { valor: 'liso', etiqueta: 'Liso' },
          ],
          cambiar: cambiar('patron'),
        },
      ],
      pos,
    );
  }

  async versiones() {
    let copias;
    try {
      copias = (await api.copias(this.id)).copias;
    } catch (e) {
      return this.fallo(e);
    }
    const fecha = (iso: string) =>
      new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const d = dialogo('Versiones guardadas', 'Se guarda una copia cada día y otra antes de cada recuperación. Al recuperar una, el lienzo vuelve a estar como entonces.');
    d.cuerpo.append(
      nodo('div', { clase: 'lista-versiones' },
        copias.length
          ? copias.map((c) =>
              nodo('div', { clase: 'version' },
                nodo('div', null, nodo('strong', { clase: 'mono' }, fecha(c.fecha)),
                  nodo('span', null, `${c.elementos} elementos${c.antes ? ' · copia antes de recuperar' : ''}`)),
                boton('Recuperar', {
                  tipo: 'secundario',
                  alPulsar: async () => {
                    d.cerrar();
                    const si = await confirmar('¿Recuperar esta versión?', 'El lienzo volverá a estar como en esa copia. Antes se guarda una copia del estado actual, por si quieres volver.', 'Recuperar versión');
                    if (!si) return;
                    try {
                      await api.recuperar(this.id, c.archivo);
                      aviso('Versión recuperada.');
                    } catch (e) {
                      this.fallo(e);
                    }
                  },
                })))
          : nodo('p', { clase: 'sec' }, 'Todavía no hay copias de este lienzo. La primera se hace durante el día.')),
    );
    d.pie.append(nodo('span', { clase: 'izquierda' }), boton('Cerrar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }));
  }

  private seguirEnlace(enlace?: string) {
    if (!enlace) return;
    if (/^https?:/.test(enlace)) window.open(enlace, '_blank', 'noopener');
    else if (enlace.startsWith('conjunto:')) {
      const id = enlace.slice(9);
      if (this.el.has(id)) this.enfocar(id);
      else aviso('Esa caja ya no existe en este lienzo.', true);
    } else if (enlace.startsWith('lienzo:')) this.anfitrion.irALienzo(enlace.slice(7));
  }

  // ---------- Crear ----------
  private donde(punto?: P, tipo: Tipo = 'texto'): { padre: string | null; x?: number; y?: number } {
    const s = [...this.sel];
    if (!punto && s.length === 1 && this.el.get(s[0])?.tipo === 'conjunto' && !this.el.get(s[0])?.datos.plegado) {
      return { padre: s[0] };
    }
    this.calcular();
    const m = punto ?? this.aMundo({ x: this.area.clientWidth / 2 - 140 * this.cam.z, y: this.area.clientHeight / 2 - 80 });
    if (!punto) {
      // desde la barra: bajar hasta un hueco libre, para no tapar lo que ya hay.
      // No cuentan los conjuntos que contienen el punto: lo nuevo irá dentro de ellos.
      const t = tipo === 'conjunto' ? { w: 480, h: 280 } : tipo === 'punto' ? { w: 16, h: 16 } : { w: 280, h: 48 };
      const dentroDe = (r: Rect) => m.x >= r.x && m.y >= r.y && m.x <= r.x + r.w && m.y <= r.y + r.h;
      const cajas = [...this.abs].filter(([id, r]) => !this.ocultos.has(id) && !dentroDe(r)).map(([, r]) => r);
      for (let i = 0; i < 80; i++) {
        const choque = cajas.find((r) => m.x < r.x + r.w && m.x + t.w > r.x && m.y < r.y + r.h && m.y + t.h > r.y);
        if (!choque) break;
        m.y = choque.y + choque.h + 24;
      }
    }
    const c = this.conjuntoEn(m, new Set());
    const o = c ? this.abs.get(c)! : { x: 0, y: 0 };
    return { padre: c, x: Math.round(m.x - o.x), y: Math.round(m.y - o.y) };
  }

  private async crear(tipo: Tipo, punto?: P) {
    this.terminarEdicion(true);
    const datos = tipo === 'conjunto' ? { nombre: 'Conjunto' } : tipo === 'lista' ? { items: [] } : tipo === 'punto' ? {} : { texto: '' };
    const r = await this.ejecutar(() => api.crear(this.id, { tipo, ...this.donde(punto, tipo), datos }));
    if (!r) return;
    const e = r.resultado as Elemento;
    this.sel = new Set([e.id]);
    this.selCx = null;
    this.render();
    if (tipo === 'punto') aviso('Punto creado. Arrastra desde su tirador para unirlo, o suéltalo sobre el borde de una caja.');
    else this.editar(e.id, tipo !== 'conjunto', tipo === 'conjunto');
  }

  private async subirImagenes(archivos: File[], punto?: P) {
    const validos = archivos.filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
    if (!validos.length) {
      if (archivos.length) aviso('Solo se pueden añadir imágenes PNG, JPEG, GIF o WebP.', true);
      return;
    }
    aviso(validos.length > 1 ? `Subiendo ${validos.length} imágenes…` : 'Subiendo la imagen…');
    let desplazar = 0;
    for (const f of validos) {
      const d = this.donde(punto);
      if (d.x !== undefined) {
        d.x += desplazar;
        desplazar += 40;
      }
      const r = await this.ejecutar(() => api.subirImagen(this.id, f, d));
      if (r) this.sel = new Set([(r.resultado as Elemento).id]);
    }
  }

  // Pone la tarjeta de un proyecto: dentro de la caja elegida o en el centro de lo que se ve
  async crearTarjeta(proyecto: string) {
    this.terminarEdicion(true);
    const sel = [...this.sel];
    const dentroDeTarjeta = sel.length === 1 && (this.el.get(sel[0])?.proyecto || this.ancestros(sel[0]).some((a) => this.el.get(a)?.proyecto));
    if (dentroDeTarjeta) this.sel.clear();
    const r = await this.ejecutar(() => api.crear(this.id, { tipo: 'conjunto', proyecto, ...this.donde(undefined, 'conjunto') }));
    if (!r) return;
    this.sel = new Set([(r.resultado as Elemento).id]);
    this.selCx = null;
    this.render();
  }

  // ---------- Barra de herramientas (la pinta la pantalla) ----------
  async herramienta(h: string) {
    this.terminarEdicion(true);
    this.panel.cerrar();
    const ids = [...this.sel].filter((id) => this.el.has(id));
    switch (h) {
      case 'titulo':
      case 'texto':
      case 'lista':
      case 'punto':
        return this.crear(h);
      case 'imagen':
        return this.selectorArchivo.click();
      case 'conjunto': {
        // con dos o más seleccionados, los mete en un conjunto nuevo; si no, crea uno vacío
        if (ids.length < 2) return this.crear('conjunto');
        const r = await this.ejecutar(() => api.agrupar(this.id, ids, 'Caja'));
        if (!r) return;
        const c = r.resultado as Elemento;
        this.sel = new Set([c.id]);
        this.render();
        this.editar(c.id, false, true);
        return;
      }
      case 'flecha':
        if (ids.length === 2) {
          await this.ejecutar(() => api.conectar(this.id, ids[0], ids[1]));
          return;
        }
        if (this.modo === 'flecha') {
          this.modo = 'normal';
          this.origenFlecha = null;
        } else {
          this.modo = 'flecha';
          this.origenFlecha = ids.length === 1 ? ids[0] : null;
          aviso(this.origenFlecha ? 'Toca el destino de la flecha.' : 'Toca el origen y después el destino.');
        }
        this.programar();
        return;
      case 'unir': {
        if (ids.length < 2) return aviso('Selecciona al menos dos elementos para unirlos en un punto.');
        const r = await this.ejecutar(() => api.unir(this.id, ids));
        if (!r) return;
        this.sel = new Set([(r.resultado as Elemento).id]);
        aviso('Unidos. Arrastra el punto, o tira una flecha desde su tirador.');
        this.programar();
        return;
      }
      case 'seleccionar':
        this.modo = this.modo === 'multi' ? 'normal' : 'multi';
        this.origenFlecha = null;
        if (this.modo === 'multi') aviso('Toca para añadir o quitar. Arrastra en vacío para elegir una zona.');
        this.programar();
        return;
      case 'borrar':
        return this.borrarSeleccion();
      case 'deshacer':
        return this.deshacer();
      case 'rehacer':
        return this.rehacer();
    }
  }

  private async borrarSeleccion() {
    const ids = [...this.sel].filter((id) => this.el.has(id));
    const cxs = this.selCx ? [this.selCx] : [];
    if (!ids.length && !cxs.length) return;
    this.panel.cerrar();
    this.sel.clear();
    this.selCx = null;
    const r = await this.ejecutar(() => api.borrar(this.id, ids, cxs));
    if (r) {
      const n = r.eventos.filter((e) => e.t === 'del').length;
      if (n > ids.length) aviso(`Borrados ${n} elementos, con lo que había dentro. Puedes deshacerlo.`);
    }
  }

  accion(a: string, boton?: HTMLElement) {
    void boton;
    const W = this.area.clientWidth;
    const H = this.area.clientHeight;
    switch (a) {
      case 'mas':
        return this.zoomEn({ x: W / 2, y: H / 2 }, this.cam.z * 1.25);
      case 'menos':
        return this.zoomEn({ x: W / 2, y: H / 2 }, this.cam.z / 1.25);
      case 'vertodo':
        return this.verTodo();
      case 'mapa':
        this.verMapa = !this.verMapa;
        localStorage.setItem('lienzo-mapa', this.verMapa ? 'si' : 'no');
        return this.programar();
      case 'indice':
        this.panelIndice.classList.toggle('oculto');
        if (!this.panelIndice.classList.contains('oculto')) {
          this.pintarIndice();
          this.panelIndice.querySelector('input')!.focus();
        }
        return this.programar();
      case 'cerrar-indice':
        this.panelIndice.classList.add('oculto');
        return this.programar();
      case 'fondo':
        if (this.panel.abierto) return this.panel.cerrar();
        return this.panelFondo({ x: W - 320, y: 8 });
      case 'versiones':
        return this.versiones();
    }
    void H;
  }

  // ---------- Índice ----------
  private textoDe(e: Elemento): string {
    const d = e.datos;
    if (e.tipo === 'conjunto') return d.nombre ?? '';
    if (e.tipo === 'lista') return (d.items ?? []).join(' · ');
    if (e.tipo === 'imagen') return d.pie || 'Imagen';
    if (e.tipo === 'punto') return 'Punto de unión';
    return d.texto ?? '';
  }
  private ruta(id: string | null): string {
    if (!id) return 'Sin conjunto';
    return [...this.ancestros(id).reverse(), id].map((i) => this.el.get(i)?.datos.nombre ?? '').join(' › ');
  }

  private pintarIndice() {
    const lista = this.panelIndice.querySelector<HTMLElement>('.indice-lista')!;
    const q = this.panelIndice.querySelector('input')!.value.trim().toLowerCase();
    const boton = (id: string, html: string, sangria = 0) =>
      `<button class="indice-item" data-ir="${id}" style="padding-left:${16 + sangria * 16}px">${html}</button>`;
    let html = '';
    if (q) {
      const res = [...this.el.values()].filter((e) => this.textoDe(e).toLowerCase().includes(q)).slice(0, 80);
      html = `<div class="indice-grupo">${res.length} resultados</div>`;
      html += res.length
        ? res
            .map((e) =>
              boton(
                e.id,
                `${icono(e.tipo)}<span class="nombre">${esc(this.textoDe(e).slice(0, 120))}<span class="ruta">${esc(
                  this.ruta(e.padre),
                )}</span></span>`,
              ),
            )
            .join('')
        : `<div class="indice-vacio">Nada coincide con «${esc(q)}». Prueba con otra palabra.</div>`;
    } else {
      const rama = (padre: string | null, nivel: number): string =>
        (this.hijos.get(padre) ?? [])
          .filter((e) => e.tipo === 'conjunto')
          .sort((a, b) => a.y - b.y || a.x - b.x)
          .map((c) => {
            const n = (this.hijos.get(c.id) ?? []).filter((e) => e.tipo !== 'conjunto').length;
            return (
              boton(
                c.id,
                `${icono(c.datos.plegado ? 'plegado' : 'conjunto')}<span class="nombre">${esc(c.datos.nombre)}</span><span class="cuenta">${n}</span>`,
                nivel,
              ) + rama(c.id, nivel + 1)
            );
          })
          .join('');
      const arbol = rama(null, 0);
      html = `<div class="indice-grupo">Conjuntos</div>${
        arbol ||
        '<div class="indice-vacio">Todavía no hay conjuntos. Selecciona varios elementos y pulsa Conjunto para agruparlos.</div>'
      }`;
    }
    if (lista.dataset.html !== html) {
      lista.dataset.html = html;
      lista.innerHTML = html;
      lista.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach((b) =>
        b.addEventListener('click', () => this.enfocar(b.dataset.ir!)),
      );
    }
  }

  // ---------- Teclado, pegar y soltar archivos ----------
  // Teclas del lienzo. Las pasa la pantalla (marco → pantalla.teclas); devuelve true si las ha usado.
  tecla(ev: KeyboardEvent): boolean {
    const usada = this.alTeclado(ev);
    return usada !== false;
  }
  private alTeclado = (ev: KeyboardEvent): boolean | void => {
    const t = ev.target as HTMLElement;
    if (t.closest('input, textarea, select, .chat, .panel-derecho') || document.querySelector('.velo')) return false;
    const ctrl = ev.ctrlKey || ev.metaKey;
    const k = ev.key.toLowerCase();
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && (this.sel.size || this.selCx)) {
      ev.preventDefault();
      this.borrarSeleccion();
    } else if (ctrl && ev.altKey && k === 'c' && this.sel.size === 1) {
      ev.preventDefault();
      this.copiarEstilo([...this.sel][0]);
    } else if (ctrl && ev.altKey && k === 'v') {
      ev.preventDefault();
      this.pegarEstilo();
    } else if (ctrl && k === 'z' && !ev.shiftKey) {
      ev.preventDefault();
      this.deshacer();
    } else if (ctrl && (k === 'y' || (k === 'z' && ev.shiftKey))) {
      ev.preventDefault();
      this.rehacer();
    } else if (ev.key === 'Escape') {
      this.panel.cerrar();
      this.sel.clear();
      this.selCx = null;
      this.modo = 'normal';
      this.origenFlecha = null;
      this.programar();
    } else if (ev.key === 'Enter' && this.sel.size === 1) {
      ev.preventDefault();
      this.editar([...this.sel][0]);
    } else if (ctrl && !ev.shiftKey && k === 'f') {
      ev.preventDefault();
      this.panelIndice.classList.remove('oculto');
      this.pintarIndice();
      this.panelIndice.querySelector('input')!.focus();
      this.programar();
    } else return false;
  };

  private alPegar = async (ev: ClipboardEvent) => {
    const t = ev.target as HTMLElement;
    if (t.closest?.('input, textarea, select') || !this.cargado || document.querySelector('.velo') || !this.raiz.isConnected) return;
    const archivos = [...(ev.clipboardData?.files ?? [])];
    if (archivos.length) {
      ev.preventDefault();
      return this.subirImagenes(archivos);
    }
    const texto = ev.clipboardData?.getData('text/plain')?.trim();
    if (texto) {
      ev.preventDefault();
      const r = await this.ejecutar(() => api.crear(this.id, { tipo: 'texto', ...this.donde(), datos: { texto } }));
      if (r) this.sel = new Set([(r.resultado as Elemento).id]);
    }
  };

  private alSoltarArchivo = (ev: DragEvent) => {
    ev.preventDefault();
    const archivos = [...(ev.dataTransfer?.files ?? [])];
    if (archivos.length) this.subirImagenes(archivos, this.aMundo(this.posArea(ev)));
  };
}
