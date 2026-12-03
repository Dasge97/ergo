// Claude Code en este PC: encontrarlo, comprobar su sesión y registrar o quitar el MCP del organizador.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// En las pruebas se usa otro nombre para no pisar el registro de verdad
const NOMBRE_MCP = process.env.ORGANIZADOR_MCP || 'organizador';

// Dónde suele estar claude.exe. Si no, se busca en el PATH.
function rutaClaude() {
  const casa = os.homedir();
  const candidatos = [
    path.join(casa, '.local', 'bin', 'claude.exe'),
    path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'claude', 'claude.exe'),
    path.join(process.env.APPDATA ?? '', 'npm', 'claude.cmd'),
  ];
  for (const c of candidatos) if (c && fs.existsSync(c)) return c;
  for (const dir of String(process.env.PATH ?? '').split(path.delimiter)) {
    for (const nombre of ['claude.exe', 'claude.cmd']) {
      const c = path.join(dir, nombre);
      if (fs.existsSync(c)) return c;
    }
  }
  return null;
}

// Arranca claude. Los .cmd necesitan la consola de Windows.
function lanzar(args, opciones = {}) {
  const exe = rutaClaude();
  if (!exe) throw new Error('Claude Code no está instalado en este PC.');
  const cmd = exe.endsWith('.cmd');
  return spawn(exe, args, { windowsHide: true, shell: cmd, ...opciones });
}

// Ejecuta claude y espera a que termine. La entrada se cierra para que no espere nada.
function ejecutar(args, { entrada, tiempo = 60_000 } = {}) {
  return new Promise((ok) => {
    let h;
    try {
      h = lanzar(args, { stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (e) {
      return ok({ codigo: -1, salida: '', error: e.message });
    }
    let salida = '';
    let error = '';
    const reloj = setTimeout(() => h.kill(), tiempo);
    h.stdout.on('data', (d) => (salida += d));
    h.stderr.on('data', (d) => (error += d));
    h.on('error', (e) => (error += e.message));
    h.on('close', (codigo) => {
      clearTimeout(reloj);
      ok({ codigo, salida, error });
    });
    if (entrada) h.stdin.write(entrada);
    h.stdin.end();
  });
}

async function estado() {
  if (!rutaClaude()) {
    return { instalado: false, sesion: false, mensaje: 'Claude Code no está instalado. Instálalo y abre "claude" una vez para iniciar sesión.' };
  }
  const r = await ejecutar(['auth', 'status'], { tiempo: 20_000 });
  try {
    const j = JSON.parse(r.salida);
    if (j.loggedIn) return { instalado: true, sesion: true, mensaje: `Claude Code con sesión iniciada (${j.authMethod === 'claude.ai' ? 'suscripción de claude.ai' : j.authMethod}).` };
  } catch {
    /* salida no válida */
  }
  return { instalado: true, sesion: false, mensaje: 'Claude Code no tiene sesión. Abre una consola, escribe "claude" e inicia sesión.' };
}

// Lee la configuración de usuario de Claude Code para saber si el MCP está registrado con este token
function mcpRegistrado(servidor, token) {
  try {
    const conf = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8'));
    const m = conf.mcpServers?.[NOMBRE_MCP];
    return !!m && m.url === `${servidor}/mcp` && m.headers?.Authorization === `Bearer ${token}`;
  } catch {
    return false;
  }
}

async function registrarMcp(servidor, token) {
  if (mcpRegistrado(servidor, token)) return true;
  await ejecutar(['mcp', 'remove', '-s', 'user', NOMBRE_MCP], { tiempo: 30_000 });
  const r = await ejecutar(['mcp', 'add', '--transport', 'http', '-s', 'user', NOMBRE_MCP, `${servidor}/mcp`, '-H', `Authorization: Bearer ${token}`], { tiempo: 30_000 });
  if (r.codigo !== 0) throw new Error(`No se ha podido registrar el MCP en Claude Code: ${(r.error || r.salida).trim()}`);
  return mcpRegistrado(servidor, token);
}

async function quitarMcp() {
  await ejecutar(['mcp', 'remove', '-s', 'user', NOMBRE_MCP], { tiempo: 30_000 });
}

module.exports = { rutaClaude, lanzar, ejecutar, estado, registrarMcp, quitarMcp, mcpRegistrado };
