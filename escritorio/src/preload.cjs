// Puente entre la web del organizador y la aplicación de escritorio. Solo se ofrece a la web del servidor.
const { contextBridge, ipcRenderer } = require('electron');

const origen = (process.argv.find((a) => a.startsWith('--organizador-origen=')) ?? '').split('=')[1];

if (origen && location.origin === origen) {
  contextBridge.exposeInMainWorld('organizador', {
    esEscritorio: true,
    estado: () => ipcRenderer.invoke('estado'),
    sesionIniciada: () => ipcRenderer.invoke('sesion-iniciada'),
    cerrarSesion: () => ipcRenderer.invoke('cerrar-sesion'),
    colores: (c) => ipcRenderer.invoke('colores', c),
    apuntarRapido: () => ipcRenderer.invoke('apuntar-rapido'),
    chat: {
      enviar: (texto, adjuntos) => ipcRenderer.invoke('chat-enviar', texto, adjuntos),
      nueva: () => ipcRenderer.invoke('chat-nueva'),
      modelo: (m) => ipcRenderer.invoke('chat-modelo', m),
      historial: () => ipcRenderer.invoke('chat-historial'),
      alEvento: (fn) => {
        const oyente = (_e, ev) => fn(ev);
        ipcRenderer.on('chat-evento', oyente);
        return () => ipcRenderer.removeListener('chat-evento', oyente);
      },
    },
    carpetas: {
      elegir: (proyectoId, actual) => ipcRenderer.invoke('carpetas-elegir', proyectoId, actual),
      quitar: (proyectoId) => ipcRenderer.invoke('carpetas-quitar', proyectoId),
      lista: () => ipcRenderer.invoke('carpetas-lista'),
    },
    inicio: {
      estado: () => ipcRenderer.invoke('inicio-estado'),
      poner: (si) => ipcRenderer.invoke('inicio-poner', si),
    },
    lista: () => ipcRenderer.invoke('ventana-lista'),
    actualizacion: {
      estado: () => ipcRenderer.invoke('actualizacion-estado'),
      instalar: () => ipcRenderer.invoke('actualizacion-instalar'),
      alCambiar: (fn) => {
        const oyente = (_e, ev) => fn(ev);
        ipcRenderer.on('actualizacion', oyente);
        return () => ipcRenderer.removeListener('actualizacion', oyente);
      },
      buscar: () => ipcRenderer.invoke('actualizacion-buscar'),
      alError: (fn) => {
        const oyente = (_e, m) => fn(m);
        ipcRenderer.on('actualizacion-error', oyente);
        return () => ipcRenderer.removeListener('actualizacion-error', oyente);
      },
    },
  });
}
