// Frases reales y lo que debe proponer el agente con cada una. Usa el Claude Code de este PC.
// node pruebas/agente/frases.mjs [modelo]   (escribe pruebas/agente/RESULTADOS.md)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { arrancar } from '../web/servidor-local.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const requerir = createRequire(path.resolve(AQUI, '../../escritorio/package.json'));
const claude = requerir('./src/claude.cjs');
const { promptDe } = requerir('./src/agente.cjs');
const modelo = process.argv[2] ?? 'haiku';

const dos = (n) => String(n).padStart(2, '0');
const fecha = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const proximo = (diaSemana) => {
  const d = new Date();
  do d.setDate(d.getDate() + 1);
  while (d.getDay() !== diaSemana);
  return fecha(d);
};
const manana = (() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return fecha(d);
})();

const apuntes = (ps) => ps.filter((p) => p.accion === 'apuntar').map((p) => p.datos);
const enLienzo = (ps) => ps.filter((p) => p.accion === 'lienzo').map((p) => p.datos);
const ver = (ls) => JSON.stringify(ls.map((d) => [d.herramienta, d.ruta, d.resumen]));
// Cada frase: qué escribe el usuario y una comprobación que devuelve null si está bien o el fallo
const FRASES = [
  ['pidefacil: revisar pagos, llamar a Juan el viernes', (ps) => {
    const a = apuntes(ps);
    if (a.length !== 2) return `esperaba 2 tareas, hay ${a.length}`;
    if (!a.every((x) => x.tipo === 'tarea' && x.proyecto === 'pidefacil')) return 'no son tareas de pidefacil';
    if (!a.some((x) => /juan/i.test(x.texto) && x.fecha === proximo(5))) return `la llamada no es el viernes ${proximo(5)}`;
    return null;
  }],
  ['reunión: jueves a las 10 con Marta', (ps) => {
    const a = apuntes(ps);
    return a.length === 1 && a[0].base === 'evento' && a[0].fecha === proximo(4) && a[0].hora === '10:00' ? null : `esperaba un evento el ${proximo(4)} a las 10:00: ${JSON.stringify(a)}`;
  }],
  ['idea: modo oscuro automático para el organizador', (ps) => {
    const a = apuntes(ps);
    return a.length === 1 && a[0].tipo === 'idea' && a[0].proyecto === 'organizador' ? null : `esperaba una idea en organizador: ${JSON.stringify(a)}`;
  }],
  ['idea: proyecto nuevo app de recetas', (ps) => {
    const nuevo = ps.some((p) => p.accion === 'crear_proyecto' || (p.accion === 'apuntar' && p.datos.base === 'proyecto'));
    return nuevo ? null : `esperaba un proyecto nuevo: ${JSON.stringify(ps.map((p) => [p.accion, p.datos]))}`;
  }],
  ['nota: la clave del wifi está debajo del router', (ps) => {
    const a = apuntes(ps);
    return a.length === 1 && a[0].tipo === 'nota' ? null : `esperaba una nota: ${JSON.stringify(a)}`;
  }],
  ['pf: subir precios mañana', (ps) => {
    const a = apuntes(ps);
    return a.length === 1 && a[0].proyecto === 'pidefacil' && a[0].fecha === manana ? null : `esperaba una tarea de pidefacil para ${manana}: ${JSON.stringify(a)}`;
  }],
  ['¿qué tengo esta semana?', (ps, r) => (ps.length ? 'una pregunta no debe proponer nada' : r.length < 20 ? 'respuesta demasiado corta' : null)],
  ['comprar: leche, huevos y pan', (ps) => {
    const tipo = ps.find((p) => p.accion === 'crear_tipo');
    if (!tipo) return `esperaba un tipo nuevo: ${JSON.stringify(ps.map((p) => [p.accion, p.datos]))}`;
    return apuntes(ps).length ? null : 'propone el tipo pero no los apuntes';
  }],
  ['casa: pagar la comunidad el día 5 y llamar al fontanero', (ps) => {
    const a = apuntes(ps);
    return a.length === 2 && a.every((x) => x.proyecto === 'casa') ? null : `esperaba 2 tareas de casa: ${JSON.stringify(a)}`;
  }],
  // lienzos: hay una caja «Marketing» en la tarjeta de pidefacil y otra en la de organizador
  ['pidefacil: en el lienzo, añade a Marketing un cupón 2x1 para estudiantes', (ps) => {
    const l = enLienzo(ps);
    return l.length === 1 && l[0].herramienta === 'anadir' && l[0].ruta === 'Proyectos › pidefacil › Marketing' ? null : `esperaba añadir en pidefacil › Marketing: ${ver(l)}`;
  }],
  ['pon en el lienzo de org que hay que probarlo en Windows 10', (ps) => {
    const l = enLienzo(ps);
    return l.length === 1 && l[0].proyecto === 'organizador' && l[0].ruta.startsWith('Proyectos › organizador') ? null : `esperaba añadir en la tarjeta de organizador: ${ver(l)}`;
  }],
  ['apunta en el lienzo Proyectos, en Ideas sueltas: hacer un podcast', (ps) => {
    const l = enLienzo(ps);
    return l.length === 1 && l[0].ruta === 'Proyectos › Ideas sueltas' && !l[0].proyecto ? null : `esperaba añadir en Ideas sueltas, fuera de los proyectos: ${ver(l)}`;
  }],
  ['en el lienzo, mete en Marketing: vídeo para TikTok', (ps, r) => {
    // hay dos «Marketing»: tiene que preguntar de qué proyecto
    const l = enLienzo(ps);
    return l.length ? `no debía proponer sin saber el proyecto: ${ver(l)}` : /pidefacil|organizador|qué proyecto|cuál/i.test(r) ? null : `esperaba que preguntara de qué proyecto: ${r.slice(0, 120)}`;
  }],
  ['pon la tarjeta de web antigua en el lienzo Mi carrera profesional', (ps) => {
    const l = enLienzo(ps);
    return l.length === 1 && l[0].herramienta === 'tarjeta' && l[0].ruta.startsWith('Mi carrera profesional') ? null : `esperaba la tarjeta de web antigua en Mi carrera profesional: ${ver(l)}`;
  }],
  ['marca como hecha la tarea de revisar pagos de noviembre', (ps) => {
    const c = ps.find((p) => p.accion === 'cambiar');
    return c && c.datos.cambios.estado === 'hecha' ? null : `esperaba un cambio a hecha: ${JSON.stringify(ps.map((p) => [p.accion, p.datos]))}`;
  }],
];

const s = await arrancar();
// segunda caja «Marketing», en la tarjeta de organizador, para ver que el agente no las confunde
{
  const lz = (await s.api('GET', '/api/lienzos')).lienzos.find((l) => l.nombre === 'Proyectos');
  const t = (await s.api('GET', '/api/lienzos/tarjetas')).tarjetas.find((x) => x.proyecto === 'organizador');
  await s.api('POST', `/api/lienzos/${lz.id}/elementos`, { tipo: 'conjunto', padre: t.id, datos: { nombre: 'Marketing' } });
}
const ctx = await s.api('GET', '/api/agente/contexto', undefined, s.disp.token);
const { texto } = promptDe(ctx);
const mcp = JSON.stringify({ mcpServers: { organizador: { type: 'http', url: `${s.base}/mcp`, headers: { Authorization: `Bearer ${s.disp.token_propuesta}` } } } });
const HERR = ['mcp__organizador'];
const p = claude.lanzar([
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', modelo,
  '--tools', 'Read,Glob,Grep', '--allowedTools', 'Read', 'Glob', 'Grep', ...HERR,
  '--strict-mcp-config', '--mcp-config', mcp, '--setting-sources', '', '--no-session-persistence', '--system-prompt', texto,
], { stdio: ['pipe', 'pipe', 'pipe'] });
let resto = '';
let alTerminar = null;
p.stdout.on('data', (d) => {
  resto += d;
  let i;
  while ((i = resto.indexOf('\n')) >= 0) {
    const l = resto.slice(0, i).trim();
    resto = resto.slice(i + 1);
    if (!l) continue;
    const ev = JSON.parse(l);
    if (ev.type === 'result' && alTerminar) alTerminar(ev);
  }
});

const filas = [];
let bien = 0;
for (const [frase, comprobar] of FRASES) {
  const { turno } = await s.api('POST', '/api/chat/turno', {}, s.disp.token);
  const t0 = Date.now();
  const ev = await new Promise((ok) => {
    alTerminar = ok;
    p.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: frase } }) + '\n');
  });
  const ms = Date.now() - t0;
  const ps = (await s.api('GET', `/api/propuestas?lote=${encodeURIComponent(turno)}`)).propuestas;
  const fallo = comprobar(ps, ev.result ?? '');
  if (!fallo) bien++;
  // las propuestas se descartan para que la siguiente frase empiece limpia
  for (const x of ps) await s.api('POST', `/api/propuestas/${x.id}/descartar`, {});
  const resumen = ps.map((x) => (x.accion === 'lienzo' ? `lienzo: ${x.datos.resumen} (en ${x.datos.ruta})` : x.accion === 'apuntar' ? `${x.datos.tipo}: ${x.datos.texto}${x.datos.proyecto ? ` (${x.datos.proyecto})` : ''}${x.datos.fecha ? ` ${x.datos.fecha}` : ''}${x.datos.hora ? ` ${x.datos.hora}` : ''}` : `${x.accion}: ${x.datos.nombre ?? x.datos.antes ?? ''}`)).join('<br>') || '—';
  filas.push(`| ${frase} | ${resumen} | ${(ev.result ?? '').replace(/\n+/g, ' ').replace(/\|/g, '/').slice(0, 160)} | ${(ms / 1000).toFixed(1)} s | ${fallo ? `✗ ${fallo.replace(/\|/g, '/')}` : '✓'} |`);
  console.log(`${fallo ? '✗' : '✓'} ${frase} (${ms} ms)${fallo ? ` → ${fallo}` : ''}`);
}
p.stdin.end();
p.kill();
await s.parar();

const informe = `# Frases de prueba del agente

Modelo: ${modelo}. Fecha: ${fecha(new Date())}. Resultado: ${bien} de ${FRASES.length} bien.
Cada frase va en la misma conversación, como en el chat. Las propuestas se descartan después de comprobarlas.

| Frase | Propuestas | Respuesta del agente | Tiempo | Resultado |
|---|---|---|---|---|
${filas.join('\n')}
`;
fs.writeFileSync(path.join(AQUI, `RESULTADOS-${modelo}.md`), informe);
console.log(`\n${bien} de ${FRASES.length} bien. Informe en pruebas/agente/RESULTADOS-${modelo}.md`);
