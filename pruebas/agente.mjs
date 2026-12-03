// Fase 0: arranca `claude` una vez con stream-json, le manda varios mensajes y mide tiempos.
// Uso: node agente.mjs [modelo]
import { spawn } from 'node:child_process';
import { arrancarMcp, TOKEN } from './mcp-minimo.mjs';

const modelo = process.argv[2] ?? 'haiku';
const apuntes = [];
const mcp = await arrancarMcp({ alApuntar: (a) => apuntes.push(a) });

const configMcp = JSON.stringify({
  mcpServers: {
    organizador: { type: 'http', url: 'http://127.0.0.1:4790/mcp', headers: { Authorization: `Bearer ${TOKEN}` } },
  },
});

const reglas = `Eres el agente del organizador, una aplicación personal de tareas, notas y calendario.
Hoy es miércoles 2 de diciembre de 2026. Responde en castellano y muy corto.
Cuando el usuario quiera apuntar algo, llama a organizador_apuntar una vez por cada apunte.
${process.env.PROYECTOS_EN_REGLAS ? 'Proyectos (nombre y alias): pidefacil (pf, pide facil), organizador (org). No hace falta consultarlos. Si llamas a varias herramientas, hazlo en paralelo en una sola respuesta.' : 'Consulta organizador_proyectos para saber a qué proyecto va.'} Si no sabes el proyecto, pregunta.`;

const args = [
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
  '--include-partial-messages',
  '--model', modelo,
  '--tools', process.env.HERRAMIENTAS ?? '',
  '--strict-mcp-config', '--mcp-config', configMcp,
  '--allowedTools', 'mcp__organizador__organizador_proyectos', 'mcp__organizador__organizador_apuntar',
  '--setting-sources', '',
  '--system-prompt', reglas,
  '--no-session-persistence',
];

const t0 = performance.now();
const hijo = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
hijo.stderr.on('data', (d) => process.stderr.write('[stderr] ' + d));

let resto = '';
let esperando = null;
let herramientasVistas = null;
hijo.stdout.on('data', (d) => {
  resto += d;
  let i;
  while ((i = resto.indexOf('\n')) >= 0) {
    const linea = resto.slice(0, i).trim();
    resto = resto.slice(i + 1);
    if (!linea) continue;
    let ev;
    try { ev = JSON.parse(linea); } catch { console.log('[no json]', linea); continue; }
    if (ev.type === 'system' && ev.subtype === 'init') {
      herramientasVistas = ev.tools;
      console.log(`init a los ${ms(t0)} ms. Herramientas: ${ev.tools.join(', ')}. Modelo: ${ev.model}`);
    }
    if (!esperando) continue;
    if (ev.type === 'stream_event' && ev.event?.type === 'content_block_delta' && esperando.primero == null) {
      esperando.primero = performance.now();
    }
    if (ev.type === 'assistant') {
      for (const b of ev.message.content) {
        if (b.type === 'tool_use') esperando.herramientas.push(b.name.replace('mcp__organizador__', ''));
      }
    }
    if (ev.type === 'result') {
      esperando.fin(ev);
    }
  }
});

function ms(desde) { return Math.round(performance.now() - desde); }

function enviar(texto) {
  return new Promise((ok) => {
    const inicio = performance.now();
    esperando = {
      primero: null, herramientas: [],
      fin: (ev) => {
        const r = {
          texto,
          primerTrozo: esperando.primero ? Math.round(esperando.primero - inicio) : null,
          total: ms(inicio),
          herramientas: esperando.herramientas,
          respuesta: ev.result,
          coste: ev.total_cost_usd,
        };
        esperando = null;
        ok(r);
      },
    };
    hijo.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: texto } }) + '\n');
  });
}

const mensajes = [
  'Recuerda este número: 4721. Responde solo "ok".',
  '¿Qué número te dije antes?',
  'pidefacil: revisar pagos, llamar a Juan el viernes',
  'Lista los ficheros de la carpeta actual.',
  'idea: un modo oscuro para el organizador',
];

const resultados = [];
for (const m of mensajes) {
  const r = await enviar(m);
  resultados.push(r);
  console.log(`\n> ${m}\n  primer trozo ${r.primerTrozo} ms, total ${r.total} ms, herramientas [${r.herramientas.join(', ')}]\n  ${String(r.respuesta).replace(/\n/g, ' ')}`);
}

console.log('\nApuntes recibidos por el MCP:');
for (const a of apuntes) console.log('  ', JSON.stringify(a));
console.log(`\nResumen ${modelo}: ` + resultados.map((r) => r.total).join(' / ') + ' ms');

hijo.stdin.end();
hijo.kill();
mcp.close();
