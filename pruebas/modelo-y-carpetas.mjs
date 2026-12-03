// Fase 0 (ampliación): cambiar de modelo sin perder la conversación y leer carpetas de proyectos
// que están fuera de la carpeta de trabajo del proceso.
import { spawn } from 'node:child_process';
import os from 'node:os';

const carpetaProyecto = 'C:\\AreaDeTrabajo\\planner';
const args = [
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
  '--model', 'haiku', '--tools', 'Read,Glob,Grep', '--allowedTools', 'Read', 'Glob', 'Grep',
  '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
  '--add-dir', carpetaProyecto,
  '--system-prompt', `Eres el agente del organizador. Responde en castellano y corto.
Proyectos y sus carpetas: planner -> ${carpetaProyecto}. Puedes leer sus ficheros.`,
];
const hijo = spawn('claude', args, { cwd: os.tmpdir(), windowsHide: true });
hijo.stderr.on('data', (d) => process.stderr.write('[stderr] ' + d));

let resto = '';
let alTerminar = null;
let alControl = null;
let modeloVisto = null;
hijo.stdout.on('data', (d) => {
  resto += d;
  let i;
  while ((i = resto.indexOf('\n')) >= 0) {
    const linea = resto.slice(0, i).trim();
    resto = resto.slice(i + 1);
    if (!linea) continue;
    const ev = JSON.parse(linea);
    if (ev.type === 'system' && ev.subtype === 'init') modeloVisto = ev.model;
    if (ev.type === 'assistant') modeloVisto = ev.message.model ?? modeloVisto;
    if (ev.type === 'control_response' && alControl) { alControl(ev); alControl = null; }
    if (ev.type === 'result' && alTerminar) { alTerminar(ev); alTerminar = null; }
  }
});

const enviar = (texto) => new Promise((ok) => {
  const t = performance.now();
  alTerminar = (ev) => ok({ ms: Math.round(performance.now() - t), texto: ev.result, modelo: modeloVisto });
  hijo.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: texto } }) + '\n');
});
const control = (request) => new Promise((ok) => {
  alControl = ok;
  hijo.stdin.write(JSON.stringify({ type: 'control_request', request_id: 'r' + Date.now(), request }) + '\n');
});

let r = await enviar('Recuerda la palabra "naranja". Responde solo "ok".');
console.log(`[${r.modelo}] ${r.ms} ms: ${r.texto}`);

const c = await control({ subtype: 'set_model', model: 'sonnet' });
console.log('set_model:', JSON.stringify(c.response));

r = await enviar('¿Qué palabra te dije? Y dime en una frase qué hace el proyecto planner, leyendo su README_DEPLOY.md.');
console.log(`[${r.modelo}] ${r.ms} ms: ${r.texto.replace(/\n/g, ' ')}`);

hijo.stdin.end();
hijo.kill();
