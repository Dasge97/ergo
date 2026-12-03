// Clasifica lo que entra en la bandeja (Mayús + F2). Corre solo, sin que nadie lo mire:
// haiku, sin herramientas y sin MCP. El resultado son propuestas que esperan en la pantalla Hoy.
const claude = require('./claude.cjs');
const sesion = require('./sesion.cjs');
const { promptDe } = require('./agente.cjs');

const ESQUEMA = JSON.stringify({
  type: 'object',
  properties: {
    acciones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tipo: { type: 'string', description: 'Uno de los tipos de apunte' },
          texto: { type: 'string' },
          proyecto: { type: 'string', description: 'Nombre exacto de un proyecto de la lista, o vacío' },
          fecha: { type: 'string', description: 'YYYY-MM-DD o vacío' },
          hora: { type: 'string', description: 'HH:MM o vacío' },
        },
        required: ['tipo', 'texto'],
      },
    },
    respuesta: { type: 'string', description: 'Una frase para el usuario si hay algo que aclarar. Vacío si no' },
  },
  required: ['acciones', 'respuesta'],
});

const INSTRUCCIONES = `

## Tu tarea ahora
No hay conversación: clasifica el texto que te da el usuario en apuntes, según las reglas y los tipos de arriba.
- Devuelve los apuntes en "acciones". No llames a ninguna herramienta.
- Si una tarea no tiene un proyecto claro de la lista, déjala sin proyecto y dilo en "respuesta".
- Si el texto pide un proyecto nuevo ("proyecto nuevo X"), usa el tipo proyecto con el nombre como texto.
- Si es una pregunta, no devuelvas acciones y en "respuesta" pide que la haga en el chat.
- Deja vacíos los campos que no sepas. No inventes fechas.`;

let trabajando = false;

async function clasificarUno(b, ctx) {
  const { texto } = promptDe(ctx);
  const r = await claude.ejecutar(
    ['-p', '--model', 'haiku', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
      '--output-format', 'json', '--json-schema', ESQUEMA, '--system-prompt', texto + INSTRUCCIONES],
    { entrada: b.texto, tiempo: 120_000 },
  );
  const j = JSON.parse(r.salida);
  if (j.is_error || !j.structured_output) throw new Error(j.result || 'sin respuesta');
  const limpio = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
  const acciones = (j.structured_output.acciones ?? []).map((a) => ({
    accion: 'apuntar',
    datos: { tipo: a.tipo, texto: a.texto, proyecto: limpio(a.proyecto), fecha: limpio(a.fecha), hora: limpio(a.hora) },
  }));
  return { acciones, respuesta: j.structured_output.respuesta ?? '' };
}

// Revisa la bandeja y clasifica lo nuevo. Cada apunte lo coge un solo PC.
async function revisar() {
  if (trabajando || !sesion.actual()) return;
  trabajando = true;
  try {
    const { bandeja } = await sesion.api('GET', '/api/bandeja');
    const limite = Date.now() - 10 * 60_000;
    const nuevos = bandeja.filter((b) => b.estado === 'nueva' || (b.estado === 'cogida' && new Date(b.cogida_en).getTime() < limite));
    if (!nuevos.length) return;
    const ctx = await sesion.api('GET', '/api/agente/contexto');
    for (const b of nuevos) {
      const { cogida } = await sesion.api('POST', `/api/bandeja/${b.id}/coger`);
      if (!cogida) continue;
      try {
        const resultado = await clasificarUno(b, ctx);
        await sesion.api('POST', `/api/bandeja/${b.id}/clasificar`, resultado);
      } catch (e) {
        console.error('No se ha podido clasificar', b.id, e.message);
        await sesion.api('POST', `/api/bandeja/${b.id}/soltar`).catch(() => {});
      }
    }
  } catch (e) {
    console.error('Bandeja:', e.message);
  } finally {
    trabajando = false;
  }
}

module.exports = { revisar };
