// Lógica del organizador: proyectos, tareas, eventos, notas, bandeja, propuestas, tipos, dispositivos.
import crypto from 'node:crypto';
import { hashToken, nuevoToken } from './auth.js';
import { REGLAS_INICIALES, REGLAS_V1, REGLAS_V2, REGLAS_V3, TIPOS_FIJOS } from './reglas.js';

export class ErrorOrg extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}
const mal = (m) => new ErrorOrg(400, m);
const noHay = (m) => new ErrorOrg(404, m);

const PREFIJO = {
  proyecto: 'p', tarea: 't', evento: 'e', nota: 'n', bandeja: 'b', propuesta: 'pr', dispositivo: 'd', tipo: 'ti',
  lienzo: 'lz', pieza: 'le', flecha: 'lc', novedad: 'nv',
};
export const nuevoId = (clase) => `${PREFIJO[clase]}_${crypto.randomBytes(5).toString('hex')}`;
export const ahora = () => new Date().toISOString();

// ---------- fechas en hora de Madrid ----------
export const ZONA = 'Europe/Madrid';
const fmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
// 'YYYY-MM-DD HH:MM' local
export const localAhora = (d = new Date()) => fmt.format(d).replace(',', '');
export const hoy = (d = new Date()) => localAhora(d).slice(0, 10);
export function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const diaSemana = (fecha) => DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()];

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const RE_INICIO = /^\d{4}-\d{2}-\d{2}(T([01]\d|2[0-3]):[0-5]\d)?$/;
const ESTADOS_TAREA = ['pendiente', 'en_curso', 'hecha'];
const ESTADOS_PROYECTO = ['activo', 'parado', 'cerrado'];
const BASES_NUEVAS = ['tarea', 'evento', 'nota'];

function texto(v, campo = 'texto', max = 4000) {
  const t = String(v ?? '').trim();
  if (!t) throw mal(`falta ${campo}`);
  if (t.length > max) throw mal(`${campo} demasiado largo`);
  return t;
}
function fechaOpcional(v) {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  if (!RE_FECHA.test(v)) throw mal(`fecha no válida: ${v} (formato YYYY-MM-DD)`);
  return v;
}
function horaOpcional(v) {
  if (v === undefined || v === null || v === '') return null;
  if (!RE_HORA.test(v)) throw mal(`hora no válida: ${v} (formato HH:MM)`);
  return v;
}

export class Modelo {
  constructor(db) {
    this.db = db;
    this.iniciar();
  }

  // alTerminarTx(ok): lo usan los lienzos para avisar a las ventanas solo de lo que queda guardado
  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      this.db.exec('COMMIT');
      this.alTerminarTx?.(true);
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      this.alTerminarTx?.(false);
      throw e;
    }
  }

  // Tipos fijos y reglas iniciales la primera vez
  iniciar() {
    const ins = this.db.prepare(
      'INSERT OR IGNORE INTO tipos (id, nombre, base, ejemplo, descripcion, fijo, creado) VALUES (?, ?, ?, ?, ?, 1, ?)',
    );
    for (const t of TIPOS_FIJOS) ins.run(nuevoId('tipo'), t.nombre, t.base, t.ejemplo, t.descripcion, ahora());
    const reglas = this.ajuste('reglas');
    // las reglas sin tocar de la primera versión pasan a las de ahora (con los lienzos)
    if (reglas === null || reglas === REGLAS_V1 || reglas === REGLAS_V2 || reglas === REGLAS_V3) this.ponerAjuste('reglas', REGLAS_INICIALES);
  }

  // ---------- ajustes ----------
  ajuste(clave, def = null) {
    const r = this.db.prepare('SELECT valor FROM ajustes WHERE clave = ?').get(clave);
    return r ? r.valor : def;
  }
  ponerAjuste(clave, valor) {
    this.db
      .prepare('INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor')
      .run(clave, String(valor));
  }
  ajustesAvisos() {
    return {
      hora_manana: this.ajuste('hora_manana', '08:00'),
      resumen_activo: this.ajuste('resumen_activo', '0') === '1',
      resumen_hora: this.ajuste('resumen_hora', '08:00'),
      aviso_evento_min: Number(this.ajuste('aviso_evento_min', '15')),
    };
  }
  cambiarAjustesAvisos(d) {
    if (d.hora_manana !== undefined) this.ponerAjuste('hora_manana', horaOpcional(d.hora_manana) ?? '08:00');
    if (d.resumen_hora !== undefined) this.ponerAjuste('resumen_hora', horaOpcional(d.resumen_hora) ?? '08:00');
    if (d.resumen_activo !== undefined) this.ponerAjuste('resumen_activo', d.resumen_activo ? '1' : '0');
    if (d.aviso_evento_min !== undefined) {
      const n = Number(d.aviso_evento_min);
      if (!Number.isInteger(n) || n < 0 || n > 10080) throw mal('minutos de aviso no válidos');
      this.ponerAjuste('aviso_evento_min', n);
    }
    return this.ajustesAvisos();
  }
  reglas() {
    return this.ajuste('reglas', REGLAS_INICIALES);
  }
  cambiarReglas(t) {
    this.ponerAjuste('reglas', texto(t, 'reglas', 20000));
    return this.reglas();
  }

  // ---------- proyectos ----------
  filaProyecto(p) {
    return p && { ...p, alias: JSON.parse(p.alias) };
  }
  proyectos({ cerrados = true } = {}) {
    const filas = this.db
      .prepare(
        `SELECT p.*,
           (SELECT COUNT(*) FROM tareas t WHERE t.proyecto_id = p.id AND t.estado != 'hecha') AS pendientes,
           (SELECT COUNT(*) FROM tareas t WHERE t.proyecto_id = p.id AND t.estado != 'hecha' AND t.fecha < ?) AS atrasadas
         FROM proyectos p ${cerrados ? '' : "WHERE p.estado != 'cerrado'"}
         ORDER BY CASE p.estado WHEN 'activo' THEN 0 WHEN 'parado' THEN 1 ELSE 2 END, p.nombre COLLATE NOCASE`,
      )
      .all(hoy());
    return filas.map((p) => this.filaProyecto(p));
  }
  proyecto(id) {
    const p = this.filaProyecto(this.db.prepare('SELECT * FROM proyectos WHERE id = ?').get(id));
    if (!p) throw noHay('ese proyecto no existe');
    return p;
  }
  // Busca un proyecto por id, nombre o alias. null si ref está vacío.
  buscarProyecto(ref) {
    const r = String(ref ?? '').trim();
    if (!r) return null;
    const porId = this.db.prepare('SELECT * FROM proyectos WHERE id = ?').get(r);
    if (porId) return this.filaProyecto(porId);
    const porNombre = this.db.prepare('SELECT * FROM proyectos WHERE nombre = ? COLLATE NOCASE').get(r);
    if (porNombre) return this.filaProyecto(porNombre);
    const bajo = r.toLowerCase();
    for (const p of this.proyectos()) if (p.alias.some((a) => a.toLowerCase() === bajo)) return p;
    return undefined;
  }
  resolverProyecto(ref) {
    const p = this.buscarProyecto(ref);
    if (p === undefined) throw noHay(`no hay ningún proyecto "${ref}"`);
    return p;
  }
  limpiarAlias(alias, propioId = null) {
    const lista = (Array.isArray(alias) ? alias : String(alias ?? '').split(','))
      .map((a) => String(a).trim())
      .filter(Boolean);
    for (const a of lista) {
      const otro = this.buscarProyecto(a);
      if (otro && otro.id !== propioId) throw mal(`el alias "${a}" ya lo usa el proyecto ${otro.nombre}`);
    }
    return JSON.stringify([...new Set(lista)]);
  }
  crearProyecto(d) {
    const nombre = texto(d.nombre, 'nombre', 80);
    if (this.buscarProyecto(nombre)) throw mal(`ya existe un proyecto "${nombre}"`);
    const estado = d.estado ?? 'activo';
    if (!ESTADOS_PROYECTO.includes(estado)) throw mal('estado de proyecto no válido');
    const id = nuevoId('proyecto');
    const t = ahora();
    this.db
      .prepare('INSERT INTO proyectos (id, nombre, alias, color, estado, planner, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, nombre, this.limpiarAlias(d.alias ?? [], null), String(d.color ?? ''), estado, String(d.planner ?? ''), t, t);
    return this.proyecto(id);
  }
  cambiarProyecto(id, d) {
    const p = this.proyecto(id);
    const nombre = d.nombre !== undefined ? texto(d.nombre, 'nombre', 80) : p.nombre;
    if (d.nombre !== undefined) {
      const otro = this.buscarProyecto(nombre);
      if (otro && otro.id !== id) throw mal(`ya existe un proyecto "${nombre}"`);
    }
    const estado = d.estado ?? p.estado;
    if (!ESTADOS_PROYECTO.includes(estado)) throw mal('estado de proyecto no válido');
    const alias = d.alias !== undefined ? this.limpiarAlias(d.alias, id) : JSON.stringify(p.alias);
    this.db
      .prepare('UPDATE proyectos SET nombre = ?, alias = ?, color = ?, estado = ?, planner = ?, actualizado = ? WHERE id = ?')
      .run(nombre, alias, String(d.color ?? p.color), estado, String(d.planner ?? p.planner), ahora(), id);
    return this.proyecto(id);
  }
  borrarProyecto(id) {
    const p = this.proyecto(id);
    // su tarjeta en un lienzo se queda como una caja normal, con el último nombre del proyecto
    this.db.prepare("UPDATE lienzo_elementos SET datos = json_set(datos, '$.nombre', ?) WHERE proyecto_id = ?").run(p.nombre, id);
    this.db.prepare('DELETE FROM proyectos WHERE id = ?').run(id);
  }

  // ---------- tipos ----------
  tipos() {
    return this.db.prepare('SELECT * FROM tipos ORDER BY fijo DESC, creado').all();
  }
  tipo(nombre) {
    return this.db.prepare('SELECT * FROM tipos WHERE nombre = ? COLLATE NOCASE').get(String(nombre ?? '').trim());
  }
  validarTipo(d) {
    const nombre = texto(d.nombre, 'nombre del tipo', 40).toLowerCase();
    if (!BASES_NUEVAS.includes(d.base)) throw mal(`base no válida: ${d.base}. Puede ser ${BASES_NUEVAS.join(', ')}`);
    return { nombre, base: d.base, ejemplo: String(d.ejemplo ?? '').trim(), descripcion: texto(d.descripcion, 'descripción del tipo', 400) };
  }
  crearTipo(d) {
    const t = this.validarTipo(d);
    if (this.tipo(t.nombre)) throw mal(`ya existe el tipo "${t.nombre}"`);
    const id = nuevoId('tipo');
    this.db
      .prepare('INSERT INTO tipos (id, nombre, base, ejemplo, descripcion, fijo, creado) VALUES (?, ?, ?, ?, ?, 0, ?)')
      .run(id, t.nombre, t.base, t.ejemplo, t.descripcion, ahora());
    return this.db.prepare('SELECT * FROM tipos WHERE id = ?').get(id);
  }
  cambiarTipo(id, d) {
    const actual = this.db.prepare('SELECT * FROM tipos WHERE id = ?').get(id);
    if (!actual) throw noHay('ese tipo no existe');
    if (actual.fijo) {
      // de los fijos solo se cambian el ejemplo y la descripción
      this.db
        .prepare('UPDATE tipos SET ejemplo = ?, descripcion = ? WHERE id = ?')
        .run(String(d.ejemplo ?? actual.ejemplo), String(d.descripcion ?? actual.descripcion), id);
    } else {
      const t = this.validarTipo({ ...actual, ...d });
      const otro = this.tipo(t.nombre);
      if (otro && otro.id !== id) throw mal(`ya existe el tipo "${t.nombre}"`);
      this.db
        .prepare('UPDATE tipos SET nombre = ?, base = ?, ejemplo = ?, descripcion = ? WHERE id = ?')
        .run(t.nombre, t.base, t.ejemplo, t.descripcion, id);
    }
    return this.db.prepare('SELECT * FROM tipos WHERE id = ?').get(id);
  }
  borrarTipo(id) {
    const t = this.db.prepare('SELECT * FROM tipos WHERE id = ?').get(id);
    if (!t) throw noHay('ese tipo no existe');
    if (t.fijo) throw mal('los tipos fijos no se borran');
    this.db.prepare('DELETE FROM tipos WHERE id = ?').run(id);
  }

  // ---------- tareas, eventos y notas ----------
  claseDe(id) {
    const p = String(id ?? '').split('_')[0];
    return { t: 'tarea', e: 'evento', n: 'nota' }[p] ?? null;
  }
  tabla(clase) {
    return { tarea: 'tareas', evento: 'eventos', nota: 'notas' }[clase];
  }
  // Añade el nombre del proyecto a cada fila
  conProyecto(filas) {
    const nombres = new Map(this.db.prepare('SELECT id, nombre, color FROM proyectos').all().map((p) => [p.id, p]));
    return filas.map((f) => ({ ...f, proyecto: nombres.get(f.proyecto_id)?.nombre ?? null, color: nombres.get(f.proyecto_id)?.color ?? '' }));
  }
  elemento(id) {
    const clase = this.claseDe(id);
    if (!clase) throw noHay(`id no reconocido: ${id}`);
    const f = this.db.prepare(`SELECT * FROM ${this.tabla(clase)} WHERE id = ?`).get(id);
    if (!f) throw noHay(`no existe ${id}`);
    return { clase, ...this.conProyecto([f])[0] };
  }

  tareas({ proyecto, estado, desde, hasta, sinHechas, limite = 500 } = {}) {
    const w = [];
    const a = [];
    if (proyecto !== undefined) {
      const p = this.resolverProyecto(proyecto);
      w.push('proyecto_id IS ?');
      a.push(p?.id ?? null);
    }
    if (estado) {
      w.push('estado = ?');
      a.push(estado);
    }
    if (sinHechas) w.push("estado != 'hecha'");
    if (desde) {
      w.push('fecha >= ?');
      a.push(desde);
    }
    if (hasta) {
      w.push('fecha <= ?');
      a.push(hasta);
    }
    const sql = `SELECT * FROM tareas ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
      ORDER BY CASE estado WHEN 'en_curso' THEN 0 WHEN 'pendiente' THEN 1 ELSE 2 END, fecha IS NULL, fecha, orden, creado LIMIT ?`;
    return this.conProyecto(this.db.prepare(sql).all(...a, limite));
  }
  eventos({ proyecto, desde, hasta, limite = 500 } = {}) {
    const w = [];
    const a = [];
    if (proyecto !== undefined) {
      const p = this.resolverProyecto(proyecto);
      w.push('proyecto_id IS ?');
      a.push(p?.id ?? null);
    }
    // inicio puede ser 'YYYY-MM-DD' o 'YYYY-MM-DDTHH:MM'; se compara por el día
    if (desde) {
      w.push('substr(inicio, 1, 10) >= ?');
      a.push(desde);
    }
    if (hasta) {
      w.push('substr(inicio, 1, 10) <= ?');
      a.push(hasta);
    }
    const sql = `SELECT * FROM eventos ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY inicio LIMIT ?`;
    return this.conProyecto(this.db.prepare(sql).all(...a, limite));
  }
  notas({ proyecto, tipo, limite = 500 } = {}) {
    const w = [];
    const a = [];
    if (proyecto !== undefined) {
      const p = this.resolverProyecto(proyecto);
      w.push('proyecto_id IS ?');
      a.push(p?.id ?? null);
    }
    if (tipo) {
      w.push('tipo = ?');
      a.push(tipo);
    }
    const sql = `SELECT * FROM notas ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY creado DESC LIMIT ?`;
    return this.conProyecto(this.db.prepare(sql).all(...a, limite));
  }

  // meta: { origen, dispositivo_id }
  crearTarea(d, meta = {}) {
    const estado = d.estado ?? 'pendiente';
    if (!ESTADOS_TAREA.includes(estado)) throw mal('estado no válido: pendiente, en_curso o hecha');
    const p = this.resolverProyecto(d.proyecto ?? d.proyecto_id);
    const id = nuevoId('tarea');
    const t = ahora();
    const origen = meta.origen ?? 'persona';
    this.db
      .prepare(
        `INSERT INTO tareas (id, texto, proyecto_id, estado, fecha, tipo, origen, dispositivo_id, visto, orden, creado, actualizado, hecha_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, texto(d.texto), p?.id ?? null, estado, fechaOpcional(d.fecha) ?? null, d.tipo ?? 'tarea', origen,
        meta.dispositivo_id ?? null, origen === 'agente' ? 0 : 1, Date.now(), t, t, estado === 'hecha' ? t : null);
    return this.elemento(id);
  }
  crearEvento(d, meta = {}) {
    let inicio = d.inicio;
    if (!inicio && d.fecha) inicio = d.hora ? `${d.fecha}T${horaOpcional(d.hora)}` : d.fecha;
    if (!inicio || !RE_INICIO.test(inicio)) throw mal('el evento necesita fecha (YYYY-MM-DD) y, si tiene, hora (HH:MM)');
    const todoDia = !inicio.includes('T');
    let fin = d.fin ?? null;
    if (!fin && d.hora_fin) fin = `${inicio.slice(0, 10)}T${horaOpcional(d.hora_fin)}`;
    if (fin && !RE_INICIO.test(fin)) throw mal('fin no válido');
    if (fin && fin < inicio) throw mal('el evento termina antes de empezar');
    const aviso = d.aviso_min !== undefined && d.aviso_min !== null && d.aviso_min !== ''
      ? Number(d.aviso_min)
      : todoDia ? null : this.ajustesAvisos().aviso_evento_min;
    if (aviso !== null && (!Number.isInteger(aviso) || aviso < 0)) throw mal('aviso_min no válido');
    const p = this.resolverProyecto(d.proyecto ?? d.proyecto_id);
    const id = nuevoId('evento');
    const t = ahora();
    const origen = meta.origen ?? 'persona';
    this.db
      .prepare(
        `INSERT INTO eventos (id, titulo, inicio, fin, todo_dia, proyecto_id, aviso_min, tipo, origen, dispositivo_id, visto, creado, actualizado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, texto(d.titulo ?? d.texto, 'título'), inicio, fin, todoDia ? 1 : 0, p?.id ?? null, aviso, d.tipo ?? 'evento',
        origen, meta.dispositivo_id ?? null, origen === 'agente' ? 0 : 1, t, t);
    return this.elemento(id);
  }
  crearNota(d, meta = {}) {
    const p = this.resolverProyecto(d.proyecto ?? d.proyecto_id);
    const id = nuevoId('nota');
    const t = ahora();
    const origen = meta.origen ?? 'persona';
    this.db
      .prepare('INSERT INTO notas (id, texto, proyecto_id, tipo, origen, dispositivo_id, visto, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, texto(d.texto), p?.id ?? null, d.tipo ?? 'nota', origen, meta.dispositivo_id ?? null, origen === 'agente' ? 0 : 1, t, t);
    return this.elemento(id);
  }

  cambiar(id, d) {
    const e = this.elemento(id);
    const t = ahora();
    const proyectoId = () => {
      if (d.proyecto === undefined && d.proyecto_id === undefined) return e.proyecto_id;
      return this.resolverProyecto(d.proyecto ?? d.proyecto_id)?.id ?? null;
    };
    if (e.clase === 'tarea') {
      const estado = d.estado ?? e.estado;
      if (!ESTADOS_TAREA.includes(estado)) throw mal('estado no válido: pendiente, en_curso o hecha');
      const fecha = d.fecha !== undefined ? fechaOpcional(d.fecha) : e.fecha;
      const hechaEn = estado === 'hecha' ? (e.estado === 'hecha' ? e.hecha_en : t) : null;
      const notas = d.notas !== undefined ? String(d.notas ?? '').slice(0, 20000) : e.notas;
      this.db
        .prepare('UPDATE tareas SET texto = ?, proyecto_id = ?, estado = ?, fecha = ?, orden = ?, notas = ?, actualizado = ?, hecha_en = ? WHERE id = ?')
        .run(d.texto !== undefined ? texto(d.texto) : e.texto, proyectoId(), estado, fecha, d.orden ?? e.orden, notas, t, hechaEn, id);
    } else if (e.clase === 'evento') {
      let inicio = d.inicio ?? e.inicio;
      if (d.fecha !== undefined || d.hora !== undefined) {
        const fecha = d.fecha ?? e.inicio.slice(0, 10);
        const hora = d.hora !== undefined ? horaOpcional(d.hora) : e.inicio.slice(11, 16) || null;
        inicio = hora ? `${fecha}T${hora}` : fecha;
      }
      if (!RE_INICIO.test(inicio)) throw mal('inicio no válido');
      let fin = d.fin !== undefined ? d.fin || null : e.fin;
      if (d.hora_fin !== undefined) fin = d.hora_fin ? `${inicio.slice(0, 10)}T${horaOpcional(d.hora_fin)}` : null;
      // al mover el evento de día, el fin se mueve con él
      if (d.fin === undefined && d.hora_fin === undefined && fin && inicio.slice(0, 10) !== e.inicio.slice(0, 10)) {
        fin = `${inicio.slice(0, 10)}${fin.slice(10)}`;
      }
      if (fin && !RE_INICIO.test(fin)) throw mal('fin no válido');
      if (fin && fin < inicio) fin = null;
      const aviso = d.aviso_min !== undefined ? (d.aviso_min === null || d.aviso_min === '' ? null : Number(d.aviso_min)) : e.aviso_min;
      if (aviso !== null && (!Number.isInteger(aviso) || aviso < 0)) throw mal('aviso_min no válido');
      this.db
        .prepare('UPDATE eventos SET titulo = ?, inicio = ?, fin = ?, todo_dia = ?, proyecto_id = ?, aviso_min = ?, actualizado = ? WHERE id = ?')
        .run(d.titulo !== undefined || d.texto !== undefined ? texto(d.titulo ?? d.texto, 'título') : e.titulo, inicio, fin,
          inicio.includes('T') ? 0 : 1, proyectoId(), aviso, t, id);
    } else {
      const tipo = d.tipo !== undefined ? String(d.tipo) : e.tipo;
      this.db
        .prepare('UPDATE notas SET texto = ?, proyecto_id = ?, tipo = ?, actualizado = ? WHERE id = ?')
        .run(d.texto !== undefined ? texto(d.texto) : e.texto, proyectoId(), tipo, t, id);
    }
    return this.elemento(id);
  }
  borrar(id) {
    const e = this.elemento(id);
    this.db.prepare(`DELETE FROM ${this.tabla(e.clase)} WHERE id = ?`).run(id);
    return e;
  }

  // ---------- apuntar (lo que usan el MCP y las propuestas) ----------
  // Comprueba un apunte y lo deja listo. `pendientes` permite proyectos y tipos que se proponen en el mismo lote.
  validarApunte(a, pendientes = { proyectos: new Set(), tipos: new Map() }) {
    const nombreTipo = String(a.tipo ?? '').trim().toLowerCase();
    if (!nombreTipo) throw mal('falta el tipo del apunte');
    const tipo = this.tipo(nombreTipo) ?? pendientes.tipos.get(nombreTipo);
    if (!tipo) throw mal(`no existe el tipo "${nombreTipo}". Tipos: ${this.tipos().map((t) => t.nombre).join(', ')}`);
    if (tipo.base === 'pregunta') throw mal('una pregunta no se apunta: lee con organizador_ver y responde');
    const limpio = { tipo: tipo.nombre, base: tipo.base, texto: texto(a.texto) };
    if (tipo.base === 'proyecto') {
      if (this.buscarProyecto(limpio.texto)) throw mal(`ya existe un proyecto "${limpio.texto}"`);
      return limpio;
    }
    if (a.proyecto) {
      const p = this.buscarProyecto(a.proyecto);
      if (p) limpio.proyecto = p.nombre;
      else if (pendientes.proyectos.has(String(a.proyecto).toLowerCase())) limpio.proyecto = String(a.proyecto);
      else throw mal(`no hay ningún proyecto "${a.proyecto}". Pregunta al usuario a qué proyecto va o si hay que crearlo`);
    }
    const fecha = fechaOpcional(a.fecha);
    if (fecha) limpio.fecha = fecha;
    if (tipo.base === 'evento') {
      if (!fecha) throw mal('un evento necesita fecha');
      const hora = horaOpcional(a.hora);
      if (hora) limpio.hora = hora;
      const horaFin = horaOpcional(a.hora_fin);
      if (horaFin) limpio.hora_fin = horaFin;
      if (a.aviso_min !== undefined && a.aviso_min !== null) limpio.aviso_min = Number(a.aviso_min);
    }
    return limpio;
  }
  // Guarda un apunte ya validado. Devuelve lo creado.
  guardarApunte(a, meta) {
    const v = this.validarApunte(a);
    if (v.base === 'proyecto') return { clase: 'proyecto', ...this.crearProyecto({ nombre: v.texto }) };
    if (v.base === 'tarea') return this.crearTarea({ texto: v.texto, proyecto: v.proyecto, fecha: v.fecha, tipo: v.tipo }, meta);
    if (v.base === 'evento') {
      return this.crearEvento(
        { titulo: v.texto, fecha: v.fecha, hora: v.hora, hora_fin: v.hora_fin, aviso_min: v.aviso_min, proyecto: v.proyecto, tipo: v.tipo },
        meta,
      );
    }
    return this.crearNota({ texto: v.texto, proyecto: v.proyecto, tipo: v.tipo }, meta);
  }

  // ---------- novedades (lo apuntado por agentes externos y aún no visto) ----------
  novedades() {
    const t = this.db.prepare("SELECT *, 'tarea' AS clase FROM tareas WHERE visto = 0").all();
    const e = this.db.prepare("SELECT *, 'evento' AS clase FROM eventos WHERE visto = 0").all();
    const n = this.db.prepare("SELECT *, 'nota' AS clase FROM notas WHERE visto = 0").all();
    return this.conProyecto([...t, ...e, ...n]).sort((a, b) => a.creado.localeCompare(b.creado));
  }
  marcarVistas(ids) {
    for (const tabla of ['tareas', 'eventos', 'notas']) {
      if (ids === 'todas') this.db.prepare(`UPDATE ${tabla} SET visto = 1 WHERE visto = 0`).run();
      else for (const id of ids ?? []) this.db.prepare(`UPDATE ${tabla} SET visto = 1 WHERE id = ?`).run(id);
    }
  }

  // ---------- bandeja ----------
  anadirBandeja(t, dispositivoId = null) {
    const id = nuevoId('bandeja');
    this.db
      .prepare('INSERT INTO bandeja (id, texto, estado, dispositivo_id, creado) VALUES (?, ?, ?, ?, ?)')
      .run(id, texto(t, 'texto', 4000), 'nueva', dispositivoId, ahora());
    return this.bandejaItem(id);
  }
  bandejaItem(id) {
    const b = this.db.prepare('SELECT * FROM bandeja WHERE id = ?').get(id);
    if (!b) throw noHay('ese apunte de la bandeja no existe');
    return b;
  }
  bandeja() {
    return this.db.prepare("SELECT * FROM bandeja WHERE estado != 'hecha' ORDER BY creado").all();
  }
  // Un PC coge un apunte para clasificarlo. Si otro lo cogió hace más de 10 minutos, se le quita.
  cogerBandeja(id, dispositivoId) {
    const limite = new Date(Date.now() - 10 * 60_000).toISOString();
    const r = this.db
      .prepare(
        `UPDATE bandeja SET estado = 'cogida', cogida_por = ?, cogida_en = ?
         WHERE id = ? AND (estado = 'nueva' OR (estado = 'cogida' AND cogida_en < ?))`,
      )
      .run(dispositivoId, ahora(), id, limite);
    return r.changes === 1;
  }
  soltarBandeja(id) {
    this.db.prepare("UPDATE bandeja SET estado = 'nueva', cogida_por = NULL, cogida_en = NULL WHERE id = ? AND estado = 'cogida'").run(id);
  }
  // El PC entrega la clasificación: propuestas para confirmar en la pantalla Hoy
  clasificarBandeja(id, { acciones = [], respuesta = '' }, dispositivoId) {
    const b = this.bandejaItem(id);
    if (b.estado === 'hecha') throw mal('ese apunte ya está resuelto');
    const lote = `bandeja:${id}`;
    this.db.prepare("DELETE FROM propuestas WHERE lote = ? AND estado = 'pendiente'").run(lote);
    const creadas = [];
    const errores = [];
    for (const ac of acciones) {
      try {
        creadas.push(this.proponer(lote, 'bandeja', ac.accion ?? 'apuntar', ac.datos ?? ac, dispositivoId, id));
      } catch (e) {
        errores.push(e.message);
      }
    }
    const nota = [String(respuesta ?? '').trim(), ...errores].filter(Boolean).join('\n');
    this.db.prepare("UPDATE bandeja SET estado = 'propuesta', respuesta = ? WHERE id = ?").run(nota, id);
    return { bandeja: this.bandejaItem(id), propuestas: creadas, errores };
  }
  descartarBandeja(id) {
    this.bandejaItem(id);
    this.db.prepare("UPDATE propuestas SET estado = 'descartada' WHERE bandeja_id = ? AND estado = 'pendiente'").run(id);
    this.db.prepare("UPDATE bandeja SET estado = 'hecha' WHERE id = ?").run(id);
  }

  // ---------- propuestas ----------
  pendientesDeLote(lote) {
    const filas = this.db.prepare("SELECT * FROM propuestas WHERE lote = ? AND estado = 'pendiente'").all(lote);
    const proyectos = new Set();
    const tipos = new Map();
    for (const f of filas) {
      const d = JSON.parse(f.datos);
      if (f.accion === 'crear_proyecto') proyectos.add(String(d.nombre).toLowerCase());
      if (f.accion === 'apuntar' && d.base === 'proyecto') proyectos.add(String(d.texto).toLowerCase());
      if (f.accion === 'crear_tipo') tipos.set(d.nombre, d);
    }
    return { proyectos, tipos };
  }
  // Comprueba y guarda una propuesta. accion: apuntar, cambiar, borrar, crear_proyecto, crear_tipo
  proponer(lote, origen, accion, datos, dispositivoId, bandejaId = null) {
    let d;
    if (accion === 'apuntar') d = this.validarApunte(datos, this.pendientesDeLote(lote));
    else if (accion === 'cambiar') {
      const e = this.elemento(datos.id);
      const cambios = { ...datos };
      delete cambios.id;
      if (!Object.keys(cambios).length) throw mal('no hay nada que cambiar');
      d = { id: datos.id, cambios, antes: this.resumenElemento(e) };
    } else if (accion === 'borrar') {
      const e = this.elemento(datos.id);
      d = { id: datos.id, antes: this.resumenElemento(e) };
    } else if (accion === 'crear_proyecto') {
      const nombre = texto(datos.nombre, 'nombre', 80);
      if (this.buscarProyecto(nombre)) throw mal(`ya existe un proyecto "${nombre}"`);
      d = { nombre, alias: datos.alias ?? [] };
    } else if (accion === 'crear_tipo') {
      d = this.validarTipo(datos);
      if (this.tipo(d.nombre)) throw mal(`ya existe el tipo "${d.nombre}"`);
    } else if (accion === 'lienzo') {
      // se ensaya sin guardar: si no se puede hacer, la propuesta no llega a crearse
      d = this.lienzos.preparar(lote, datos);
    } else throw mal(`acción no válida: ${accion}`);
    const id = nuevoId('propuesta');
    this.db
      .prepare('INSERT INTO propuestas (id, lote, origen, bandeja_id, dispositivo_id, accion, datos, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, lote, origen, bandejaId, dispositivoId, accion, JSON.stringify(d), ahora());
    return this.propuesta(id);
  }
  resumenElemento(e) {
    if (e.clase === 'evento') return `${e.titulo} (${e.inicio.replace('T', ' ')})`;
    return e.texto.length > 120 ? e.texto.slice(0, 117) + '...' : e.texto;
  }
  propuesta(id) {
    const p = this.db.prepare('SELECT * FROM propuestas WHERE id = ?').get(id);
    if (!p) throw noHay('esa propuesta no existe');
    return { ...p, datos: JSON.parse(p.datos), resultado: p.resultado ? JSON.parse(p.resultado) : null };
  }
  propuestas({ lote, estado = 'pendiente', origen } = {}) {
    const w = ['estado = ?'];
    const a = [estado];
    if (lote) {
      w.push('lote = ?');
      a.push(lote);
    }
    if (origen) {
      w.push('origen = ?');
      a.push(origen);
    }
    return this.db
      .prepare(`SELECT id FROM propuestas WHERE ${w.join(' AND ')} ORDER BY creado`)
      .all(...a)
      .map((f) => this.propuesta(f.id));
  }
  // Confirma una propuesta, con los campos corregidos a mano si los hay
  confirmar(id, correccion = {}) {
    const p = this.propuesta(id);
    if (p.estado !== 'pendiente') throw mal('esa propuesta ya está resuelta');
    const meta = { origen: 'chat', dispositivo_id: p.dispositivo_id };
    let resultado;
    if (p.accion === 'apuntar') {
      const datos = { ...p.datos, ...correccion };
      // si se corrigió el tipo, la base sale del tipo nuevo
      delete datos.base;
      resultado = this.guardarApunte(datos, meta);
    } else if (p.accion === 'cambiar') resultado = this.cambiar(p.datos.id, { ...p.datos.cambios, ...correccion });
    else if (p.accion === 'borrar') resultado = this.borrar(p.datos.id);
    else if (p.accion === 'crear_proyecto') resultado = this.crearProyecto({ ...p.datos, ...correccion });
    else if (p.accion === 'crear_tipo') resultado = this.crearTipo({ ...p.datos, ...correccion });
    else if (p.accion === 'lienzo') resultado = this.lienzos.ejecutar(p.datos.herramienta, p.datos.args, meta).resultado;
    this.db
      .prepare("UPDATE propuestas SET estado = 'confirmada', resultado = ? WHERE id = ?")
      .run(JSON.stringify({ id: resultado?.id ?? null }), id);
    this.cerrarBandejaSiToca(p.bandeja_id);
    return { propuesta: this.propuesta(id), resultado };
  }
  // Confirma varias: primero proyectos y tipos nuevos, después el resto
  confirmarVarias(ids, correcciones = {}) {
    // los cambios en los lienzos van al final y en el orden en que se propusieron: pueden usar lo anterior
    const rango = (p) => (['crear_proyecto', 'crear_tipo'].includes(p.accion) ? 0 : p.datos?.base === 'proyecto' ? 1 : p.accion === 'lienzo' ? 3 : 2);
    const lista = ids.map((id) => this.propuesta(id)).sort((a, b) => rango(a) - rango(b));
    return lista.map((p) => this.confirmar(p.id, correcciones[p.id] ?? {}));
  }
  descartar(id) {
    const p = this.propuesta(id);
    if (p.estado !== 'pendiente') throw mal('esa propuesta ya está resuelta');
    this.db.prepare("UPDATE propuestas SET estado = 'descartada' WHERE id = ?").run(id);
    this.cerrarBandejaSiToca(p.bandeja_id);
    return this.propuesta(id);
  }
  cerrarBandejaSiToca(bandejaId) {
    if (!bandejaId) return;
    const quedan = this.db.prepare("SELECT COUNT(*) AS n FROM propuestas WHERE bandeja_id = ? AND estado = 'pendiente'").get(bandejaId).n;
    if (!quedan) this.db.prepare("UPDATE bandeja SET estado = 'hecha' WHERE id = ? AND estado = 'propuesta'").run(bandejaId);
  }

  // ---------- pantalla Hoy ----------
  pantallaHoy() {
    const d = hoy();
    return {
      fecha: d,
      dia: diaSemana(d),
      tareasHoy: this.tareas({ desde: d, hasta: d, sinHechas: true }),
      enCurso: this.tareas({ estado: 'en_curso' }).filter((t) => !t.fecha || t.fecha > d),
      atrasadas: this.tareas({ hasta: sumarDias(d, -1), sinHechas: true }),
      hechasHoy: this.conProyecto(this.db.prepare("SELECT * FROM tareas WHERE estado = 'hecha' AND hecha_en >= ? ORDER BY hecha_en").all(
        new Date(Date.now() - 86_400_000).toISOString(),
      )).filter((t) => hoy(new Date(t.hecha_en)) === d),
      eventosHoy: this.eventos({ desde: d, hasta: d }),
      proximos: this.eventos({ desde: sumarDias(d, 1), hasta: sumarDias(d, 7) }),
      novedades: this.novedades(),
      bandeja: this.bandeja().map((b) => ({ ...b, propuestas: this.propuestas({ lote: `bandeja:${b.id}` }) })),
    };
  }

  // ---------- búsqueda ----------
  buscar(q, limite = 50) {
    const t = String(q ?? '').trim();
    if (!t) return [];
    const like = `%${t.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
    const out = [];
    for (const p of this.db.prepare("SELECT * FROM proyectos WHERE nombre LIKE ? ESCAPE '\\' OR alias LIKE ? ESCAPE '\\' LIMIT ?").all(like, like, limite)) {
      out.push({ clase: 'proyecto', ...this.filaProyecto(p) });
    }
    const tareas = this.db.prepare("SELECT *, 'tarea' AS clase FROM tareas WHERE texto LIKE ? ESCAPE '\\' ORDER BY actualizado DESC LIMIT ?").all(like, limite);
    const eventos = this.db.prepare("SELECT *, 'evento' AS clase FROM eventos WHERE titulo LIKE ? ESCAPE '\\' ORDER BY inicio DESC LIMIT ?").all(like, limite);
    const notas = this.db.prepare("SELECT *, 'nota' AS clase FROM notas WHERE texto LIKE ? ESCAPE '\\' ORDER BY actualizado DESC LIMIT ?").all(like, limite);
    out.push(...this.conProyecto([...tareas, ...eventos, ...notas]));
    return out.slice(0, limite);
  }

  // ---------- dispositivos ----------
  crearDispositivo(nombre) {
    const id = nuevoId('dispositivo');
    const token = nuevoToken();
    const tokenPropuesta = nuevoToken();
    this.db
      .prepare('INSERT INTO dispositivos (id, nombre, token_hash, token_propuesta_hash, creado) VALUES (?, ?, ?, ?, ?)')
      .run(id, texto(nombre, 'nombre', 80), hashToken(token), hashToken(tokenPropuesta), ahora());
    return { id, nombre, token, token_propuesta: tokenPropuesta };
  }
  dispositivos() {
    return this.db.prepare('SELECT id, nombre, creado, ultimo_uso, anulado FROM dispositivos ORDER BY anulado IS NOT NULL, creado').all();
  }
  anularDispositivo(id) {
    const r = this.db.prepare('UPDATE dispositivos SET anulado = ? WHERE id = ? AND anulado IS NULL').run(ahora(), id);
    if (!r.changes) throw noHay('ese dispositivo no existe o ya está anulado');
  }
  borrarDispositivo(id) {
    const d = this.db.prepare('SELECT anulado FROM dispositivos WHERE id = ?').get(id);
    if (!d) throw noHay('ese dispositivo no existe');
    if (!d.anulado) throw mal('anula el dispositivo antes de borrarlo');
    this.db.prepare('DELETE FROM dispositivos WHERE id = ?').run(id);
  }
  // Empieza un mensaje del chat: las propuestas que lleguen con el token de propuesta van a este lote
  nuevoTurno(dispositivoId) {
    const turno = `chat:${dispositivoId}:${Date.now().toString(36)}`;
    this.db.prepare('UPDATE dispositivos SET turno = ? WHERE id = ?').run(turno, dispositivoId);
    return turno;
  }
  turno(dispositivo) {
    return this.db.prepare('SELECT turno FROM dispositivos WHERE id = ?').get(dispositivo.id)?.turno ?? this.nuevoTurno(dispositivo.id);
  }

  // ---------- carpetas de los proyectos en cada PC ----------
  carpetas(dispositivoId) {
    return this.db
      .prepare('SELECT c.proyecto_id, p.nombre AS proyecto, c.ruta FROM carpetas c JOIN proyectos p ON p.id = c.proyecto_id WHERE c.dispositivo_id = ? ORDER BY p.nombre')
      .all(dispositivoId);
  }
  ponerCarpeta(proyectoId, dispositivoId, ruta) {
    this.proyecto(proyectoId);
    const r = String(ruta ?? '').trim();
    if (!r) {
      this.db.prepare('DELETE FROM carpetas WHERE proyecto_id = ? AND dispositivo_id = ?').run(proyectoId, dispositivoId);
      return null;
    }
    this.db
      .prepare('INSERT INTO carpetas (proyecto_id, dispositivo_id, ruta) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET ruta = excluded.ruta')
      .run(proyectoId, dispositivoId, r);
    return r;
  }

  // ---------- contexto del agente del chat ----------
  contextoAgente(dispositivoId) {
    const d = hoy();
    return {
      fecha: d,
      dia: diaSemana(d),
      hora: localAhora().slice(11),
      reglas: this.reglas(),
      proyectos: this.proyectos({ cerrados: false }).map((p) => ({ nombre: p.nombre, alias: p.alias, estado: p.estado })),
      tipos: this.tipos().map((t) => ({ nombre: t.nombre, base: t.base, ejemplo: t.ejemplo, descripcion: t.descripcion })),
      carpetas: dispositivoId ? this.carpetas(dispositivoId).map((c) => ({ proyecto: c.proyecto, ruta: c.ruta })) : [],
      lienzos: this.lienzos ? this.lienzos.paraAgente() : [],
    };
  }
}
