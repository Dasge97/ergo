// Aplicación de escritorio de Ergo.
// - La ventana carga la web del servidor. La web habla con este proceso por el preload.
// - Icono junto al reloj, arranque con Windows, una sola copia abierta.
// - Mayús + F2: caja pequeña que guarda en la bandeja al instante.
// - Al iniciar sesión: alta del PC, MCP registrado en Claude Code y agente del chat arrancado.
const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, dialog, shell, nativeImage, session, Notification } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const sesion = require('./sesion.cjs');
const claude = require('./claude.cjs');
const { Agente } = require('./agente.cjs');
const clasificador = require('./clasificador.cjs');

const ATAJO = 'Shift+F2';
const ORIGEN = new URL(sesion.SERVIDOR).origin;
const ICONO = path.join(__dirname, 'icono.ico');

// Carpeta de datos: la de siempre («Organizador», el nombre anterior), así no se pierde la sesión.
// En las pruebas, otra carpeta.
app.setPath('userData', process.env.ORGANIZADOR_DATOS_APP || path.join(app.getPath('appData'), 'Organizador'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
app.setAppUserModelId('space.code-hive.organizador');

let ventana = null;
let rapida = null;
let bandeja = null;
let saliendo = false;
const agente = new Agente();
let estadoClaude = { instalado: false, sesion: false, mensaje: 'Comprobando Claude Code…' };
let mcpOk = false;

// ---------- ventana principal ----------
function crearVentana(mostrar) {
  ventana = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 760,
    minHeight: 520,
    show: false,
    title: 'Ergo',
    icon: ICONO,
    autoHideMenuBar: true,
    backgroundColor: '#e8eef4',
    // barra de título propia (la dibuja la web) con los botones nativos de Windows
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#e8eef4', symbolColor: '#1b1b1b', height: 36 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      partition: sesion.PARTICION,
      contextIsolation: true,
      sandbox: true,
      additionalArguments: [`--organizador-origen=${ORIGEN}`],
    },
  });
  ventana.loadURL(`${sesion.SERVIDOR}/hoy`);
  // con la ventana a la vista: primero la pantalla de carga, y la ventana cuando la web avisa de que está pintada
  // (o, si no avisa, poco después de cargar; como mucho 15 segundos)
  if (mostrar) {
    esperandoLista = true;
    crearCarga();
    setTimeout(enseñarPrincipal, 15_000);
    ventana.webContents.once('did-finish-load', () => setTimeout(enseñarPrincipal, 4_000));
  }
  // cerrar la ventana la esconde: la aplicación sigue junto al reloj
  ventana.on('close', (e) => {
    if (!saliendo) {
      e.preventDefault();
      ventana.hide();
    }
  });
  // con una versión nueva ya descargada, esconder la ventana la instala. Solo cuenta lo que hace el usuario:
  // al arrancar, la ventana tampoco se ve durante un momento y no por eso está escondida.
  ventana.on('hide', () => ((escondidaPorUsuario = true), instalarSiEscondida()));
  ventana.on('minimize', () => ((escondidaPorUsuario = true), instalarSiEscondida()));
  ventana.on('show', () => (escondidaPorUsuario = false));
  ventana.on('restore', () => (escondidaPorUsuario = false));
  // los enlaces de fuera se abren en el navegador
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  ventana.webContents.on('will-navigate', (e, url) => {
    if (new URL(url).origin !== ORIGEN) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });
  // sin conexión: página de aviso con botón de reintentar
  ventana.webContents.on('did-fail-load', (_e, codigo, _desc, url, principal) => {
    if (!principal || codigo === -3) return;
    ventana.loadFile(path.join(__dirname, 'sin-conexion.html'), { query: { url } });
  });
}
// ---------- pantalla de carga ----------
let carga = null;
let esperandoLista = false;
function crearCarga() {
  carga = new BrowserWindow({
    width: 320, height: 220, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    show: false, center: true, skipTaskbar: true, alwaysOnTop: true, backgroundColor: '#fbfbfc', icon: ICONO, title: 'Ergo',
    webPreferences: { sandbox: true, contextIsolation: true },
  });
  carga.loadFile(path.join(__dirname, 'carga.html'));
  carga.once('ready-to-show', () => carga?.show());
  carga.on('closed', () => (carga = null));
}
function enseñarPrincipal() {
  if (!esperandoLista) return;
  esperandoLista = false;
  if (ventana && !ventana.isDestroyed()) {
    ventana.show();
    ventana.focus();
  }
  if (carga && !carga.isDestroyed()) carga.destroy();
}
manejar('ventana-lista', () => enseñarPrincipal());

function mostrarVentana() {
  if (esperandoLista) return enseñarPrincipal();
  if (!ventana) crearVentana(true);
  if (ventana.isMinimized()) ventana.restore();
  ventana.show();
  ventana.focus();
}

// ---------- Mayús + F2 ----------
function crearRapida() {
  rapida = new BrowserWindow({
    width: 560,
    height: 132,
    show: false,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    transparent: true,
    icon: ICONO,
    webPreferences: { preload: path.join(__dirname, 'rapido-preload.cjs'), contextIsolation: true, sandbox: true },
  });
  rapida.loadFile(path.join(__dirname, 'rapido.html'));
  rapida.on('blur', () => rapida.hide());
}
function abrirRapida() {
  if (!rapida) crearRapida();
  rapida.center();
  rapida.show();
  rapida.focus();
  rapida.webContents.send('rapido-abrir', { conSesion: !!sesion.actual() });
}
ipcMain.handle('rapido-guardar', async (_e, texto) => {
  const t = String(texto ?? '').trim();
  if (!t) return { ok: false, error: 'Escribe algo antes de guardar.' };
  try {
    await sesion.api('POST', '/api/bandeja', { texto: t });
    setTimeout(() => clasificador.revisar(), 300);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});
ipcMain.on('rapido-cerrar', () => rapida?.hide());

// ---------- icono junto al reloj ----------
function crearBandeja() {
  bandeja = new Tray(nativeImage.createFromPath(ICONO).resize({ width: 16, height: 16 }));
  bandeja.setToolTip('Ergo');
  bandeja.on('click', mostrarVentana);
  pintarMenu();
}
function pintarMenu() {
  const inicio = app.getLoginItemSettings().openAtLogin;
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Ergo', click: mostrarVentana },
    { label: 'Apuntar rápido', accelerator: ATAJO, click: abrirRapida },
    { type: 'separator' },
    { label: 'Iniciar con Windows', type: 'checkbox', checked: inicio, click: (i) => (ponerInicio(i.checked), pintarMenu()) },
    { label: 'Buscar actualizaciones', click: () => buscarActualizaciones(true) },
    { type: 'separator' },
    { label: 'Salir', click: () => ((saliendo = true), app.quit()) },
  ]));
}
function ponerInicio(si) {
  // ni en desarrollo ni en las pruebas (que usan otra carpeta de datos)
  if (!app.isPackaged || process.env.ORGANIZADOR_DATOS_APP) return;
  app.setLoginItemSettings({ openAtLogin: si, args: ['--oculto'] });
}

// ---------- sesión del PC ----------
// La web avisa al cargar con sesión iniciada. Si este PC no tiene token (o se anuló), se da de alta.
async function prepararSesion() {
  if (!sesion.cargar() || !(await sesion.valida())) {
    sesion.borrar();
    await sesion.crearDispositivo();
  }
  estadoClaude = await claude.estado();
  mcpOk = false;
  if (estadoClaude.instalado) {
    try {
      mcpOk = await claude.registrarMcp(sesion.SERVIDOR, sesion.actual().token);
    } catch (e) {
      console.error(e.message);
    }
  }
  if (estadoClaude.sesion) agente.arrancar().catch((e) => console.error('Agente:', e.message));
  clasificador.revisar();
  return estadoPublico();
}
function estadoPublico() {
  const s = sesion.actual();
  return { version: app.getVersion(), dispositivo: s ? { id: s.id, nombre: s.nombre } : null, claude: estadoClaude, mcp: mcpOk };
}

// Solo la web del servidor puede usar estas funciones
const deConfianza = (e) => {
  try {
    return new URL(e.senderFrame.url).origin === ORIGEN;
  } catch {
    return false;
  }
};
function manejar(canal, fn) {
  ipcMain.handle(canal, (e, ...args) => {
    if (!deConfianza(e)) throw new Error('origen no permitido');
    return fn(...args);
  });
}

let preparando = null;
manejar('sesion-iniciada', () => (preparando ??= prepararSesion().finally(() => (preparando = null))));
manejar('estado', async () => {
  if (preparando) await preparando;
  return estadoPublico();
});
manejar('cerrar-sesion', async () => {
  agente.parar();
  if (sesion.actual()) await sesion.api('POST', '/api/dispositivos/yo/anular').catch(() => {});
  await claude.quitarMcp();
  sesion.borrar();
  mcpOk = false;
  await session.fromPartition(sesion.PARTICION).clearStorageData({ storages: ['cookies'] });
});
manejar('colores', ({ fondo, texto }) => {
  if (/^#[0-9a-f]{6}$/i.test(fondo) && /^#[0-9a-f]{6}$/i.test(texto)) ventana?.setTitleBarOverlay({ color: fondo, symbolColor: texto, height: 36 });
});
manejar('apuntar-rapido', () => abrirRapida());
manejar('chat-enviar', (texto, adjuntos) => agente.enviar(texto, adjuntos));
manejar('chat-nueva', () => agente.nueva());
manejar('chat-modelo', (m) => agente.cambiarModelo(m));
manejar('chat-historial', () => agente.historial());
manejar('carpetas-lista', async () => (await sesion.api('GET', '/api/carpetas')).carpetas);
manejar('carpetas-elegir', async (proyectoId, actual) => {
  const r = await dialog.showOpenDialog(ventana, {
    title: 'Carpeta del proyecto en este PC',
    defaultPath: actual && fs.existsSync(actual) ? actual : app.getPath('documents'),
    properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  await sesion.api('PUT', `/api/carpetas/${encodeURIComponent(proyectoId)}`, { ruta: r.filePaths[0] });
  return r.filePaths[0];
});
manejar('carpetas-quitar', (proyectoId) => sesion.api('PUT', `/api/carpetas/${encodeURIComponent(proyectoId)}`, { ruta: '' }));

agente.on('evento', (ev) => ventana?.webContents.send('chat-evento', ev));

// ---------- actualizaciones ----------
// Una sola actualización para todo Ergo: cada versión publica la web y este instalador con el mismo número.
// - Se busca al arrancar y cada 30 minutos, y se descarga sola.
// - Con la ventana escondida por el usuario (y el agente sin trabajar), se instala sola y Ergo vuelve a abrirse
//   escondido junto al reloj.
// - Si estás usándola, la web enseña «Actualizar». Al pulsarlo, si aún no está descargada se descarga con su
//   progreso y después se cierra, se instala y se vuelve a abrir a la vista.
let actualizador = null;
// En qué paso está la actualización, para que la web lo enseñe siempre:
// buscando, descargando (con progreso), lista (descargada), instalando, al-dia, error
let fase = null;
let disponible = null; // versión nueva que hay en el servidor
let progreso = 0; // % descargado
let mensajeError = '';
let descargada = null; // { version } de la versión nueva ya descargada
let instalarAlDescargar = false; // el usuario ha pulsado «Actualizar» antes de que terminara la descarga
let escondidaPorUsuario = false; // la ventana está escondida o minimizada porque el usuario la ha cerrado
const INTENTO = () => path.join(app.getPath('userData'), 'intento-actualizacion.json');
const MARCA_OCULTO = () => path.join(app.getPath('userData'), 'abrir-oculto');
// Lo que ve la web. `version`, `descargada` y `progreso` los entiende también la web 1.5.0.
const estadoActualizacion = () =>
  fase ? { fase, version: disponible ?? undefined, descargada: !!descargada, progreso, mensaje: mensajeError || undefined, instalarAlDescargar } : null;
const ponerFase = (f) => {
  fase = f;
  ventana?.webContents.send('actualizacion', estadoActualizacion());
};
const ventanaVisible = () => !!ventana && ventana.isVisible() && !ventana.isMinimized();
function buscarActualizaciones(aMano = false) {
  if (!app.isPackaged) return;
  try {
    actualizador ??= require('electron-updater').autoUpdater;
  } catch {
    return;
  }
  // ya descargada: no hace falta buscar otra vez
  if (descargada) return ponerFase('lista');
  actualizador.autoDownload = true;
  actualizador.autoInstallOnAppQuit = true;
  actualizador.removeAllListeners();
  actualizador.on('checking-for-update', () => {
    mensajeError = '';
    ponerFase('buscando');
  });
  actualizador.on('update-available', (info) => {
    disponible = info.version;
    progreso = 0;
    ponerFase('descargando');
  });
  actualizador.on('download-progress', (p) => {
    progreso = Math.floor(p.percent ?? 0);
    ponerFase('descargando');
  });
  actualizador.on('update-downloaded', (info) => {
    disponible = info.version;
    descargada = { version: info.version };
    progreso = 100;
    ponerFase('lista');
    if (instalarAlDescargar) return void instalarAhora(false);
    if (!instalarSiEscondida() && !ventanaVisible()) {
      new Notification({ title: 'Ergo', body: `La versión ${info.version} se instalará en cuanto Ergo esté libre.`, icon: ICONO }).show();
    }
  });
  actualizador.on('update-not-available', () => {
    ponerFase('al-dia');
    if (aMano && !ventanaVisible()) new Notification({ title: 'Ergo', body: `Estás al día: tienes la versión ${app.getVersion()}.`, icon: ICONO }).show();
  });
  actualizador.on('error', (e) => {
    instalarAlDescargar = false;
    mensajeError = String(e?.message ?? e).split('\n')[0].slice(0, 200);
    ponerFase('error');
    if (aMano && !ventanaVisible()) new Notification({ title: 'Ergo', body: `No se han podido buscar actualizaciones: ${mensajeError}`, icon: ICONO }).show();
  });
  actualizador.checkForUpdates().catch(() => {});
}
// Instala ya la versión descargada. oculto: al volver a abrirse, se queda junto al reloj sin enseñar la ventana.
function instalarAhora(oculto) {
  if (!descargada || !actualizador) return false;
  // si la misma versión ya se intentó instalar sola dos veces y seguimos en la vieja, no se insiste:
  // queda la franja con «Reiniciar ahora» (así no puede repetirse un cierre tras otro)
  let intento = { version: descargada.version, veces: 0 };
  try {
    const previo = JSON.parse(fs.readFileSync(INTENTO(), 'utf8'));
    if (previo.version === descargada.version) intento = previo;
  } catch {
    /* primer intento */
  }
  if (oculto && intento.veces >= 2) return false;
  try {
    fs.writeFileSync(INTENTO(), JSON.stringify({ version: intento.version, veces: intento.veces + 1 }));
  } catch {
    /* sin registro del intento */
  }
  try {
    if (oculto) fs.writeFileSync(MARCA_OCULTO(), descargada.version);
  } catch {
    /* sin la marca, se abrirá con la ventana a la vista */
  }
  ponerFase('instalando');
  saliendo = true;
  agente.parar();
  // instalación silenciosa y vuelta a abrir al terminar
  setImmediate(() => actualizador.quitAndInstall(true, true));
  return true;
}
function instalarSiEscondida() {
  if (!descargada || agente.ocupado || !escondidaPorUsuario) return false;
  return instalarAhora(true);
}
manejar('actualizacion-estado', () => estadoActualizacion());
// «Actualizar»: instala ya; si aún no está descargada, la descarga y la instala al terminar
manejar('actualizacion-instalar', () => {
  if (descargada) return void instalarAhora(false);
  if (!app.isPackaged) throw new Error('En desarrollo no hay actualizaciones.');
  instalarAlDescargar = true;
  // si ya se está descargando, al terminar se instala; si no, se busca y se descarga
  if (fase !== 'descargando') buscarActualizaciones();
  else ponerFase('descargando');
});
manejar('actualizacion-buscar', () => buscarActualizaciones(true));
// abrir Ergo al iniciar Windows
manejar('inicio-estado', () => app.getLoginItemSettings().openAtLogin);
manejar('inicio-poner', (si) => {
  ponerInicio(!!si);
  pintarMenu();
});

// ---------- arranque ----------
app.on('second-instance', mostrarVentana);
app.whenReady().then(() => {
  // tras instalar sola una versión nueva con la ventana escondida, vuelve a quedarse escondida
  let trasActualizar = false;
  try {
    trasActualizar = fs.existsSync(MARCA_OCULTO());
    if (trasActualizar) fs.rmSync(MARCA_OCULTO(), { force: true });
  } catch {
    /* sin marca */
  }
  const oculto = process.argv.includes('--oculto') || trasActualizar;
  // arrancada escondida (con Windows o tras actualizarse): cuenta como escondida por el usuario
  escondidaPorUsuario = oculto;
  // ya en la versión que se intentaba instalar: se borra el registro de intentos
  try {
    const previo = JSON.parse(fs.readFileSync(INTENTO(), 'utf8'));
    if (previo.version === app.getVersion()) fs.rmSync(INTENTO(), { force: true });
  } catch {
    /* sin intentos */
  }
  // la primera vez, arranca con Windows
  const marca = path.join(app.getPath('userData'), 'instalado');
  if (!fs.existsSync(marca)) {
    ponerInicio(true);
    fs.writeFileSync(marca, new Date().toISOString());
  }
  crearBandeja();
  crearVentana(!oculto);
  crearRapida();
  if (!globalShortcut.register(ATAJO, abrirRapida)) {
    dialog.showErrorBox('Ergo', 'No se ha podido registrar Mayús + F2: otro programa lo está usando.');
  }
  // con sesión guardada, el agente y la bandeja se preparan aunque la ventana esté oculta
  if (sesion.cargar()) {
    claude.estado().then((s) => {
      estadoClaude = s;
      mcpOk = claude.mcpRegistrado(sesion.SERVIDOR, sesion.actual()?.token);
      if (s.sesion) agente.arrancar().catch(() => {});
    });
  }
  setInterval(() => clasificador.revisar(), 60_000);
  setTimeout(() => clasificador.revisar(), 5_000);
  buscarActualizaciones();
  setInterval(() => buscarActualizaciones(), 30 * 60_000);
});
app.on('window-all-closed', (e) => e.preventDefault());
app.on('before-quit', () => {
  saliendo = true;
  agente.parar();
});
app.on('will-quit', () => globalShortcut.unregisterAll());
