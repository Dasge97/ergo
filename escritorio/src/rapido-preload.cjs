// Puente de la caja de Mayús + F2.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rapido', {
  guardar: (texto) => ipcRenderer.invoke('rapido-guardar', texto),
  cerrar: () => ipcRenderer.send('rapido-cerrar'),
  alAbrir: (fn) => ipcRenderer.on('rapido-abrir', (_e, d) => fn(d)),
});
