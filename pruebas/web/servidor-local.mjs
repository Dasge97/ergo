// Arranca el servidor con una base temporal y datos de ejemplo. Lo usan las pruebas de la web y las capturas.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SERVIDOR = path.resolve(AQUI, '../../app/server');
const WEB = path.resolve(AQUI, '../../app/web/dist');
export const USUARIO = 'ana';
export const CLAVE = 'clave-de-prueba-1234';

const dos = (n) => String(n).padStart(2, '0');
const dia = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};

export async function arrancar({ puerto = 4790 + Math.floor(Math.random() * 100), datos = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'organizador-web-'));
  const env = { ...process.env, ORGANIZADOR_DATOS: dir, ORGANIZADOR_WEB: WEB, PORT: String(puerto), HOST: '127.0.0.1' };
  spawnSync(process.execPath, ['cli.js', 'clave', USUARIO], { cwd: SERVIDOR, env, input: CLAVE });
  const proceso = spawn(process.execPath, ['index.js'], { cwd: SERVIDOR, env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => proceso.stdout.on('data', (d) => String(d).includes('escuchando') && ok()));
  const base = `http://127.0.0.1:${puerto}`;

  const r = await fetch(`${base}/api/entrar`, { method: 'POST', body: JSON.stringify({ usuario: USUARIO, clave: CLAVE }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const api = async (metodo, ruta, cuerpo, token) => {
    const h = token ? { authorization: `Bearer ${token}` } : { cookie, 'x-organizador': '1' };
    const x = await fetch(base + ruta, { method: metodo, headers: { 'content-type': 'application/json', ...h }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    return x.json();
  };
  const disp = (await api('POST', '/api/dispositivos', { nombre: 'PC de pruebas' })).dispositivo;

  if (datos) {
    await api('POST', '/api/proyectos', { nombre: 'pidefacil', alias: ['pf', 'pide facil'], color: 'c1' });
    await api('POST', '/api/proyectos', { nombre: 'organizador', alias: ['org'], color: 'c3' });
    await api('POST', '/api/proyectos', { nombre: 'casa', color: 'c6' });
    await api('POST', '/api/proyectos', { nombre: 'web antigua', color: 'c8', estado: 'parado' });
    const tareas = [
      ['Revisar pagos de noviembre', 'pidefacil', dia(0)],
      ['Llamar a Juan por el contrato', 'pidefacil', dia(2)],
      ['Enviar presupuesto a la gestoría', 'pidefacil', dia(-2)],
      ['Subir precios de la carta', 'pidefacil', null],
      ['Preparar el despliegue', 'organizador', dia(0)],
      ['Escribir el README', 'organizador', dia(5)],
      ['Pagar la luz', 'casa', dia(0)],
      ['Comprar bombillas', 'casa', null],
    ];
    for (const [texto, proyecto, fecha] of tareas) await api('POST', '/api/tareas', { texto, proyecto, fecha });
    const t = (await api('GET', '/api/tareas?proyecto=organizador')).tareas.find((x) => x.texto === 'Preparar el despliegue');
    await api('PATCH', `/api/elementos/${t.id}`, { estado: 'en_curso' });
    const h = (await api('GET', '/api/tareas?proyecto=casa')).tareas.find((x) => x.texto === 'Comprar bombillas');
    await api('PATCH', `/api/elementos/${h.id}`, { estado: 'hecha' });
    await api('POST', '/api/eventos', { titulo: 'Reunión con Marta', fecha: dia(0), hora: '10:00', hora_fin: '11:00', proyecto: 'pidefacil' });
    await api('POST', '/api/eventos', { titulo: 'Dentista', fecha: dia(0), hora: '17:30' });
    await api('POST', '/api/eventos', { titulo: 'Demo del organizador', fecha: dia(3), hora: '12:00', proyecto: 'organizador' });
    await api('POST', '/api/eventos', { titulo: 'Cumpleaños de Ana', fecha: dia(6) });
    await api('POST', '/api/notas', { texto: 'Modo oscuro automático según la hora del día.', proyecto: 'organizador', tipo: 'idea' });
    await api('POST', '/api/notas', { texto: 'La clave del wifi está debajo del router.', proyecto: 'casa' });
    await api('POST', '/api/notas', { texto: 'Ofrecer menú del día con reserva desde la app. Probar con dos restaurantes antes de abrirlo a todos.', proyecto: 'pidefacil', tipo: 'idea' });
    // apuntado por una sesión externa de Claude: sale en novedades
    await api('POST', '/mcp', {
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'organizador_apuntar', arguments: { apuntes: [{ tipo: 'tarea', texto: 'Revisar el error 500 del pago con tarjeta', proyecto: 'pf', fecha: dia(1) }] } },
    }, disp.token);
    // bandeja: uno ya clasificado y otro esperando
    const b = (await api('POST', '/api/bandeja', { texto: 'casa: cambiar el filtro de la caldera el sábado' }, disp.token)).apunte;
    await api('POST', `/api/bandeja/${b.id}/coger`, {}, disp.token);
    await api('POST', `/api/bandeja/${b.id}/clasificar`, { acciones: [{ accion: 'apuntar', datos: { tipo: 'tarea', texto: 'Cambiar el filtro de la caldera', proyecto: 'casa', fecha: dia(3) } }] }, disp.token);
    await api('POST', '/api/bandeja', { texto: 'mirar lo de las vacaciones' }, disp.token);

    // un lienzo con las tarjetas de tres proyectos y una caja suelta
    const lz = (await api('POST', '/api/lienzos', { nombre: 'Proyectos' })).lienzo;
    await api('POST', '/api/lienzos', { nombre: 'Mi carrera profesional' });
    const ps = (await api('GET', '/api/proyectos')).proyectos;
    const pid = (n) => ps.find((p) => p.nombre === n).id;
    const el = async (d) => (await api('POST', `/api/lienzos/${lz.id}/elementos`, d)).resultado;
    await el({ tipo: 'titulo', x: 0, y: -120, datos: { texto: 'Lo que tengo entre manos' } });
    const tp = await el({ tipo: 'conjunto', proyecto: pid('pidefacil'), x: 0, y: 0, w: 520, h: 470 });
    const tor = await el({ tipo: 'conjunto', proyecto: pid('organizador'), x: 620, y: 0, w: 480, h: 330 });
    await el({ tipo: 'conjunto', proyecto: pid('casa'), x: 620, y: 400, w: 480, h: 220 });
    const mk = await el({ tipo: 'conjunto', padre: tp.id, x: 20, y: 250, w: 380, h: 200, datos: { nombre: 'Marketing' } });
    await el({ tipo: 'lista', padre: mk.id, x: 16, y: 56, datos: { items: ['Carteles en los bares', 'Cupón de bienvenida', 'Vídeo corto'] } });
    await el({ tipo: 'texto', padre: tp.id, x: 20, y: 184, w: 300, datos: { texto: 'Menú del día con reserva' } });
    await el({ tipo: 'texto', padre: tor.id, x: 20, y: 184, w: 300, datos: { texto: 'Lienzos dentro de Ergo' } });
    const ideas = await el({ tipo: 'conjunto', x: 1200, y: 0, w: 360, h: 220, datos: { nombre: 'Ideas sueltas' } });
    await el({ tipo: 'texto', padre: ideas.id, x: 20, y: 60, w: 300, datos: { texto: 'Un curso corto de cocina' } });
    await api('POST', `/api/lienzos/${lz.id}/conexiones`, { desde: tor.id, hasta: tp.id, texto: 'comparten los pagos' });
    // una sesión de Claude de fuera añade algo: sale como novedad
    await api('POST', '/mcp', {
      jsonrpc: '2.0', id: 2, method: 'tools/call',
      params: { name: 'organizador_lienzo_anadir', arguments: { proyecto: 'organizador', elementos: [{ tipo: 'texto', texto: 'Probar el MCP de los lienzos' }] } },
    }, disp.token);
  }

  return {
    base, cookie, api, disp, dir,
    async parar() {
      const fin = new Promise((ok) => proceso.once('exit', ok));
      proceso.kill();
      await fin;
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

// node servidor-local.mjs: deja el servidor abierto para mirarlo en el navegador
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await arrancar({ puerto: Number(process.argv[2]) || 4790 });
  console.log(`Abierto en ${s.base} (usuario ${USUARIO}, contraseña ${CLAVE}). Token del PC de pruebas: ${s.disp.token}`);
}
