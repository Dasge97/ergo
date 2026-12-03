// Sesión de este PC: el dispositivo y sus dos tokens, cifrados con el almacén de Windows (DPAPI, safeStorage).
const { app, safeStorage, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SERVIDOR = (process.env.ORGANIZADOR_URL || 'https://organizador.code-hive.space').replace(/\/$/, '');
const PARTICION = 'persist:organizador';
const fichero = () => path.join(app.getPath('userData'), 'sesion.json');

let actual = null; // { id, nombre, token, token_propuesta }

function cargar() {
  try {
    const d = JSON.parse(fs.readFileSync(fichero(), 'utf8'));
    actual = {
      id: d.id,
      nombre: d.nombre,
      token: safeStorage.decryptString(Buffer.from(d.token, 'base64')),
      token_propuesta: safeStorage.decryptString(Buffer.from(d.token_propuesta, 'base64')),
    };
  } catch {
    actual = null;
  }
  return actual;
}

function guardar(d) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows no permite guardar la sesión cifrada en este PC.');
  fs.writeFileSync(fichero(), JSON.stringify({
    id: d.id,
    nombre: d.nombre,
    token: safeStorage.encryptString(d.token).toString('base64'),
    token_propuesta: safeStorage.encryptString(d.token_propuesta).toString('base64'),
  }));
  actual = d;
}

function borrar() {
  fs.rmSync(fichero(), { force: true });
  actual = null;
}

// Llamada a la API con el token directo de este PC
async function api(metodo, ruta, cuerpo) {
  if (!actual) throw new Error('Este PC no tiene sesión. Entra en la aplicación.');
  const r = await fetch(SERVIDOR + ruta, {
    method: metodo,
    headers: { authorization: `Bearer ${actual.token}`, 'content-type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(datos.error ?? `Error ${r.status} del servidor`);
    e.estado = r.status;
    throw e;
  }
  return datos;
}

// Comprueba que el token sigue valiendo (no se ha anulado desde otro sitio)
async function valida() {
  if (!actual) return false;
  try {
    await api('GET', '/api/sesion');
    return true;
  } catch (e) {
    return e.estado !== 401 ? true : false;
  }
}

// Crea el dispositivo con la sesión que el usuario acaba de abrir en la ventana
async function crearDispositivo() {
  const cookies = await session.fromPartition(PARTICION).cookies.get({ url: SERVIDOR });
  const cookie = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const r = await fetch(`${SERVIDOR}/api/dispositivos`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json', 'x-organizador': '1' },
    body: JSON.stringify({ nombre: os.hostname() }),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error ?? 'No se ha podido dar de alta este PC.');
  guardar(datos.dispositivo);
  return actual;
}

module.exports = { SERVIDOR, PARTICION, cargar, borrar, api, valida, crearDispositivo, actual: () => actual };
