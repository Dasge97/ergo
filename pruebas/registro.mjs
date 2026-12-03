// Fase 0: registra el MCP con `claude mcp add` desde un programa, lo usa desde una sesión normal
// de Claude y lo quita.
import { spawn } from 'node:child_process';
import { arrancarMcp, TOKEN } from './mcp-minimo.mjs';

const NOMBRE = 'organizador-prueba';
const apuntes = [];
const mcp = await arrancarMcp({ alApuntar: (a) => apuntes.push(a) });
const claude = (args) => new Promise((ok) => {
  const h = spawn('claude', args, { windowsHide: true });
  let stdout = '', stderr = '';
  h.stdout.on('data', (d) => (stdout += d));
  h.stderr.on('data', (d) => (stderr += d));
  h.on('close', (status) => ok({ status, stdout, stderr }));
});

try {
  let r = await claude(['mcp', 'add', '--transport', 'http', '-s', 'user', NOMBRE, 'http://127.0.0.1:4790/mcp',
    '-H', `Authorization: Bearer ${TOKEN}`]);
  console.log('mcp add:', r.status, (r.stdout + r.stderr).trim());

  r = await claude(['mcp', 'get', NOMBRE]);
  console.log('mcp get:', r.status, (r.stdout + r.stderr).trim());

  const t = performance.now();
  r = await claude(['-p', 'pidefacil: apunta la tarea "probar registro del MCP". Usa la herramienta del MCP organizador-prueba.',
    '--model', 'haiku', '--allowedTools', `mcp__${NOMBRE}__organizador_apuntar`, `mcp__${NOMBRE}__organizador_proyectos`]);
  console.log(`sesión normal (${Math.round(performance.now() - t)} ms):`, r.status, (r.stdout + r.stderr).trim());
  console.log('apuntes recibidos:', JSON.stringify(apuntes));
} finally {
  const r = await claude(['mcp', 'remove', '-s', 'user', NOMBRE]);
  console.log('mcp remove:', r.status, (r.stdout + r.stderr).trim());
  mcp.close();
}
