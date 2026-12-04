// Lienzos infinitos dentro de Ergo, adaptados del planner: títulos, textos, listas, imágenes, puntos, cajas
// (conjuntos) que pueden ir unas dentro de otras y flechas entre cualquier par de elementos.
//
// Tarjeta de proyecto: una caja con proyecto_id. Su nombre es siempre el del proyecto (no se copia) y cada
// proyecto tiene como mucho una tarjeta entre todos los lienzos. Pueden estar todas en el mismo lienzo.
//
// Coordenadas: x e y de un elemento son relativas a la esquina de su caja (padre); sin padre, del lienzo.
//
// Agentes (MCP). Para que no escriban donde no toca (PLAN.md, «Lienzos dentro de Ergo»):
// - Lo que es de un proyecto se escribe diciendo el proyecto, nunca el lienzo: el servidor sabe dónde está su tarjeta.
//   Las cajas se buscan solo dentro de esa tarjeta.
// - Con `lienzo` solo se llega a lo que no es de ningún proyecto. Las tarjetas se pueden unir con flechas y mover.
// - Nombres de lienzos, proyectos y cajas: coincidencia exacta (sin mayúsculas). Si hay varios, error con las opciones.
// - Si se dan `proyecto` y `lienzo` a la vez, tienen que cuadrar.
// - Chat de Ergo: todo pasa por propuesta y se ensaya antes. Sesiones de fuera: escriben al momento y queda una
//   novedad que se puede deshacer.
//
// Cada cambio devuelve eventos que las ventanas abiertas aplican: el (elemento creado o cambiado), del, cx, delcx,
// lienzo (nombre o aspecto) y recargar.
import { ErrorOrg, nuevoId, ahora, hoy } from './modelo.js';
import { mezclarEstilo } from './estilo.js';
import { PLANTILLAS, ESTADOS_PARTE } from './plantillas.js';

export const TIPOS = ['titulo', 'texto', 'lista', 'imagen', 'conjunto', 'punto'];
export const CABECERA = 44; // alto de la cabecera de una caja
export const CABECERA_PROYECTO = 172; // cabecera de una tarjeta: nombre y resumen de tareas y del próximo evento
export const MARGEN = 20;
export const HERRAMIENTAS_AGENTE = ['crear_lienzo', 'tarjeta', 'anadir', 'conectar', 'editar', 'mover', 'borrar', 'representar'];

const mal = (m) => new ErrorOrg(400, m);
const noHay = (m) => new ErrorOrg(404, m);
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const ID_OK = /^[A-Za-z0-9_]{4,30}$/;
const ARCHIVO_OK = /^[A-Za-z0-9]+\.(png|jpg|gif|webp)$/;
// Enlace de un elemento: una web, una caja de este lienzo u otro lienzo
const ENLACE_OK = /^(https?:\/\/\S{3,2000}|conjunto:[A-Za-z0-9_]{4,30}|lienzo:[A-Za-z0-9_]{4,30})$/;
const LADOS = ['n', 's', 'e', 'o'];
const corto = (s, n = 40) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

export const cabeceraDe = (e) => (e?.proyecto ? CABECERA_PROYECTO : CABECERA);

const CLAVE_OK = /^plantilla:[a-z0-9_:.-]{1,100}$/;
export function limpiarDatos(tipo, d = {}) {
  // `clave`: pieza dibujada por una plantilla (representar la actualiza por esta clave)
  const enlace = {
    ...(typeof d.enlace === 'string' && ENLACE_OK.test(d.enlace.trim()) ? { enlace: d.enlace.trim() } : {}),
    ...(typeof d.clave === 'string' && CLAVE_OK.test(d.clave) ? { clave: d.clave } : {}),
  };
  switch (tipo) {
    case 'titulo':
    case 'texto':
      return { texto: String(d.texto ?? '').slice(0, 20000), ...enlace };
    case 'lista':
      return { items: (Array.isArray(d.items) ? d.items : []).map((s) => String(s).slice(0, 2000)).slice(0, 500), ...enlace };
    case 'conjunto':
      return {
        nombre: String(d.nombre ?? 'Caja').trim().slice(0, 200) || 'Caja',
        ...(d.plegado ? { plegado: true } : {}),
        ...enlace,
      };
    case 'imagen': {
      const archivo = String(d.archivo ?? '');
      if (!ARCHIVO_OK.test(archivo)) throw mal('imagen sin archivo válido');
      return { archivo, pie: String(d.pie ?? '').slice(0, 500), ...enlace };
    }
    case 'punto': {
      // un punto puede ir pegado al borde de otro elemento: lado (n, s, e, o) y posición t de 0 a 1
      const a = d.ancla;
      const ancla =
        a && typeof a.id === 'string' && LADOS.includes(a.lado) && num(a.t)
          ? { ancla: { id: a.id, lado: a.lado, t: Math.min(1, Math.max(0, a.t)) } }
          : {};
      return { ...ancla, ...enlace };
    }
    default:
      throw mal(`tipo desconocido: ${tipo}`);
  }
}

// Punto del borde de un rectángulo en dirección a otro punto, con su lado y posición
function bordeHacia(r, p) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = p.x - cx;
  const dy = p.y - cy;
  if (!dx && !dy) return { x: r.x + r.w, y: cy, lado: 'e', t: 0.5 };
  const sx = dx ? r.w / 2 / Math.abs(dx) : Infinity;
  const sy = dy ? r.h / 2 / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  const x = cx + dx * s;
  const y = cy + dy * s;
  if (sx < sy) return { x, y, lado: dx > 0 ? 'e' : 'o', t: (y - r.y) / r.h };
  return { x, y, lado: dy > 0 ? 's' : 'n', t: (x - r.x) / r.w };
}

// Medidas aproximadas. La web mide la altura real del texto y la corrige.
function lineas(texto, porLinea) {
  return String(texto).split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / porLinea)), 0);
}
function medidas(tipo, datos, proyecto) {
  switch (tipo) {
    case 'titulo': {
      const largo = (datos.texto || '').length;
      const w = Math.min(640, Math.max(200, largo * 15 + 40));
      return { w, h: lineas(datos.texto || '', Math.floor((w - 32) / 15)) * 36 + 20 };
    }
    case 'texto':
      return { w: 320, h: lineas(datos.texto || '', 36) * 24 + 28 };
    case 'lista':
      return { w: 320, h: (datos.items || []).reduce((n, t) => n + lineas(t, 32), 0) * 26 + 28 || 54 };
    case 'conjunto':
      return proyecto ? { w: 520, h: 400 } : { w: 480, h: 280 };
    case 'punto':
      return { w: 16, h: 16 };
    default:
      return { w: 320, h: 240 };
  }
}

const aElemento = (r) => {
  if (!r) return r;
  const datos = JSON.parse(r.datos);
  // el nombre de una tarjeta es el del proyecto
  if (r.proyecto_id && r.p_nombre) datos.nombre = r.p_nombre;
  return {
    id: r.id,
    lienzo: r.lienzo_id,
    tipo: r.tipo,
    padre: r.padre_id ?? null,
    proyecto: r.proyecto_id ?? null,
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    datos,
    estilo: JSON.parse(r.estilo ?? '{}'),
    z: r.z,
  };
};
const aConexion = (r) =>
  r && {
    id: r.id,
    lienzo: r.lienzo_id,
    desde: r.desde,
    hasta: r.hasta,
    texto: r.texto,
    flecha: !!r.flecha,
    estilo: JSON.parse(r.estilo ?? '{}'),
  };
const aLienzo = (r) => r && { ...r, estilo: JSON.parse(r.estilo ?? '{}') };
const SELECT_EL = 'SELECT e.*, p.nombre AS p_nombre FROM lienzo_elementos e LEFT JOIN proyectos p ON p.id = e.proyecto_id';

export class Lienzos {
  constructor(db, modelo) {
    this.db = db;
    this.modelo = modelo;
    modelo.lienzos = this;
    // eventos pendientes de avisar: salen cuando la transacción queda guardada
    this.cola = [];
    this.avisar = () => {};
    modelo.alTerminarTx = (ok) => {
      const c = this.cola;
      this.cola = [];
      if (ok) for (const x of c) this.avisar(x.lid, x.eventos);
    };
    const p = (sql) => db.prepare(sql);
    this.q = {
      lienzos: p(`SELECT l.*, (SELECT COUNT(*) FROM lienzo_elementos e WHERE e.lienzo_id = l.id) AS elementos,
                    (SELECT COUNT(*) FROM lienzo_novedades n WHERE n.lienzo_id = l.id AND n.visto = 0) AS novedades
                  FROM lienzos l ORDER BY l.nombre COLLATE NOCASE`),
      lienzo: p('SELECT * FROM lienzos WHERE id = ?'),
      lienzoPorNombre: p('SELECT * FROM lienzos WHERE nombre = ? COLLATE NOCASE'),
      crearLienzo: p('INSERT INTO lienzos (id, nombre, creado, actualizado) VALUES (?, ?, ?, ?)'),
      cambiarLienzo: p('UPDATE lienzos SET nombre = ?, estilo = ?, actualizado = ? WHERE id = ?'),
      tocarLienzo: p('UPDATE lienzos SET actualizado = ? WHERE id = ?'),
      borrarLienzo: p('DELETE FROM lienzos WHERE id = ?'),
      elemento: p(`${SELECT_EL} WHERE e.id = ?`),
      elementosDe: p(`${SELECT_EL} WHERE e.lienzo_id = ?`),
      tarjetaDe: p(`${SELECT_EL} WHERE e.proyecto_id = ?`),
      tarjetas: p(`SELECT e.id, e.lienzo_id, e.proyecto_id, l.nombre AS lienzo, p.nombre AS proyecto
                   FROM lienzo_elementos e JOIN lienzos l ON l.id = e.lienzo_id JOIN proyectos p ON p.id = e.proyecto_id
                   ORDER BY l.nombre COLLATE NOCASE, p.nombre COLLATE NOCASE`),
      zMax: p('SELECT COALESCE(MAX(z), 0) AS z FROM lienzo_elementos WHERE lienzo_id = ?'),
      guardar: p(`INSERT INTO lienzo_elementos (id, lienzo_id, tipo, padre_id, proyecto_id, x, y, w, h, datos, estilo, z, creado, actualizado)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(id) DO UPDATE SET tipo = excluded.tipo, padre_id = excluded.padre_id, proyecto_id = excluded.proyecto_id,
                    x = excluded.x, y = excluded.y, w = excluded.w, h = excluded.h, datos = excluded.datos,
                    estilo = excluded.estilo, z = excluded.z, actualizado = excluded.actualizado`),
      borrarElemento: p('DELETE FROM lienzo_elementos WHERE id = ?'),
      conexion: p('SELECT * FROM lienzo_conexiones WHERE id = ?'),
      conexionesDe: p('SELECT * FROM lienzo_conexiones WHERE lienzo_id = ?'),
      guardarConexion: p(`INSERT INTO lienzo_conexiones (id, lienzo_id, desde, hasta, texto, flecha, estilo, creado)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                          ON CONFLICT(id) DO UPDATE SET desde = excluded.desde, hasta = excluded.hasta,
                            texto = excluded.texto, flecha = excluded.flecha, estilo = excluded.estilo`),
      borrarConexion: p('DELETE FROM lienzo_conexiones WHERE id = ?'),
      buscar: p(`${SELECT_EL} WHERE instr(lower(e.datos), lower(?)) > 0 ORDER BY e.actualizado DESC LIMIT 40`),
    };
  }

  // Eventos de un cambio: se avisan a las ventanas cuando la transacción termina bien
  emitir(lid, eventos) {
    if (eventos.length) this.cola.push({ lid, eventos });
  }

  // Ejecuta fn sin dejar nada guardado (para comprobar una propuesta)
  ensayar(fn) {
    const n = this.cola.length;
    this.db.exec('SAVEPOINT ensayo');
    try {
      return fn();
    } finally {
      this.db.exec('ROLLBACK TO ensayo');
      this.db.exec('RELEASE ensayo');
      this.cola.length = n;
    }
  }

  // ---------- lienzos ----------
  lienzos() {
    return this.q.lienzos.all().map(aLienzo);
  }
  lienzo(id) {
    const l = this.q.lienzo.get(id);
    if (!l) throw noHay('ese lienzo no existe');
    return aLienzo(l);
  }
  // Por id o por el nombre exacto (sin distinguir mayúsculas). Nunca por un trozo del nombre.
  resolverLienzo(ref) {
    const r = String(ref ?? '').trim();
    if (!r) throw mal('falta el lienzo');
    const l = this.q.lienzo.get(r) ?? this.q.lienzoPorNombre.get(r);
    if (l) return aLienzo(l);
    const hay = this.lienzos().map((x) => `«${x.nombre}»`);
    throw noHay(`no hay ningún lienzo «${r}». ${hay.length ? `Lienzos: ${hay.join(', ')}` : 'Todavía no hay lienzos.'}`);
  }
  nombreLibre(nombre, propio = null) {
    const otro = this.q.lienzoPorNombre.get(nombre);
    if (otro && otro.id !== propio) throw mal(`ya hay un lienzo «${otro.nombre}»`);
  }
  crearLienzo(nombre, id) {
    nombre = String(nombre ?? '').trim().slice(0, 120);
    if (!nombre) throw mal('el lienzo necesita un nombre');
    this.nombreLibre(nombre);
    const lid = id && ID_OK.test(id) && !this.q.lienzo.get(id) ? id : nuevoId('lienzo');
    const t = ahora();
    this.q.crearLienzo.run(lid, nombre, t, t);
    return this.lienzo(lid);
  }
  // Nombre y aspecto (fondo y dibujo) de un lienzo
  cambiarLienzo(id, d) {
    const l = this.lienzo(id);
    const nombre = d.nombre === undefined ? l.nombre : String(d.nombre ?? '').trim().slice(0, 120);
    if (!nombre) throw mal('el lienzo necesita un nombre');
    this.nombreLibre(nombre, id);
    const estilo = d.estilo === undefined ? l.estilo : mezclarEstilo('lienzo', l.estilo, d.estilo);
    this.q.cambiarLienzo.run(nombre, JSON.stringify(estilo), ahora(), id);
    return this.lienzo(id);
  }
  // Devuelve los ficheros de imagen que quedan sin usar
  borrarLienzo(id) {
    this.lienzo(id);
    const archivos = this.elementos(id).filter((e) => e.tipo === 'imagen').map((e) => e.datos.archivo);
    this.q.borrarLienzo.run(id);
    return archivos;
  }
  todo(id) {
    return { lienzo: this.lienzo(id), elementos: this.elementos(id), conexiones: this.conexiones(id) };
  }

  // ---------- lectura ----------
  elemento(id) {
    return aElemento(this.q.elemento.get(id));
  }
  elementos(lid) {
    return this.q.elementosDe.all(lid).map(aElemento);
  }
  conexiones(lid) {
    return this.q.conexionesDe.all(lid).map(aConexion);
  }
  tarjetaDeProyecto(pid) {
    return aElemento(this.q.tarjetaDe.get(pid));
  }
  // Todas las tarjetas: qué proyecto está en qué lienzo
  tarjetas() {
    return this.q.tarjetas.all();
  }

  // Mapa en memoria de un lienzo: elementos por id, hijos por padre, rutas y tarjeta de cada elemento
  mapa(lid) {
    const porId = new Map();
    const hijos = new Map();
    for (const e of this.elementos(lid)) {
      porId.set(e.id, e);
      const k = e.padre ?? '';
      if (!hijos.has(k)) hijos.set(k, []);
      hijos.get(k).push(e);
    }
    const ordenar = (a, b) => a.y - b.y || a.x - b.x;
    for (const l of hijos.values()) l.sort(ordenar);
    const m = {
      porId,
      hijos: (padre) => hijos.get(padre ?? '') ?? [],
      abs(e) {
        let x = e.x;
        let y = e.y;
        let p = e.padre && porId.get(e.padre);
        while (p) {
          x += p.x;
          y += p.y;
          p = p.padre && porId.get(p.padre);
        }
        return { x, y };
      },
      ancestros(e) {
        const out = [];
        let p = e.padre && porId.get(e.padre);
        while (p && !out.includes(p)) {
          out.push(p);
          p = p.padre && porId.get(p.padre);
        }
        return out;
      },
      // la tarjeta de proyecto que contiene a e (o e mismo, si es una tarjeta)
      tarjeta(e) {
        if (!e) return null;
        if (e.proyecto) return e;
        return m.ancestros(e).find((a) => a.proyecto) ?? null;
      },
      descendientes(e) {
        const out = [];
        const pila = [...m.hijos(e.id)];
        while (pila.length) {
          const h = pila.pop();
          out.push(h);
          pila.push(...m.hijos(h.id));
        }
        return out;
      },
      // ruta completa desde la raíz del lienzo; con `desde`, a partir de esa caja (sin incluirla)
      ruta(e, desde = null) {
        const cadena = [...m.ancestros(e).reverse(), ...(e.tipo === 'conjunto' ? [e] : [])];
        const i = desde ? cadena.findIndex((c) => c.id === desde.id) : -1;
        return cadena.slice(i + 1).map((c) => c.datos.nombre).join(' / ');
      },
    };
    return m;
  }

  propio(lid, id, que = 'elemento') {
    const e = this.elemento(id);
    if (!e || e.lienzo !== lid) throw noHay(`no existe el ${que} ${id} en este lienzo`);
    return e;
  }

  // ---------- escritura de bajo nivel ----------
  guardar(e) {
    const t = ahora();
    e.estilo = e.estilo ?? {};
    this.q.guardar.run(
      e.id, e.lienzo, e.tipo, e.padre ?? null, e.proyecto ?? null, e.x, e.y, e.w, e.h,
      JSON.stringify(e.datos), JSON.stringify(e.estilo), e.z ?? 0, t, t,
    );
  }
  guardarConexion(c) {
    c.estilo = c.estilo ?? {};
    this.q.guardarConexion.run(c.id, c.lienzo, c.desde, c.hasta, c.texto ?? '', c.flecha ? 1 : 0, JSON.stringify(c.estilo), ahora());
  }
  tocar(lid) {
    this.q.tocarLienzo.run(ahora(), lid);
  }

  // Agranda las cajas para que contengan a sus hijos, de abajo arriba. Nunca encoge.
  ajustar(lid, padreId, eventos) {
    let pid = padreId;
    const vistos = new Set();
    while (pid && !vistos.has(pid)) {
      vistos.add(pid);
      const p = this.elemento(pid);
      if (!p || p.lienzo !== lid) break;
      const m = this.mapa(lid);
      let w = p.w;
      let h = p.h;
      for (const c of m.hijos(p.id)) {
        w = Math.max(w, c.x + c.w + MARGEN);
        h = Math.max(h, c.y + c.h + MARGEN);
      }
      if (w !== p.w || h !== p.h) {
        p.w = Math.ceil(w);
        p.h = Math.ceil(h);
        this.guardar(p);
        eventos.push({ t: 'el', el: p });
      }
      pid = p.padre;
    }
  }

  // Sitio libre para un elemento nuevo: debajo de lo último de la caja, o a la derecha de todo en la raíz
  colocar(lid, padre) {
    const m = this.mapa(lid);
    const hermanos = m.hijos(padre);
    if (padre) {
      const cab = cabeceraDe(m.porId.get(padre));
      if (!hermanos.length) return { x: MARGEN, y: cab + 12 };
      return { x: MARGEN, y: Math.max(cab + 12, ...hermanos.map((h) => h.y + h.h + 16)) };
    }
    if (!hermanos.length) return { x: 0, y: 0 };
    return {
      x: Math.max(...hermanos.map((h) => h.x + h.w)) + 80,
      y: Math.min(...hermanos.map((h) => h.y)),
    };
  }

  // Comprueba la caja donde va un elemento. `hijo`: el elemento que se mete (o { proyecto } si es una tarjeta nueva)
  comprobarPadre(lid, padre, hijo) {
    if (!padre) return null;
    const p = this.propio(lid, padre, 'conjunto');
    if (p.tipo !== 'conjunto') throw mal('solo se puede meter algo dentro de una caja');
    const m = this.mapa(lid);
    if (hijo?.id) {
      // una caja no puede ir dentro de sí misma ni de algo que tiene dentro
      if (padre === hijo.id || m.ancestros(m.porId.get(padre)).some((a) => a.id === hijo.id)) {
        throw mal('una caja no puede ir dentro de sí misma');
      }
    }
    // una tarjeta de proyecto no va dentro de otra
    const llevaTarjeta = hijo?.proyecto || (hijo?.id && m.porId.has(hijo.id) && m.descendientes(m.porId.get(hijo.id)).some((d) => d.proyecto));
    const t = m.tarjeta(m.porId.get(padre));
    if (llevaTarjeta && t) throw mal(`una tarjeta de proyecto no puede ir dentro de otra (aquí está la de «${t.datos.nombre}»)`);
    return p.id;
  }

  // Dentro de una caja, nada queda encima de la cabecera ni fuera por la izquierda
  encajar(e) {
    if (!e.padre) return;
    const p = this.elemento(e.padre);
    e.x = Math.max(e.x, 8);
    e.y = Math.max(e.y, cabeceraDe(p) + 4);
  }

  // ---------- operaciones ----------
  // d.proyecto (id): crea la tarjeta de ese proyecto
  crearElemento(lid, d, eventos) {
    this.lienzo(lid);
    const tipo = d.tipo;
    if (!TIPOS.includes(tipo)) throw mal(`tipo desconocido: ${tipo}`);
    let proyecto = null;
    if (d.proyecto) {
      if (tipo !== 'conjunto') throw mal('la tarjeta de un proyecto es una caja');
      proyecto = this.modelo.proyecto(d.proyecto);
      const ya = this.tarjetaDeProyecto(proyecto.id);
      if (ya) throw mal(`el proyecto «${proyecto.nombre}» ya tiene su tarjeta en el lienzo «${this.lienzo(ya.lienzo).nombre}»`);
    }
    const padre = this.comprobarPadre(lid, d.padre ?? null, proyecto ? { proyecto: proyecto.id } : null);
    const datos = limpiarDatos(tipo, proyecto ? { ...(d.datos ?? {}), nombre: proyecto.nombre } : d.datos ?? {});
    const med = medidas(tipo, datos, proyecto);
    const e = {
      id: d.id && ID_OK.test(d.id) && !this.elemento(d.id) ? d.id : nuevoId('pieza'),
      lienzo: lid,
      tipo,
      padre,
      proyecto: proyecto?.id ?? null,
      w: num(d.w) ? Math.max(8, d.w) : med.w,
      h: num(d.h) ? Math.max(8, d.h) : med.h,
      datos,
      estilo: mezclarEstilo('elemento', {}, d.estilo),
      z: this.q.zMax.get(lid).z + 1,
    };
    if (num(d.x) && num(d.y)) {
      e.x = d.x;
      e.y = d.y;
    } else Object.assign(e, this.colocar(lid, padre));
    this.encajar(e);
    this.guardar(e);
    const fila = this.elemento(e.id);
    eventos.push({ t: 'el', el: fila });
    this.ajustar(lid, padre, eventos);
    this.tocar(lid);
    return fila;
  }

  actualizarElemento(lid, id, c, eventos) {
    const e = this.propio(lid, id);
    if ('padre' in c) e.padre = this.comprobarPadre(lid, c.padre ?? null, e);
    for (const k of ['x', 'y', 'w', 'h']) if (num(c[k])) e[k] = k === 'w' || k === 'h' ? Math.max(8, c[k]) : c[k];
    if (num(c.z)) e.z = Math.round(c.z);
    if (c.datos) {
      if (e.proyecto && c.datos.nombre !== undefined && String(c.datos.nombre).trim() !== e.datos.nombre) {
        throw mal('el nombre de una tarjeta es el de su proyecto: cámbialo en el proyecto');
      }
      e.datos = limpiarDatos(e.tipo, { ...e.datos, ...c.datos });
    }
    if (c.estilo !== undefined) e.estilo = mezclarEstilo('elemento', e.estilo, c.estilo);
    this.encajar(e);
    this.guardar(e);
    eventos.push({ t: 'el', el: e });
    this.ajustar(lid, e.padre, eventos);
    this.tocar(lid);
    return e;
  }

  // Borra elementos (con todo lo que tengan dentro), sus flechas y los puntos de unión que se quedan solos
  borrar(lid, ids = [], cxIds = [], eventos) {
    const m = this.mapa(lid);
    const todos = new Set();
    const pila = [...ids];
    while (pila.length) {
      const id = pila.pop();
      if (todos.has(id) || !m.porId.has(id)) continue;
      todos.add(id);
      for (const h of m.hijos(id)) pila.push(h.id);
    }
    const cxs = this.conexiones(lid);
    const cxBorrar = new Set(cxIds.filter((id) => cxs.some((c) => c.id === id)));
    for (const c of cxs) if (todos.has(c.desde) || todos.has(c.hasta)) cxBorrar.add(c.id);
    // un punto que pierde flechas y se queda con menos de dos ya no une nada: se borra, con la que le quede
    const quedan = cxs.filter((c) => !cxBorrar.has(c.id));
    const toca = (c, id) => c.desde === id || c.hasta === id;
    for (const e of m.porId.values()) {
      if (e.tipo !== 'punto' || todos.has(e.id) || !ids.length) continue;
      const perdidas = cxs.some((c) => cxBorrar.has(c.id) && toca(c, e.id));
      const restantes = quedan.filter((c) => toca(c, e.id));
      if (perdidas && restantes.length < 2) {
        todos.add(e.id);
        for (const c of restantes) cxBorrar.add(c.id);
      }
    }
    for (const id of cxBorrar) {
      this.q.borrarConexion.run(id);
      eventos.push({ t: 'delcx', id });
    }
    for (const id of todos) {
      this.q.borrarElemento.run(id);
      eventos.push({ t: 'del', id });
    }
    // los puntos pegados a algo que se ha borrado se quedan sueltos donde estaban
    for (const e of m.porId.values()) {
      if (e.tipo === 'punto' && !todos.has(e.id) && e.datos.ancla && todos.has(e.datos.ancla.id)) {
        const { ancla: _, ...resto } = e.datos;
        e.datos = resto;
        this.guardar(e);
        eventos.push({ t: 'el', el: e });
      }
    }
    this.tocar(lid);
    return { elementos: [...todos], conexiones: [...cxBorrar] };
  }

  crearConexion(lid, d, eventos) {
    const a = this.propio(lid, this.resolverRef(lid, d.desde));
    const b = this.propio(lid, this.resolverRef(lid, d.hasta));
    if (a.id === b.id) throw mal('una flecha necesita dos elementos distintos');
    const estilo = mezclarEstilo('conexion', {}, d.estilo);
    const c = {
      id: nuevoId('flecha'),
      lienzo: lid,
      desde: a.id,
      hasta: b.id,
      texto: String(d.texto ?? '').slice(0, 300),
      flecha: estilo.puntas ? estilo.puntas !== 'ninguna' : d.flecha !== false,
      estilo,
    };
    this.guardarConexion(c);
    eventos.push({ t: 'cx', cx: c });
    this.tocar(lid);
    return c;
  }

  actualizarConexion(lid, id, d, eventos) {
    const c = aConexion(this.q.conexion.get(id));
    if (!c || c.lienzo !== lid) throw noHay('esa flecha no existe');
    if ('texto' in d) c.texto = String(d.texto ?? '').slice(0, 300);
    if ('flecha' in d) c.flecha = !!d.flecha;
    if (d.estilo !== undefined) {
      c.estilo = mezclarEstilo('conexion', c.estilo, d.estilo);
      if (c.estilo.puntas) c.flecha = c.estilo.puntas !== 'ninguna';
    }
    this.guardarConexion(c);
    eventos.push({ t: 'cx', cx: c });
    this.tocar(lid);
    return c;
  }

  // La caja más profunda que contiene a todos los elementos dados (sin contar a ninguno de ellos)
  padreComun(m, elems) {
    const cadenas = elems.map((e) => m.ancestros(e).map((a) => a.id));
    const elegidos = new Set(elems.map((e) => e.id));
    for (const id of cadenas[0]) {
      if (!elegidos.has(id) && cadenas.every((c) => c.includes(id))) return id;
    }
    return null;
  }

  // Varias cajas que acaban en un mismo punto. Si se da `hasta`, el punto sigue con una flecha hasta él.
  unir(lid, desde = [], hasta, eventos) {
    const ids = [...new Set(desde.map((r) => this.resolverRef(lid, r)))];
    if (ids.length < 2) throw mal('para unir hacen falta al menos dos elementos');
    const elems = ids.map((id) => this.propio(lid, id));
    if (hasta) hasta = this.propio(lid, this.resolverRef(lid, hasta)).id;
    const m = this.mapa(lid);
    const rects = elems.map((e) => ({ ...m.abs(e), w: e.w, h: e.h }));
    const maxX = Math.max(...rects.map((r) => r.x + r.w));
    const cx = rects.reduce((s, r) => s + r.x + r.w / 2, 0) / rects.length;
    const cy = rects.reduce((s, r) => s + r.y + r.h / 2, 0) / rects.length;
    let punto;
    if (hasta) {
      // con destino: el punto va pegado al borde del destino, en el lado que mira hacia los orígenes
      const destino = m.porId.get(hasta);
      const b = bordeHacia({ ...m.abs(destino), w: destino.w, h: destino.h }, { x: cx, y: cy });
      const origen = destino.padre ? m.abs(m.porId.get(destino.padre)) : { x: 0, y: 0 };
      punto = this.crearElemento(
        lid,
        { tipo: 'punto', padre: destino.padre, x: b.x - origen.x - 8, y: b.y - origen.y - 8, datos: { ancla: { id: hasta, lado: b.lado, t: b.t } } },
        eventos,
      );
    } else {
      // sin destino: el punto queda fuera de las cajas, a su derecha
      const padre = this.padreComun(m, elems);
      const origen = padre ? m.abs(m.porId.get(padre)) : { x: 0, y: 0 };
      punto = this.crearElemento(lid, { tipo: 'punto', padre, x: maxX + 80 - origen.x - 8, y: cy - origen.y - 8 }, eventos);
    }
    for (const e of elems) this.crearConexion(lid, { desde: e.id, hasta: punto.id, flecha: false }, eventos);
    if (hasta) this.crearConexion(lid, { desde: punto.id, hasta, flecha: true }, eventos);
    return punto;
  }

  // Crea una caja alrededor de los elementos dados y los mete dentro
  agrupar(lid, ids = [], nombre, eventos) {
    const elems = [...new Set(ids)].map((id) => this.propio(lid, id));
    if (!elems.length) throw mal('no hay nada que agrupar');
    const m = this.mapa(lid);
    const elegidos = new Set(elems.map((e) => e.id));
    // solo los de más arriba: si se elige una caja y algo de dentro, va la caja entera
    const raices = elems.filter((e) => !m.ancestros(e).some((a) => elegidos.has(a.id)));
    const padre = this.padreComun(m, raices);
    const rects = raices.map((e) => ({ e, ...m.abs(e) }));
    const minX = Math.min(...rects.map((r) => r.x));
    const minY = Math.min(...rects.map((r) => r.y));
    const maxX = Math.max(...rects.map((r) => r.x + r.e.w));
    const maxY = Math.max(...rects.map((r) => r.y + r.e.h));
    const origen = padre ? m.abs(m.porId.get(padre)) : { x: 0, y: 0 };
    const cx = minX - MARGEN;
    const cy = minY - CABECERA - 12;
    const conj = this.crearElemento(
      lid,
      {
        tipo: 'conjunto',
        padre,
        x: cx - origen.x,
        y: cy - origen.y,
        w: maxX - minX + 2 * MARGEN,
        h: maxY - minY + CABECERA + 12 + MARGEN,
        datos: { nombre: nombre || 'Caja' },
      },
      eventos,
    );
    for (const r of rects) this.actualizarElemento(lid, r.e.id, { padre: conj.id, x: r.x - cx, y: r.y - cy }, eventos);
    return conj;
  }

  // Deja filas tal cual (para deshacer y rehacer): primero borra, después escribe
  sincronizar(lid, d, eventos) {
    this.lienzo(lid);
    const borrarEl = new Set(d.borrar?.elementos ?? []);
    const borrarCx = new Set(d.borrar?.conexiones ?? []);
    for (const c of this.conexiones(lid)) if (borrarEl.has(c.desde) || borrarEl.has(c.hasta)) borrarCx.add(c.id);
    for (const id of borrarCx) {
      const c = this.q.conexion.get(id);
      if (c && c.lienzo_id === lid) {
        this.q.borrarConexion.run(id);
        eventos.push({ t: 'delcx', id });
      }
    }
    for (const id of borrarEl) {
      const e = this.elemento(id);
      if (e && e.lienzo === lid) {
        this.q.borrarElemento.run(id);
        eventos.push({ t: 'del', id });
      }
    }
    const filas = (d.restaurar?.elementos ?? []).filter((e) => TIPOS.includes(e?.tipo) && ID_OK.test(String(e?.id ?? '')));
    // padres antes que hijos
    const pendientes = [...filas];
    let vueltas = 0;
    while (pendientes.length && vueltas++ < 100) {
      for (let i = pendientes.length - 1; i >= 0; i--) {
        const f = pendientes[i];
        if (f.padre && !this.elemento(f.padre) && pendientes.some((p) => p.id === f.padre)) continue;
        pendientes.splice(i, 1);
        if (f.padre && !this.elemento(f.padre)) f.padre = null;
        // una tarjeta vuelve a ser la de su proyecto si el proyecto sigue existiendo y no tiene otra
        let proyecto = f.proyecto ?? null;
        if (proyecto) {
          const existe = this.db.prepare('SELECT 1 FROM proyectos WHERE id = ?').get(proyecto);
          const otra = existe && this.tarjetaDeProyecto(proyecto);
          if (!existe || (otra && otra.id !== f.id)) proyecto = null;
        }
        const e = {
          id: String(f.id),
          lienzo: lid,
          tipo: f.tipo,
          padre: f.padre ?? null,
          proyecto: f.tipo === 'conjunto' ? proyecto : null,
          x: num(f.x) ? f.x : 0,
          y: num(f.y) ? f.y : 0,
          w: num(f.w) ? f.w : 100,
          h: num(f.h) ? f.h : 100,
          datos: limpiarDatos(f.tipo, f.datos ?? {}),
          estilo: mezclarEstilo('elemento', {}, f.estilo),
          z: num(f.z) ? f.z : 0,
        };
        const existente = this.elemento(e.id);
        if (existente && existente.lienzo !== lid) continue;
        this.guardar(e);
        eventos.push({ t: 'el', el: this.elemento(e.id) });
      }
    }
    for (const f of d.restaurar?.conexiones ?? []) {
      const a = this.elemento(f.desde);
      const b = this.elemento(f.hasta);
      if (!a || !b || a.lienzo !== lid || b.lienzo !== lid || !ID_OK.test(String(f.id ?? ''))) continue;
      const c = {
        id: String(f.id),
        lienzo: lid,
        desde: a.id,
        hasta: b.id,
        texto: String(f.texto ?? ''),
        flecha: f.flecha !== false,
        estilo: mezclarEstilo('conexion', {}, f.estilo),
      };
      this.guardarConexion(c);
      eventos.push({ t: 'cx', cx: c });
    }
    this.tocar(lid);
  }

  // Un elemento por id, o una caja por ruta (desde la raíz del lienzo)
  resolverRef(lid, ref) {
    const e = this.elemento(ref);
    if (e && e.lienzo === lid) return e.id;
    const c = this.resolverConjunto(lid, ref);
    if (!c) throw mal('falta el elemento');
    return c.id;
  }
  // Una caja por id o por ruta ("Proyectos / pidefacil / Marketing"). Sin ref: la raíz del lienzo.
  resolverConjunto(lid, ref) {
    if (ref === undefined || ref === null || ref === '' || ref === '/') return null;
    const m = this.mapa(lid);
    return this.buscarCaja(m, null, String(ref), () => true);
  }
  // Busca una caja por ruta desde `base` (null: la raíz). `vale(e)`: si una caja cuenta para nombres sueltos.
  buscarCaja(m, base, ref, vale, nombreAmbito = '') {
    const directo = m.porId.get(ref);
    if (directo) {
      if (directo.tipo !== 'conjunto') throw mal(`${ref} no es una caja`);
      return directo;
    }
    let partes = ref.split(/\s*[/›>]\s*/).map((s) => s.trim()).filter(Boolean);
    // en un proyecto se admite la ruta con el nombre del proyecto delante
    if (base && partes.length && partes[0].toLowerCase() === base.datos.nombre.toLowerCase()) partes = partes.slice(1);
    if (!partes.length) return base;
    const igual = (e, n) => e.tipo === 'conjunto' && e.datos.nombre.toLowerCase() === n.toLowerCase();
    const cajasDe = (padre) => m.hijos(padre).filter((e) => e.tipo === 'conjunto');
    const rutaDe = (e) => m.ruta(e, base);
    let actual = base;
    for (const parte of partes) {
      const c = cajasDe(actual?.id ?? null).find((e) => igual(e, parte));
      if (!c) {
        if (partes.length === 1) {
          const todos = [...m.porId.values()].filter((e) => e !== base && igual(e, parte) && vale(e));
          if (todos.length === 1) return todos[0];
          if (todos.length > 1) throw mal(`hay varias cajas «${parte}»: ${todos.map((t) => `«${rutaDe(t)}» [${t.id}]`).join(', ')}. Usa la ruta completa o el id.`);
          const fuera = [...m.porId.values()].filter((e) => igual(e, parte) && m.tarjeta(e));
          if (fuera.length) {
            const t = m.tarjeta(fuera[0]);
            throw mal(`la caja «${parte}» es del proyecto «${t.datos.nombre}»${nombreAmbito ? `, no de ${nombreAmbito}` : ''}. Para escribir ahí usa proyecto «${t.datos.nombre}».`);
          }
        }
        const hay = cajasDe(actual?.id ?? null).map((e) => `«${e.datos.nombre}»`);
        throw noHay(
          `no existe la caja «${parte}» ${actual ? `dentro de «${actual === base ? actual.datos.nombre : rutaDe(actual)}»` : 'en la raíz del lienzo'}. ` +
            (hay.length ? `Ahí hay: ${hay.join(', ')}.` : 'Ahí no hay cajas.'),
        );
      }
      actual = c;
    }
    return actual;
  }

  // ---------- novedades: lo que hacen las sesiones de Claude de fuera de Ergo ----------
  // Ejecuta fn(eventos) y guarda lo de antes de cada elemento y flecha tocados, para poder deshacerlo
  conNovedad(lid, dispositivoId, resumen, fn) {
    const antesEl = new Map(this.elementos(lid).map((e) => [e.id, e]));
    const antesCx = new Map(this.conexiones(lid).map((c) => [c.id, c]));
    const eventos = [];
    const r = fn(eventos);
    const el = new Map();
    const cx = new Map();
    for (const ev of eventos) {
      if (ev.t === 'el' || ev.t === 'del') {
        const id = ev.t === 'el' ? ev.el.id : ev.id;
        if (!el.has(id)) el.set(id, antesEl.get(id) ?? null);
      } else if (ev.t === 'cx' || ev.t === 'delcx') {
        const id = ev.t === 'cx' ? ev.cx.id : ev.id;
        if (!cx.has(id)) cx.set(id, antesCx.get(id) ?? null);
      }
    }
    if (el.size || cx.size) {
      this.db
        .prepare('INSERT INTO lienzo_novedades (id, lienzo_id, dispositivo_id, resumen, paso, creado) VALUES (?, ?, ?, ?, ?, ?)')
        .run(nuevoId('novedad'), lid, dispositivoId ?? null, resumen, JSON.stringify({ el: [...el], cx: [...cx] }), ahora());
    }
    return { r, eventos };
  }
  novedades(lid) {
    const m = this.mapa(lid);
    return this.db
      .prepare('SELECT * FROM lienzo_novedades WHERE lienzo_id = ? AND visto = 0 ORDER BY creado')
      .all(lid)
      .map((n) => {
        const paso = JSON.parse(n.paso);
        return {
          id: n.id,
          lienzo: n.lienzo_id,
          resumen: n.resumen,
          creado: n.creado,
          // los elementos que siguen existiendo, para resaltarlos
          ids: paso.el.map(([id]) => id).filter((id) => m.porId.has(id)),
        };
      });
  }
  novedad(id) {
    const n = this.db.prepare('SELECT * FROM lienzo_novedades WHERE id = ?').get(id);
    if (!n) throw noHay('ese cambio ya no está en las novedades');
    return n;
  }
  marcarNovedadVista(id) {
    const n = this.novedad(id);
    this.db.prepare('UPDATE lienzo_novedades SET visto = 1 WHERE id = ?').run(id);
    return n.lienzo_id;
  }
  marcarNovedadesVistas(lid) {
    this.db.prepare('UPDATE lienzo_novedades SET visto = 1 WHERE lienzo_id = ?').run(lid);
  }
  // Vuelve a dejar como estaban los elementos y flechas que tocó ese cambio
  deshacerNovedad(id, eventos) {
    const n = this.novedad(id);
    const paso = JSON.parse(n.paso);
    const restaurar = { elementos: [], conexiones: [] };
    const borrar = { elementos: [], conexiones: [] };
    for (const [eid, antes] of paso.el) (antes ? restaurar.elementos.push(antes) : borrar.elementos.push(eid));
    for (const [cid, antes] of paso.cx) (antes ? restaurar.conexiones.push(antes) : borrar.conexiones.push(cid));
    this.sincronizar(n.lienzo_id, { restaurar, borrar }, eventos);
    this.db.prepare('DELETE FROM lienzo_novedades WHERE id = ?').run(id);
    return n.lienzo_id;
  }

  // ---------- resumen de las tarjetas: tareas abiertas y próximo evento de cada proyecto ----------
  resumenTarjetas(lid) {
    const pids = this.db.prepare('SELECT proyecto_id FROM lienzo_elementos WHERE lienzo_id = ? AND proyecto_id IS NOT NULL').all(lid);
    const d = hoy();
    const out = {};
    for (const { proyecto_id: pid } of pids) {
      const abiertas = this.modelo.tareas({ proyecto: pid, sinHechas: true, limite: 200 });
      const ev = this.modelo.eventos({ proyecto: pid, desde: d, limite: 1 })[0];
      out[pid] = {
        pendientes: abiertas.length,
        atrasadas: abiertas.filter((t) => t.fecha && t.fecha < d).length,
        tareas: abiertas.slice(0, 4).map((t) => ({ id: t.id, texto: t.texto, fecha: t.fecha, estado: t.estado })),
        proximo: ev ? { id: ev.id, titulo: ev.titulo, inicio: ev.inicio } : null,
      };
    }
    return out;
  }

  // ---------- para los agentes ----------
  // Dónde escribe una herramienta: un proyecto (su tarjeta) o un lienzo (lo que no es de ningún proyecto)
  ambito(a) {
    const vacio = (v) => v === undefined || v === null || String(v).trim() === '';
    const conP = !vacio(a.proyecto);
    const conL = !vacio(a.lienzo);
    if (!conP && !conL) {
      throw mal('di dónde: `proyecto` para lo que es de un proyecto (va a su tarjeta), o `lienzo` para lo que no es de ningún proyecto');
    }
    if (conP) {
      const p = this.modelo.resolverProyecto(String(a.proyecto).trim());
      if (!p) throw mal('falta el proyecto');
      const tarjeta = this.tarjetaDeProyecto(p.id);
      if (!tarjeta) {
        const ls = this.lienzos().map((l) => `«${l.nombre}»`);
        throw noHay(
          `el proyecto «${p.nombre}» no tiene tarjeta en ningún lienzo. Pregunta al usuario en qué lienzo la pones y créala con organizador_lienzo_tarjeta` +
            (ls.length ? ` (lienzos: ${ls.join(', ')}).` : ' (todavía no hay lienzos).'),
        );
      }
      const lienzo = this.lienzo(tarjeta.lienzo);
      if (conL) {
        const l = this.resolverLienzo(a.lienzo);
        if (l.id !== lienzo.id) throw mal(`la tarjeta de «${p.nombre}» está en el lienzo «${lienzo.nombre}», no en «${l.nombre}»`);
      }
      return { tipo: 'proyecto', proyecto: p, tarjeta, lid: lienzo.id, lienzo };
    }
    const lienzo = this.resolverLienzo(a.lienzo);
    return { tipo: 'lienzo', proyecto: null, tarjeta: null, lid: lienzo.id, lienzo };
  }
  // ¿Está e dentro del ámbito? En un lienzo, las tarjetas solo cuentan para unir con flechas y para moverlas.
  enAmbito(amb, m, e, op) {
    const t = m.tarjeta(e);
    if (amb.tipo === 'proyecto') return t?.id === amb.tarjeta.id;
    return !t || (t.id === e.id && (op === 'conectar' || op === 'mover'));
  }
  describirEl(m, e) {
    if (!e) return '';
    const d = e.datos;
    if (e.proyecto) return `tarjeta del proyecto «${d.nombre}»`;
    if (e.tipo === 'conjunto') return `caja «${corto(d.nombre)}»`;
    if (e.tipo === 'lista') return `lista «${corto((d.items ?? []).join(', '))}»`;
    if (e.tipo === 'imagen') return `imagen${d.pie ? ` «${corto(d.pie)}»` : ''}`;
    if (e.tipo === 'punto') return 'punto de unión';
    return `${e.tipo} «${corto(d.texto)}»`;
  }
  dondeEsta(m, e, lienzo) {
    const t = m.tarjeta(e);
    if (t) return `en el proyecto «${t.datos.nombre}»`;
    const r = e.padre ? m.ruta(m.porId.get(e.padre)) : '';
    return `en el lienzo «${lienzo.nombre}»${r ? ` › ${r}` : ''}, fuera de los proyectos`;
  }
  exigir(amb, m, e, op) {
    if (this.enAmbito(amb, m, e, op)) return e;
    const desc = `${this.describirEl(m, e)} [${e.id}]`;
    if (amb.tipo === 'proyecto') throw mal(`${desc} no es del proyecto «${amb.proyecto.nombre}»: está ${this.dondeEsta(m, e, amb.lienzo)}`);
    const t = m.tarjeta(e);
    throw mal(`${desc} es del proyecto «${t.datos.nombre}». Para tocarlo usa proyecto «${t.datos.nombre}»`);
  }
  // Un elemento del ámbito por id (o una caja por ruta)
  refAmbito(amb, m, ref, op) {
    const r = String(ref ?? '').trim();
    if (!r) throw mal('falta el elemento');
    const e = this.elemento(r);
    if (e) {
      if (e.lienzo !== amb.lid) throw mal(`[${r}] está en otro lienzo («${this.lienzo(e.lienzo).nombre}»)`);
      return this.exigir(amb, m, m.porId.get(e.id), op);
    }
    return this.exigir(amb, m, this.cajaAmbito(amb, m, r, op), op);
  }
  // La caja de destino dentro del ámbito. Vacío: la tarjeta (proyecto) o la raíz del lienzo.
  cajaAmbito(amb, m, ref, op = 'caja') {
    const r = String(ref ?? '').trim();
    const base = amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null;
    if (!r || r === '/') return base;
    const nombreAmbito = amb.tipo === 'proyecto' ? `«${amb.proyecto.nombre}»` : `lo que no es de ningún proyecto`;
    const c = this.buscarCaja(m, base, r, (e) => this.enAmbito(amb, m, e, 'caja'), nombreAmbito);
    if (c && c.lienzo !== amb.lid) throw mal(`[${r}] está en otro lienzo`);
    if (c && !(amb.tipo === 'proyecto' && c.id === base.id)) this.exigir(amb, m, c, op);
    return c;
  }
  rutaTexto(amb, m, caja) {
    const partes = [amb.lienzo.nombre];
    if (amb.tipo === 'proyecto') partes.push(amb.proyecto.nombre);
    const base = amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null;
    if (caja && caja !== base) partes.push(m.ruta(caja, base).split(' / ').join(' › '));
    return partes.join(' › ');
  }

  // Lienzos con sus tarjetas, para el system prompt del chat
  paraAgente() {
    const porLienzo = new Map(this.lienzos().map((l) => [l.id, { nombre: l.nombre, proyectos: [] }]));
    for (const t of this.tarjetas()) porLienzo.get(t.lienzo_id)?.proyectos.push(t.proyecto);
    return [...porLienzo.values()];
  }
  textoLienzos() {
    const lienzos = this.lienzos();
    const tarjetas = this.tarjetas();
    const out = [`Lienzos (${lienzos.length}):`];
    for (const l of lienzos) {
      const m = this.mapa(l.id);
      const ps = tarjetas.filter((t) => t.lienzo_id === l.id).map((t) => t.proyecto);
      const cajas = m.hijos(null).filter((e) => e.tipo === 'conjunto' && !e.proyecto).map((e) => `«${e.datos.nombre}»`);
      out.push(`- «${l.nombre}» [${l.id}] · ${l.elementos} elementos`);
      out.push(`  Tarjetas de proyecto: ${ps.length ? ps.join(', ') : 'ninguna'}`);
      if (cajas.length) out.push(`  Cajas sueltas (fuera de los proyectos): ${cajas.join(', ')}`);
    }
    if (!lienzos.length) out.push('(ninguno)');
    const con = new Set(tarjetas.map((t) => t.proyecto_id));
    const sin = this.modelo.proyectos({ cerrados: false }).filter((p) => !con.has(p.id)).map((p) => p.nombre);
    if (sin.length) out.push('', `Proyectos sin tarjeta: ${sin.join(', ')}`);
    out.push('', 'Para leer o escribir en lo de un proyecto usa `proyecto` (el servidor sabe en qué lienzo está su tarjeta). Usa `lienzo` solo para lo que no es de ningún proyecto.');
    return out.join('\n');
  }

  // Contenido en texto, para que lo lea un modelo. En un lienzo, las tarjetas salen cerradas.
  leerAgente(a) {
    const amb = this.ambito(a);
    const m = this.mapa(amb.lid);
    const base = this.cajaAmbito(amb, m, a.caja ?? a.dentro, 'leer');
    const tarjetaBase = amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null;
    const profundidad = num(a.profundidad) ? a.profundidad : 4;
    const cxs = this.conexiones(amb.lid);
    const incluidos = new Set();
    const out = [];
    const resumen = (e, s) => {
      const d = e.datos;
      let t;
      switch (e.tipo) {
        case 'titulo':
          t = `Título: ${d.texto}`;
          break;
        case 'texto':
          t = `Texto: ${d.texto.replace(/\n/g, `\n${s}    `)}`;
          break;
        case 'lista':
          t = `Lista:\n${d.items.map((i) => `${s}    • ${i}`).join('\n')}`;
          break;
        case 'imagen':
          t = `Imagen${d.pie ? `: ${d.pie}` : ''}`;
          break;
        case 'punto':
          t = d.ancla && m.porId.get(d.ancla.id) ? `Punto de unión, en el borde de [${d.ancla.id}]` : 'Punto de unión';
          break;
        default:
          t = e.tipo;
      }
      return t + (d.enlace ? ` (enlace: ${d.enlace})` : '');
    };
    const recorrer = (padre, nivel, sangria) => {
      for (const e of m.hijos(padre)) {
        incluidos.add(e.id);
        if (e.tipo !== 'conjunto') {
          out.push(`${sangria}- [${e.id}] ${resumen(e, sangria)}`);
          continue;
        }
        const n = m.descendientes(e).length;
        if (e.proyecto && amb.tipo === 'lienzo') {
          out.push(`${sangria}▸ Tarjeta del proyecto «${e.datos.nombre}» [${e.id}] (${n} elementos dentro; para leerla o escribir en ella usa proyecto «${e.datos.nombre}»)`);
          continue;
        }
        if (nivel >= profundidad) {
          out.push(`${sangria}▸ Caja «${e.datos.nombre}» [${e.id}] (${n} elementos dentro; lee esta caja para verlos)`);
          continue;
        }
        out.push(`${sangria}▸ Caja «${e.datos.nombre}» [${e.id}]${n ? '' : ' (vacía)'}${e.datos.plegado ? ' (plegada)' : ''}${e.datos.enlace ? ` (enlace: ${e.datos.enlace})` : ''}`);
        recorrer(e.id, nivel + 1, sangria + '  ');
      }
    };
    out.push(`Lienzo «${amb.lienzo.nombre}» [${amb.lid}]`);
    if (amb.tipo === 'proyecto') {
      const r = this.resumenTarjetas(amb.lid)[amb.proyecto.id];
      const pl = amb.proyecto.plantilla ? ` · plantilla ${amb.proyecto.plantilla}` : ' · sin plantilla';
      out.push(`Proyecto «${amb.proyecto.nombre}» (tarjeta [${tarjetaBase.id}])${pl} · ${r.pendientes} tareas abiertas (míralas con organizador_ver)`);
    }
    if (base && base !== tarjetaBase) out.push(`Caja «${m.ruta(base, tarjetaBase)}» [${base.id}]`);
    if (base) incluidos.add(base.id);
    const antes = out.length;
    recorrer(base?.id ?? null, 0, '');
    if (out.length === antes) out.push('(vacío)');
    const nombre = (id) => {
      const e = m.porId.get(id);
      if (!e) return id;
      const t = m.tarjeta(e);
      const fuera = amb.tipo === 'proyecto' ? t?.id !== amb.tarjeta.id : t && t.id !== e.id;
      return `[${id}] ${this.describirEl(m, e)}${fuera ? (t ? ` (proyecto ${t.datos.nombre})` : ' (fuera de los proyectos)') : ''}`;
    };
    const rel = cxs.filter((c) => incluidos.has(c.desde) || incluidos.has(c.hasta));
    if (rel.length) {
      out.push('', 'Flechas:');
      for (const c of rel) out.push(`- ${nombre(c.desde)} ${c.flecha ? '→' : '—'} ${nombre(c.hasta)}${c.texto ? `: ${c.texto}` : ''} {${c.id}}`);
    }
    return out.join('\n');
  }

  buscar(texto) {
    texto = String(texto ?? '').trim();
    if (!texto) return [];
    const filas = this.q.buscar.all(texto).map(aElemento);
    const mapas = new Map();
    const nombres = new Map(this.lienzos().map((l) => [l.id, l.nombre]));
    return filas.map((e) => {
      if (!mapas.has(e.lienzo)) mapas.set(e.lienzo, this.mapa(e.lienzo));
      const m = mapas.get(e.lienzo);
      const t = m.tarjeta(e);
      const d = e.datos;
      const caja = e.tipo === 'conjunto' ? e : e.padre ? m.porId.get(e.padre) : null;
      return {
        id: e.id,
        tipo: e.tipo,
        lienzo: e.lienzo,
        lienzoNombre: nombres.get(e.lienzo),
        proyecto: t?.datos.nombre ?? null,
        ruta: caja ? m.ruta(caja, t && t.id !== caja.id ? t : null) : '',
        texto: String(e.tipo === 'conjunto' ? d.nombre : e.tipo === 'lista' ? d.items.join(' · ') : d.texto ?? d.pie ?? '').slice(0, 200),
      };
    });
  }

  // Frase de lo que va a hacer una herramienta, con la ruta completa (para la ventanita y las novedades)
  describir(herramienta, a, amb, m) {
    const caja = () => this.cajaAmbito(amb, m, a.caja ?? a.dentro);
    const en = (c) => this.rutaTexto(amb, m, c);
    const nombreDe = (ref) => {
      const e = m.porId.get(String(ref)) ?? (() => {
        try {
          return this.cajaAmbito(amb, m, ref, 'conectar');
        } catch {
          return null;
        }
      })();
      return e ? this.describirEl(m, e) : `[${ref}]`;
    };
    const item = (it) => {
      if (it.tipo === 'conjunto') return `caja «${corto(it.nombre)}»${it.hijos?.length ? ` con ${it.hijos.length} dentro` : ''}`;
      if (it.tipo === 'lista') return `lista «${corto((it.items ?? []).join(', '))}»`;
      if (it.tipo === 'punto') return 'punto';
      return `${it.tipo} «${corto(it.texto)}»`;
    };
    switch (herramienta) {
      case 'anadir': {
        const c = caja();
        return { ruta: en(c), resumen: `Añadir ${(a.elementos ?? []).map(item).join(', ')}` };
      }
      case 'conectar': {
        const desde = Array.isArray(a.desde) ? a.desde : [a.desde];
        const texto = a.texto ? ` («${corto(a.texto)}»)` : '';
        if (desde.length === 1) return { ruta: en(amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null), resumen: `Flecha de ${nombreDe(desde[0])} a ${nombreDe(a.hasta)}${texto}` };
        return {
          ruta: en(amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null),
          resumen: `Unir ${desde.map(nombreDe).join(', ')} en un punto${a.hasta ? ` que va a ${nombreDe(a.hasta)}` : ''}${texto}`,
        };
      }
      case 'editar': {
        const e = m.porId.get(String(a.id));
        const cambios = ['texto', 'items', 'nombre', 'pie', 'enlace', 'plegado']
          .filter((k) => a[k] !== undefined)
          .map((k) => (k === 'plegado' ? (a[k] ? 'plegar' : 'desplegar') : `${k} → «${corto(Array.isArray(a[k]) ? a[k].join(', ') : a[k])}»`));
        const caja = e ? (e.tipo === 'conjunto' ? e : e.padre ? m.porId.get(e.padre) : null) : null;
        return { ruta: en(caja), resumen: `Cambiar ${e ? this.describirEl(m, e) : `la flecha {${a.id}}`}: ${cambios.join(', ') || 'aspecto'}` };
      }
      case 'mover': {
        const c = caja();
        return { ruta: en(c), resumen: `Mover ${(a.ids ?? []).map(nombreDe).join(', ')} a «${en(c)}»` };
      }
      case 'borrar': {
        const partes = (a.ids ?? []).map((id) => {
          const e = m.porId.get(String(id));
          const n = e ? m.descendientes(e).length : 0;
          return `${nombreDe(id)}${n ? ` (con ${n} dentro)` : ''}`;
        });
        const fl = (a.flechas ?? []).length;
        return { ruta: en(amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null), resumen: `Borrar ${[...partes, ...(fl ? [`${fl} ${fl === 1 ? 'flecha' : 'flechas'}`] : [])].join(', ')}` };
      }
      case 'representar': {
        const pl = PLANTILLAS[String(a.plantilla || amb.proyecto?.plantilla || '').toLowerCase()];
        const c = a.contenido ?? {};
        const con = pl ? pl.secciones.filter((s) => (Array.isArray(c[s.clave]) ? c[s.clave].length : c[s.clave])).map((s) => s.titulo) : [];
        return { ruta: en(amb.tarjeta ? m.porId.get(amb.tarjeta.id) : null), resumen: `Dibujar el proyecto con la plantilla «${pl?.nombre ?? a.plantilla}»: ${con.join(', ') || 'sin secciones'}` };
      }
    }
    return { ruta: amb.lienzo.nombre, resumen: herramienta };
  }

  // ---------- plantillas: dibujar un proyecto entero en su tarjeta ----------
  // Comprueba el contenido contra la plantilla. Devuelve el contenido limpio o lanza un error que dice qué arreglar.
  validarPlantilla(clavePlantilla, contenido) {
    const pl = PLANTILLAS[clavePlantilla];
    if (!pl) throw mal(`no hay ninguna plantilla «${clavePlantilla}». Hay: ${Object.keys(PLANTILLAS).join(', ')}`);
    if (!contenido || typeof contenido !== 'object' || Array.isArray(contenido)) throw mal('falta el contenido');
    const secciones = new Map(pl.secciones.map((s) => [s.clave, s]));
    const sobran = Object.keys(contenido).filter((k) => !secciones.has(k));
    if (sobran.length) throw mal(`la plantilla «${clavePlantilla}» no tiene ${sobran.map((k) => `«${k}»`).join(', ')}. Sus secciones: ${[...secciones.keys()].join(', ')}`);
    const texto = (v, max, que) => {
      const t = String(v ?? '').replace(/\s+/g, ' ').trim();
      if (t.length > max) throw mal(`${que}: como mucho ${max} caracteres (tiene ${t.length}). Resúmelo`);
      return t;
    };
    const lista = (v, s) => {
      if (!Array.isArray(v)) throw mal(`«${s.clave}» tiene que ser una lista`);
      if (v.length > s.max) throw mal(`«${s.clave}»: como mucho ${s.max} elementos (tiene ${v.length}). Quédate con lo más importante`);
      return v;
    };
    const out = {};
    for (const [k, v] of Object.entries(contenido)) {
      const s = secciones.get(k);
      if (v === null || v === undefined || (Array.isArray(v) && !v.length) || v === '') continue;
      if (s.tipo === 'texto') out[k] = texto(v, s.max, `«${k}»`);
      else if (s.tipo === 'lista') out[k] = lista(v, s).map((x, i) => texto(x, 160, `«${k}» ${i + 1}`)).filter(Boolean);
      else if (s.tipo === 'enlaces') {
        out[k] = lista(v, s).map((x, i) => {
          const url = String(x?.url ?? '').trim();
          if (!/^https?:\/\/\S{3,500}$/.test(url)) throw mal(`«${k}» ${i + 1}: la url tiene que empezar por https://`);
          return { texto: texto(x?.texto || url, 80, `«${k}» ${i + 1}`), url };
        });
      } else if (s.tipo === 'partes') {
        const claves = new Set();
        out[k] = lista(v, s).map((x, i) => {
          const clave = String(x?.clave ?? '').trim().toLowerCase();
          if (!/^[a-z0-9_-]{1,30}$/.test(clave)) throw mal(`«${k}» ${i + 1}: falta una clave corta (letras, números, - o _)`);
          if (claves.has(clave)) throw mal(`«${k}»: la clave «${clave}» está repetida`);
          claves.add(clave);
          const nombre = texto(x?.nombre, 60, `«${k}» ${clave}: nombre`);
          if (!nombre) throw mal(`«${k}» ${clave}: falta el nombre`);
          const estado = String(x?.estado ?? '').trim().toLowerCase();
          if (estado && !ESTADOS_PARTE.includes(estado)) throw mal(`«${k}» ${clave}: el estado es uno de ${ESTADOS_PARTE.join(', ')}`);
          return { clave, nombre, que_hace: texto(x?.que_hace, 160, `«${k}» ${clave}: que_hace`), estado };
        });
      } else if (s.tipo === 'relaciones') out[k] = lista(v, s);
    }
    // las relaciones van entre partes que existen
    const rel = pl.secciones.find((s) => s.tipo === 'relaciones');
    if (rel && out[rel.clave]) {
      const partes = new Set((out.partes ?? []).map((p) => p.clave));
      out[rel.clave] = out[rel.clave].map((r, i) => {
        const desde = String(r?.desde ?? '').trim().toLowerCase();
        const hasta = String(r?.hasta ?? '').trim().toLowerCase();
        if (!partes.has(desde) || !partes.has(hasta)) throw mal(`«${rel.clave}» ${i + 1}: «${desde}» y «${hasta}» tienen que ser claves de «partes»`);
        if (desde === hasta) throw mal(`«${rel.clave}» ${i + 1}: una parte no se relaciona consigo misma`);
        return { desde, hasta, texto: texto(r?.texto, 40, `«${rel.clave}» ${i + 1}: texto`) };
      });
    }
    return out;
  }

  // Dibuja (o actualiza) las secciones de la plantilla en la tarjeta del proyecto. Las piezas se reconocen por su
  // clave: lo que ya estaba se cambia en su sitio, lo que sobra se borra y lo que pusiste a mano no se toca.
  representar(pid, clavePlantilla, contenido, eventos) {
    const p = this.modelo.proyecto(pid);
    const tarjeta = this.tarjetaDeProyecto(pid);
    if (!tarjeta) throw noHay(`el proyecto «${p.nombre}» no tiene tarjeta en ningún lienzo`);
    const lid = tarjeta.lienzo;
    const pl = PLANTILLAS[clavePlantilla];
    const datosOk = this.validarPlantilla(clavePlantilla, contenido);
    this.db.prepare('UPDATE proyectos SET plantilla = ? WHERE id = ?').run(clavePlantilla, pid);

    // medidas aproximadas, algo holgadas, para que nada se monte al pintarse de verdad
    const CH = 7.6;
    const LH = 23;
    const altoTexto = (t, w) => lineas(t || ' ', Math.max(8, Math.floor((w - 34) / CH))) * LH + 30;
    const altoLista = (items, w) => items.reduce((n, i) => n + lineas(i, Math.max(8, Math.floor((w - 56) / CH))), 0) * LH + items.length * 2 + 30;
    const COL = 440;
    const HUECO = 24;
    const ANCHO = COL * 2 + HUECO; // secciones a todo el ancho de la tarjeta
    const DENTRO = CABECERA + 12; // primera fila dentro de una sección
    const SIN_ESTILO = { fondo: null, borde: null, grosor: null, linea: null, color: null, letra: null, tamano: null, alinear: null };
    const COLOR_ESTADO = { hecho: 'verde', 'en marcha': 'azul', pendiente: 'amarillo', parado: 'gris' };

    // piezas de plantilla que ya hay en la tarjeta, por clave
    let m = this.mapa(lid);
    const card = m.porId.get(tarjeta.id);
    const existentes = new Map();
    for (const e of m.descendientes(card)) if (e.datos.clave) existentes.set(e.datos.clave, e);
    const vistas = new Map(); // clave → id
    const poner = (clave, d) => {
      const viejo = existentes.get(clave);
      const datos = { ...d.datos, clave, ...(d.tipo !== 'conjunto' && d.tipo !== 'punto' ? { enlace: d.datos.enlace ?? '' } : {}) };
      if (viejo && viejo.tipo === d.tipo) {
        this.actualizarElemento(lid, viejo.id, { padre: d.padre, x: d.x, y: d.y, w: d.w, h: d.h, datos, estilo: { ...SIN_ESTILO, ...(d.estilo ?? {}) } }, eventos);
        vistas.set(clave, viejo.id);
        return viejo.id;
      }
      if (viejo) this.borrar(lid, [viejo.id], [], eventos);
      const nuevo = this.crearElemento(lid, { tipo: d.tipo, padre: d.padre, x: d.x, y: d.y, w: d.w, h: d.h, datos, estilo: d.estilo }, eventos);
      vistas.set(clave, nuevo.id);
      return nuevo.id;
    };

    // colocación: lo de una sola pieza larga y las partes, a todo el ancho; el resto en dos columnas
    const y0 = CABECERA_PROYECTO + 12;
    const col = [y0, y0];
    let fondo = y0;
    for (const s of pl.secciones) {
      const v = datosOk[s.clave];
      if (!v || s.tipo === 'relaciones') continue;
      const ancho = s.tipo === 'texto' || s.tipo === 'partes' ? ANCHO : COL;
      const dentro = ancho - 2 * MARGEN;
      let piezas = [];
      if (s.tipo === 'texto') piezas = [{ clave: `plantilla:${s.clave}:texto`, tipo: 'texto', x: MARGEN, y: DENTRO, w: dentro, h: altoTexto(v, dentro), datos: { texto: v } }];
      else if (s.tipo === 'lista') piezas = [{ clave: `plantilla:${s.clave}:lista`, tipo: 'lista', x: MARGEN, y: DENTRO, w: dentro, h: altoLista(v, dentro), datos: { items: v } }];
      else if (s.tipo === 'enlaces') {
        let y = DENTRO;
        piezas = v.map((l, i) => {
          const h = altoTexto(l.texto, dentro);
          const pz = { clave: `plantilla:${s.clave}:${i}`, tipo: 'texto', x: MARGEN, y, w: dentro, h, datos: { texto: l.texto, enlace: l.url } };
          y += h + 8;
          return pz;
        });
      } else if (s.tipo === 'partes') {
        const POR_FILA = 3;
        const w = Math.floor((dentro - (POR_FILA - 1) * 12) / POR_FILA);
        let y = DENTRO;
        for (let i = 0; i < v.length; i += POR_FILA) {
          const fila = v.slice(i, i + POR_FILA).map((pt) => {
            const t = [pt.nombre, pt.que_hace, pt.estado ? `● ${pt.estado}` : ''].filter(Boolean).join('\n');
            return { pt, t, h: altoTexto(t, w) };
          });
          const alto = Math.max(...fila.map((f) => f.h));
          fila.forEach((f, j) => piezas.push({
            clave: `plantilla:partes:${f.pt.clave}`, tipo: 'texto', x: MARGEN + j * (w + 12), y, w, h: alto, datos: { texto: f.t },
            estilo: f.pt.estado ? { borde: COLOR_ESTADO[f.pt.estado], grosor: 2 } : undefined,
          }));
          y += alto + 12;
        }
      }
      const altoCaja = Math.max(...piezas.map((pz) => pz.y + pz.h)) + MARGEN;
      let x;
      let y;
      if (ancho === ANCHO) {
        y = Math.max(...col);
        x = MARGEN;
        col[0] = col[1] = y + altoCaja + 16;
      } else {
        const c = col[0] <= col[1] ? 0 : 1;
        x = MARGEN + c * (COL + HUECO);
        y = col[c];
        col[c] = y + altoCaja + 16;
      }
      fondo = Math.max(fondo, y + altoCaja);
      const caja = poner(`plantilla:${s.clave}`, { tipo: 'conjunto', padre: card.id, x, y, w: ancho, h: altoCaja, datos: { nombre: s.titulo } });
      for (const pz of piezas) poner(pz.clave, { ...pz, padre: caja });
    }

    // lo que ya no está en la plantilla se borra (con lo que tenga dentro)
    const sobran = [...existentes.entries()].filter(([k]) => !vistas.has(k)).map(([, e]) => e.id);
    if (sobran.length) this.borrar(lid, sobran, [], eventos);

    // relaciones: se rehacen las flechas entre partes de la plantilla
    const piezasIds = new Set(vistas.values());
    const viejas = this.conexiones(lid).filter((c) => piezasIds.has(c.desde) && piezasIds.has(c.hasta)).map((c) => c.id);
    if (viejas.length) this.borrar(lid, [], viejas, eventos);
    const rel = pl.secciones.find((s) => s.tipo === 'relaciones');
    for (const r of (rel && datosOk[rel.clave]) || []) {
      this.crearConexion(lid, { desde: vistas.get(`plantilla:partes:${r.desde}`), hasta: vistas.get(`plantilla:partes:${r.hasta}`), texto: r.texto, estilo: { forma: 'curva' } }, eventos);
    }

    // lo puesto a mano en la tarjeta que quedaría debajo de la plantilla baja, junto, hasta después de ella
    m = this.mapa(lid);
    const aMano = m.hijos(card.id).filter((h) => !h.datos.clave);
    const tapados = aMano.filter((h) => h.y < fondo + 16);
    if (tapados.length) {
      const dy = fondo + 24 - Math.min(...tapados.map((h) => h.y));
      for (const h of aMano) if (h.y + dy > h.y) this.actualizarElemento(lid, h.id, { y: h.y + dy }, eventos);
    }

    // la tarjeta, del tamaño de lo dibujado (y de lo que hubiera puesto el usuario)
    m = this.mapa(lid);
    const cardAhora = m.porId.get(tarjeta.id);
    let abajo = fondo;
    for (const h of m.hijos(card.id)) if (!h.datos.clave) abajo = Math.max(abajo, h.y + h.h);
    const anchoCard = Math.max(ANCHO + 2 * MARGEN, ...m.hijos(card.id).map((h) => h.x + h.w + MARGEN));
    this.actualizarElemento(lid, card.id, { w: anchoCard, h: abajo + MARGEN }, eventos);

    // lo que hay a la derecha en el lienzo y ahora quedaría debajo de la tarjeta, se aparta
    if (!cardAhora.padre) {
      m = this.mapa(lid);
      const r = m.porId.get(card.id);
      for (const e of m.hijos(null)) {
        if (e.id === r.id || e.x < r.x) continue;
        const choca = e.x < r.x + r.w && e.x + e.w > r.x && e.y < r.y + r.h && e.y + e.h > r.y;
        if (choca) this.actualizarElemento(lid, e.id, { x: r.x + r.w + 80 }, eventos);
      }
    }
    this.tocar(lid);
    return { lienzo: lid, tarjeta: card.id, plantilla: clavePlantilla, piezas: vistas.size };
  }

  // Ejecuta una herramienta de un agente. meta.origen: 'agente' (sesión de fuera: queda como novedad) o 'chat' (confirmado).
  // Devuelve { texto, resultado, lid }.
  ejecutar(herramienta, a = {}, meta = {}) {
    if (!HERRAMIENTAS_AGENTE.includes(herramienta)) throw mal(`herramienta de lienzo desconocida: ${herramienta}`);
    if (herramienta === 'crear_lienzo') {
      const l = this.crearLienzo(a.nombre, a.id);
      return { texto: `Lienzo creado: «${l.nombre}» [${l.id}]`, resultado: l, lid: l.id };
    }
    if (herramienta === 'tarjeta') {
      if (!a.proyecto || !a.lienzo) throw mal('para poner la tarjeta de un proyecto hacen falta `proyecto` y `lienzo`');
      const p = this.modelo.resolverProyecto(String(a.proyecto).trim());
      const ya = this.tarjetaDeProyecto(p.id);
      if (ya) throw mal(`el proyecto «${p.nombre}» ya tiene su tarjeta en el lienzo «${this.lienzo(ya.lienzo).nombre}»`);
      const lienzo = this.resolverLienzo(a.lienzo);
      const amb = { tipo: 'lienzo', proyecto: null, tarjeta: null, lid: lienzo.id, lienzo };
      const m = this.mapa(lienzo.id);
      const caja = this.cajaAmbito(amb, m, a.caja ?? a.dentro);
      const hacer = (eventos) => this.crearElemento(lienzo.id, { tipo: 'conjunto', proyecto: p.id, padre: caja?.id ?? null, id: a.id }, eventos);
      const resumen = `Tarjeta del proyecto «${p.nombre}» en «${this.rutaTexto(amb, m, caja)}»`;
      const e = this.correr(lienzo.id, meta, resumen, hacer);
      return { texto: `Hecho: ${resumen} [${e.id}]`, resultado: e, lid: lienzo.id };
    }

    const amb = this.ambito(a);
    const lid = amb.lid;
    const m = this.mapa(lid);
    const { resumen, ruta } = this.describir(herramienta, a, amb, m);
    let hacer;
    let texto;
    switch (herramienta) {
      case 'anadir': {
        const caja = this.cajaAmbito(amb, m, a.caja ?? a.dentro);
        const items = Array.isArray(a.elementos) ? a.elementos : [];
        if (!items.length) throw mal('no hay elementos que añadir');
        hacer = (eventos) => {
          const creados = [];
          const crear = (it, padre) => {
            const tipo = it.tipo;
            let datos;
            if (tipo === 'titulo' || tipo === 'texto') datos = { texto: it.texto ?? '' };
            else if (tipo === 'lista') datos = { items: it.items ?? [] };
            else if (tipo === 'conjunto') datos = { nombre: it.nombre ?? 'Caja' };
            else if (tipo === 'punto') datos = {};
            else throw mal(`aquí solo se pueden añadir titulo, texto, lista, conjunto o punto (no ${tipo})`);
            if (it.enlace) datos.enlace = it.enlace;
            const e = this.crearElemento(lid, { tipo, padre, datos, w: it.ancho, id: it.id }, eventos);
            creados.push(e);
            if (tipo === 'conjunto') for (const h of it.hijos ?? []) crear(h, e.id);
          };
          for (const it of items) crear(it, caja?.id ?? null);
          return creados;
        };
        texto = (r) => `Hecho en «${ruta}»:\n${r.map((e) => `- [${e.id}] ${this.describirEl(m, this.elemento(e.id))}`).join('\n')}`;
        break;
      }
      case 'conectar': {
        const desde = (Array.isArray(a.desde) ? a.desde : [a.desde]).map((r) => this.refAmbito(amb, m, r, 'conectar').id);
        const hasta = a.hasta ? this.refAmbito(amb, m, a.hasta, 'conectar').id : null;
        if (desde.length === 1 && !hasta) throw mal('con un solo `desde` hace falta `hasta`');
        hacer = (eventos) => {
          if (desde.length === 1) return this.crearConexion(lid, { desde: desde[0], hasta, texto: a.texto ?? '', estilo: a.estilo }, eventos);
          const punto = this.unir(lid, desde, hasta, eventos);
          if (a.texto && hasta) {
            const final = this.conexiones(lid).find((c) => c.desde === punto.id && c.hasta === hasta);
            if (final) this.actualizarConexion(lid, final.id, { texto: a.texto }, eventos);
          }
          return punto;
        };
        texto = (r) => `Hecho: ${resumen} [${r.id}]`;
        break;
      }
      case 'editar': {
        const id = String(a.id ?? '');
        const e = m.porId.get(id);
        const datos = {};
        for (const k of ['texto', 'items', 'nombre', 'pie', 'enlace', 'plegado']) if (a[k] !== undefined) datos[k] = a[k];
        if (e) {
          this.exigir(amb, m, e, 'editar');
          if (e.proyecto && datos.nombre !== undefined) throw mal('el nombre de una tarjeta es el de su proyecto: cámbialo con el proyecto, no en el lienzo');
          const cuerpo = { ...(Object.keys(datos).length ? { datos } : {}), ...(a.estilo ? { estilo: a.estilo } : {}) };
          if (!Object.keys(cuerpo).length) throw mal('no hay nada que cambiar');
          hacer = (eventos) => this.actualizarElemento(lid, id, cuerpo, eventos);
        } else {
          const c = this.conexiones(lid).find((x) => x.id === id);
          if (!c) throw noHay(`no existe [${id}] en el lienzo «${amb.lienzo.nombre}»`);
          this.exigir(amb, m, m.porId.get(c.desde), 'conectar');
          this.exigir(amb, m, m.porId.get(c.hasta), 'conectar');
          const cuerpo = { ...(a.texto !== undefined ? { texto: a.texto } : {}), ...(a.estilo ? { estilo: a.estilo } : {}) };
          if (!Object.keys(cuerpo).length) throw mal('no hay nada que cambiar');
          hacer = (eventos) => this.actualizarConexion(lid, id, cuerpo, eventos);
        }
        texto = () => `Hecho: ${resumen}`;
        break;
      }
      case 'mover': {
        const ids = (a.ids ?? []).map((r) => this.refAmbito(amb, m, r, 'mover').id);
        if (!ids.length) throw mal('no hay nada que mover');
        const caja = this.cajaAmbito(amb, m, a.caja ?? a.dentro);
        hacer = (eventos) =>
          ids.map((id) => this.actualizarElemento(lid, id, { padre: caja?.id ?? null, ...this.colocar(lid, caja?.id ?? null) }, eventos));
        texto = () => `Hecho: ${resumen}`;
        break;
      }
      case 'borrar': {
        const ids = (a.ids ?? []).map((r) => this.refAmbito(amb, m, r, 'borrar').id);
        const cxs = this.conexiones(lid);
        const flechas = (a.flechas ?? []).map((id) => {
          const c = cxs.find((x) => x.id === id);
          if (!c) throw noHay(`no existe la flecha {${id}} en el lienzo «${amb.lienzo.nombre}»`);
          this.exigir(amb, m, m.porId.get(c.desde), 'conectar');
          this.exigir(amb, m, m.porId.get(c.hasta), 'conectar');
          return id;
        });
        if (!ids.length && !flechas.length) throw mal('no hay nada que borrar');
        hacer = (eventos) => this.borrar(lid, ids, flechas, eventos);
        texto = (r) => `Hecho: borrados ${r.elementos.length} elementos y ${r.conexiones.length} flechas en «${ruta}».`;
        break;
      }
      case 'representar': {
        if (amb.tipo !== 'proyecto') throw mal('para dibujar un proyecto con su plantilla di el `proyecto`');
        const p = amb.proyecto;
        const actual = p.plantilla || '';
        const pl = String(a.plantilla ?? '').trim().toLowerCase() || actual;
        if (!pl) throw mal(`el proyecto «${p.nombre}» aún no tiene plantilla. Elige una (${Object.keys(PLANTILLAS).join(', ')}) y pásala en «plantilla»; si no está claro, pregunta al usuario`);
        if (actual && pl !== actual && !a.cambiar_plantilla) {
          throw mal(`«${p.nombre}» usa la plantilla «${actual}». Para cambiarla pasa también cambiar_plantilla: true, y pregúntalo antes al usuario`);
        }
        const contenido = this.validarPlantilla(pl, a.contenido);
        hacer = (eventos) => this.representar(p.id, pl, contenido, eventos);
        texto = (r) => `Hecho: «${p.nombre}» dibujado con la plantilla «${PLANTILLAS[pl].nombre}» (${r.piezas} piezas) en el lienzo «${amb.lienzo.nombre}».`;
        break;
      }
    }
    const r = this.correr(lid, meta, `${resumen} · ${ruta}`, hacer);
    return { texto: texto(r), resultado: r, lid };
  }
  // Ejecuta y avisa. Las sesiones de fuera dejan una novedad que se puede deshacer.
  correr(lid, meta, resumen, hacer) {
    if (meta.origen === 'agente') {
      const { r, eventos } = this.conNovedad(lid, meta.dispositivo_id, resumen, hacer);
      this.emitir(lid, eventos);
      return r;
    }
    const eventos = [];
    const r = hacer(eventos);
    this.emitir(lid, eventos);
    return r;
  }

  // Propuesta del chat: se fijan ya los ids de lo que se creará (otras propuestas del mismo mensaje pueden usarlos)
  // y se ensaya, sin guardar, después de lo que ya está propuesto en ese mensaje.
  preparar(lote, datos) {
    const herramienta = String(datos?.herramienta ?? '');
    if (!HERRAMIENTAS_AGENTE.includes(herramienta)) throw mal(`herramienta de lienzo desconocida: ${herramienta}`);
    const args = structuredClone(datos.args ?? {});
    const fijar = (items) => {
      for (const it of Array.isArray(items) ? items : []) {
        if (it && typeof it === 'object') {
          it.id = nuevoId('pieza');
          fijar(it.hijos);
        }
      }
    };
    if (herramienta === 'anadir') fijar(args.elementos);
    if (herramienta === 'tarjeta') args.id = nuevoId('pieza');
    if (herramienta === 'crear_lienzo') args.id = nuevoId('lienzo');
    let info;
    this.ensayar(() => {
      this.repetirLote(lote);
      if (herramienta === 'crear_lienzo') info = { ruta: String(args.nombre ?? '').trim(), resumen: `Lienzo nuevo «${String(args.nombre ?? '').trim()}»`, proyecto: null, lienzo: String(args.nombre ?? '').trim() };
      else if (herramienta === 'tarjeta') {
        const p = args.proyecto ? this.modelo.buscarProyecto(String(args.proyecto).trim()) : null;
        info = { ruta: String(args.lienzo ?? ''), resumen: `Poner la tarjeta del proyecto «${p?.nombre ?? args.proyecto}»`, proyecto: p?.nombre ?? null, lienzo: String(args.lienzo ?? '') };
      } else {
        const amb = this.ambito(args);
        const d = this.describir(herramienta, args, amb, this.mapa(amb.lid));
        info = { ...d, proyecto: amb.proyecto?.nombre ?? null, lienzo: amb.lienzo.nombre };
      }
      const r = this.ejecutar(herramienta, args, { origen: 'chat' });
      if (herramienta === 'tarjeta') info.ruta = r.texto.replace(/^Hecho: .*? en «(.*)» \[.*$/, '$1');
      info.texto = r.texto;
    });
    return { herramienta, args, ...info };
  }
  // Repite en el ensayo lo que ya está propuesto en el mismo mensaje (proyectos nuevos y cambios en lienzos)
  repetirLote(lote) {
    const filas = this.db.prepare("SELECT * FROM propuestas WHERE lote = ? AND estado = 'pendiente' ORDER BY creado").all(lote);
    for (const f of filas) {
      const d = JSON.parse(f.datos);
      try {
        if (f.accion === 'crear_proyecto') this.modelo.crearProyecto(d);
        else if (f.accion === 'apuntar' && d.base === 'proyecto') this.modelo.crearProyecto({ nombre: d.texto });
        else if (f.accion === 'lienzo') this.ejecutar(d.herramienta, d.args, { origen: 'chat' });
      } catch {
        /* lo que ya no se pueda hacer no impide ensayar lo nuevo */
      }
    }
  }
}
