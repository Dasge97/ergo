// Agente del chat: un proceso de Claude Code abierto con entrada y salida stream-json.
// - Herramientas: las del MCP (con el token de propuesta: nada se guarda sin confirmar) y las de lectura.
// - Las reglas, la fecha, los proyectos, los tipos y las carpetas van en el system prompt.
//   Si cambian, el proceso se reinicia antes del siguiente mensaje.
// - Se reinicia tras 30 minutos sin uso o tras 40 mensajes. Los datos están en el servidor, no se pierde nada.
const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');
const claude = require('./claude.cjs');
const sesion = require('./sesion.cjs');

const INACTIVIDAD = 30 * 60_000;
const MAX_TURNOS = 40;
const TIEMPO_MENSAJE = 4 * 60_000;
// archivos adjuntos al chat: se guardan en la carpeta del agente y el agente los lee con Read (fotos, PDF, texto)
const ADJUNTOS = { max: 8, tamano: 30 * 1024 * 1024 };
// todas las herramientas del MCP organizador (con el token de propuesta, nada se guarda sin confirmar)
const HERRAMIENTAS_MCP = ['mcp__organizador'];

// Construye el system prompt a partir del contexto del servidor
function promptDe(ctx) {
  const lineas = [ctx.reglas, '', '## Hoy', `Hoy es ${ctx.dia} ${ctx.fecha}. Zona horaria Europe/Madrid.`, '', '## Proyectos (nombre y alias)'];
  if (ctx.proyectos.length) {
    for (const p of ctx.proyectos) lineas.push(`- ${p.nombre}${p.alias.length ? ` (alias: ${p.alias.join(', ')})` : ''}${p.estado === 'parado' ? ' · parado' : ''}`);
    lineas.push('La lista está aquí: no hace falta llamar a organizador_proyectos.');
  } else lineas.push('Todavía no hay proyectos.');
  lineas.push('', '## Tipos de apunte');
  for (const t of ctx.tipos) lineas.push(`- ${t.nombre} (${t.base}): ${t.descripcion}${t.ejemplo ? ` Ejemplo: "${t.ejemplo}".` : ''}`);
  if (ctx.lienzos?.length) {
    lineas.push('', '## Lienzos y tarjetas de proyecto', 'Para lo de un proyecto usa siempre el campo "proyecto": Ergo sabe en qué lienzo está su tarjeta.');
    for (const l of ctx.lienzos) lineas.push(`- «${l.nombre}»: ${l.proyectos.length ? `tarjetas de ${l.proyectos.join(', ')}` : 'sin tarjetas de proyecto'}`);
  }
  const carpetas = ctx.carpetas.filter((c) => fs.existsSync(c.ruta));
  if (carpetas.length) {
    lineas.push('', '## Carpetas de los proyectos en este PC', 'Puedes leerlas con Read, Glob y Grep para responder sobre los proyectos.');
    for (const c of carpetas) lineas.push(`- ${c.proyecto}: ${c.ruta}`);
  }
  return { texto: lineas.join('\n'), carpetas: carpetas.map((c) => c.ruta) };
}
const huella = (ctx) => crypto.createHash('sha1').update(JSON.stringify({ ...ctx, hora: undefined })).digest('hex');

class Agente extends EventEmitter {
  constructor() {
    super();
    this.proceso = null;
    this.modelo = 'haiku';
    this.ocupado = false;
    this.mensajes = [];
    this.turnos = 0;
    this.huella = null;
    this.reloj = null;
    this.espera = null;
  }

  emitir(ev) {
    this.emit('evento', ev);
  }
  estadoActual() {
    this.emitir({ t: 'estado', ocupado: this.ocupado, modelo: this.modelo, arrancado: !!this.proceso });
  }

  async contexto() {
    return sesion.api('GET', '/api/agente/contexto');
  }

  // Arranca el proceso si no está. Devuelve cuando está listo para recibir mensajes.
  async arrancar(ctx) {
    if (this.proceso) return;
    ctx ??= await this.contexto();
    const s = sesion.actual();
    const { texto, carpetas } = promptDe(ctx);
    const dir = path.join(app.getPath('userData'), 'agente');
    fs.mkdirSync(dir, { recursive: true });
    const mcp = JSON.stringify({
      mcpServers: { organizador: { type: 'http', url: `${sesion.SERVIDOR}/mcp`, headers: { Authorization: `Bearer ${s.token_propuesta}` } } },
    });
    const args = [
      '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--model', this.modelo,
      '--tools', 'Read,Glob,Grep',
      '--allowedTools', 'Read', 'Glob', 'Grep', ...HERRAMIENTAS_MCP,
      '--strict-mcp-config', '--mcp-config', mcp,
      '--setting-sources', '',
      '--no-session-persistence',
      '--system-prompt', texto,
      ...carpetas.flatMap((c) => ['--add-dir', c]),
    ];
    const p = claude.lanzar(args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proceso = p;
    this.huella = huella(ctx);
    this.turnos = 0;
    let resto = '';
    let error = '';
    p.stdout.on('data', (d) => {
      resto += d;
      let i;
      while ((i = resto.indexOf('\n')) >= 0) {
        const linea = resto.slice(0, i).trim();
        resto = resto.slice(i + 1);
        if (linea) this.linea(linea);
      }
    });
    p.stderr.on('data', (d) => (error = (error + d).slice(-2000)));
    p.on('error', (e) => (error += e.message));
    p.on('close', (codigo) => {
      if (this.proceso !== p) return;
      this.proceso = null;
      if (this.ocupado) {
        this.terminarMensaje();
        this.emitir({ t: 'error', mensaje: `El agente se ha cerrado (${codigo}). ${error.trim().split('\n').pop() ?? ''} Vuelve a enviar el mensaje.` });
      }
      this.estadoActual();
    });
    this.estadoActual();
  }

  parar() {
    const p = this.proceso;
    this.proceso = null;
    if (p) {
      p.stdin.end();
      p.kill();
    }
    clearTimeout(this.reloj);
  }

  // Interpreta una línea de stream-json
  linea(linea) {
    let ev;
    try {
      ev = JSON.parse(linea);
    } catch {
      return;
    }
    if (!this.espera) return;
    if (ev.type === 'stream_event' && ev.event?.type === 'content_block_delta' && ev.event.delta?.type === 'text_delta') {
      this.espera.texto += ev.event.delta.text;
      this.emitir({ t: 'texto', delta: ev.event.delta.text });
    } else if (ev.type === 'stream_event' && ev.event?.type === 'content_block_start' && ev.event.content_block?.type === 'tool_use') {
      this.espera.texto = '';
      this.emitir({ t: 'herramienta', nombre: ev.event.content_block.name.replace('mcp__organizador__', '') });
    } else if (ev.type === 'result') {
      const e = this.espera;
      this.terminarMensaje();
      if (ev.is_error) {
        this.emitir({ t: 'error', mensaje: `El agente no ha podido responder: ${ev.result || ev.subtype}` });
        return;
      }
      const texto = (ev.result || e.texto || '').trim();
      this.mensajes.push({ de: 'agente', texto, turno: e.turno });
      this.emitir({ t: 'fin', texto, turno: e.turno, ms: Date.now() - e.inicio });
    }
  }

  terminarMensaje() {
    clearTimeout(this.espera?.tiempo);
    this.espera = null;
    this.ocupado = false;
    this.estadoActual();
    // reinicio tras un rato sin uso
    clearTimeout(this.reloj);
    this.reloj = setTimeout(() => {
      if (this.ocupado) return;
      this.parar();
      this.limpiar('Conversación nueva tras un rato sin usar el chat.');
    }, INACTIVIDAD);
  }

  limpiar(motivo) {
    this.mensajes = [];
    this.modelo = 'haiku';
    this.emitir({ t: 'reinicio', motivo });
    this.estadoActual();
  }

  // Guarda los adjuntos de un mensaje en la carpeta del agente. Devuelve [{ nombre, ruta }].
  guardarAdjuntos(adjuntos) {
    const lista = Array.isArray(adjuntos) ? adjuntos : [];
    if (!lista.length) return [];
    if (lista.length > ADJUNTOS.max) throw new Error(`Como mucho ${ADJUNTOS.max} archivos por mensaje.`);
    const base = path.join(app.getPath('userData'), 'agente', 'adjuntos');
    // los de hace más de un día se borran
    try {
      for (const d of fs.readdirSync(base)) {
        const r = path.join(base, d);
        if (Date.now() - fs.statSync(r).mtimeMs > 86_400_000) fs.rmSync(r, { recursive: true, force: true });
      }
    } catch {
      /* aún no hay carpeta */
    }
    const dir = path.join(base, `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`);
    fs.mkdirSync(dir, { recursive: true });
    const usados = new Set();
    return lista.map((a) => {
      const datos = Buffer.from(a?.datos ?? []);
      if (datos.length > ADJUNTOS.tamano) throw new Error(`«${a.nombre}» pasa de 30 MB.`);
      let nombre = path.basename(String(a?.nombre || 'archivo')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 120) || 'archivo';
      while (usados.has(nombre.toLowerCase())) nombre = `_${nombre}`;
      usados.add(nombre.toLowerCase());
      const ruta = path.join(dir, nombre);
      fs.writeFileSync(ruta, datos);
      return { nombre, ruta };
    });
  }

  async enviar(texto, adjuntos) {
    texto = String(texto ?? '').trim();
    if (!texto && !(Array.isArray(adjuntos) && adjuntos.length)) return;
    if (this.ocupado) throw new Error('El agente todavía está respondiendo al mensaje anterior.');
    this.ocupado = true;
    this.estadoActual();
    try {
      const archivos = this.guardarAdjuntos(adjuntos);
      if (!texto) texto = archivos.length === 1 ? 'Mira el archivo adjunto.' : 'Mira los archivos adjuntos.';
      const ctx = await this.contexto();
      if (this.proceso && (huella(ctx) !== this.huella || this.turnos >= MAX_TURNOS)) {
        const motivo = this.turnos >= MAX_TURNOS ? 'La conversación era muy larga: empieza una nueva.' : 'Han cambiado los proyectos, los tipos o las reglas: conversación nueva con los datos al día.';
        this.parar();
        this.mensajes = [];
        this.emitir({ t: 'reinicio', motivo });
        this.modelo = 'haiku';
      }
      await this.arrancar(ctx);
      const { turno } = await sesion.api('POST', '/api/chat/turno');
      this.turnos++;
      const nombres = archivos.map((a) => a.nombre);
      this.mensajes.push({ de: 'yo', texto, adjuntos: nombres });
      this.emitir({ t: 'usuario', texto, adjuntos: nombres });
      this.espera = {
        turno, texto: '', inicio: Date.now(),
        tiempo: setTimeout(() => {
          this.parar();
          this.terminarMensaje();
          this.emitir({ t: 'error', mensaje: 'El agente ha tardado demasiado. Vuelve a enviar el mensaje.' });
        }, TIEMPO_MENSAJE),
      };
      const contenido = archivos.length
        ? `${texto}\n\nArchivos adjuntos (léelos con Read antes de responder; los PDF largos, por páginas):\n${archivos.map((a) => `- ${a.nombre}: ${a.ruta}`).join('\n')}`
        : texto;
      this.proceso.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: contenido } }) + '\n');
    } catch (e) {
      this.terminarMensaje();
      this.emitir({ t: 'error', mensaje: e.message });
    }
  }

  async cambiarModelo(modelo) {
    if (!['haiku', 'sonnet', 'opus'].includes(modelo)) return;
    this.modelo = modelo;
    if (this.proceso) {
      this.proceso.stdin.write(JSON.stringify({ type: 'control_request', request_id: `m${Date.now()}`, request: { subtype: 'set_model', model: modelo } }) + '\n');
    }
    this.estadoActual();
  }

  nueva() {
    this.parar();
    this.ocupado = false;
    this.espera = null;
    this.limpiar('nueva');
    // se deja arrancado para que el siguiente mensaje no espere
    this.arrancar().catch(() => {});
  }

  historial() {
    return { mensajes: this.mensajes, modelo: this.modelo, ocupado: this.ocupado };
  }
}

module.exports = { Agente, promptDe };
