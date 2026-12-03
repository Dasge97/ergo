// Órdenes de mantenimiento, para ejecutar dentro del contenedor.
//   node server/cli.js clave <usuario>   lee la contraseña de la entrada estándar y la guarda
//   node server/cli.js avisos            imprime en JSON los avisos al móvil que toca enviar
//   node server/cli.js enviado <clave>   marca un aviso como enviado
import fs from 'node:fs';
import path from 'node:path';
import { guardarClave } from './auth.js';

const DATOS = path.resolve(process.env.ORGANIZADOR_DATOS || './datos');
fs.mkdirSync(DATOS, { recursive: true });
const [orden, arg] = process.argv.slice(2);

async function modelo() {
  const { abrirBase } = await import('./db.js');
  const { Modelo } = await import('./modelo.js');
  return new Modelo(abrirBase(path.join(DATOS, 'organizador.db')));
}

if (orden === 'clave') {
  // sin marca BOM ni saltos de línea ni espacios en los extremos (algunas consolas los añaden)
  const clave = fs.readFileSync(0, 'utf8').replace(/^﻿/, '').trim();
  guardarClave(DATOS, arg, clave);
  console.log(`Usuario ${arg} guardado.`);
} else if (orden === 'avisos') {
  const { avisosPendientes } = await import('./avisos.js');
  process.stdout.write(JSON.stringify(avisosPendientes(await modelo())));
} else if (orden === 'enviado') {
  const { marcarEnviado } = await import('./avisos.js');
  marcarEnviado(await modelo(), arg);
} else {
  console.error('Uso: node server/cli.js clave <usuario> | avisos | enviado <clave>');
  process.exit(2);
}
