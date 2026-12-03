// Fase 0: comprueba que Electron registra Mayús + F2 como atajo global y que salta.
const { app, globalShortcut, BrowserWindow } = require('electron');
const { execFile } = require('node:child_process');

app.whenReady().then(() => {
  new BrowserWindow({ width: 300, height: 120, show: false });
  let pulsado = false;
  const ok = globalShortcut.register('Shift+F2', () => {
    pulsado = true;
    console.log('ATAJO: Mayús + F2 recibido');
  });
  console.log('Registrado:', ok, globalShortcut.isRegistered('Shift+F2'));
  // Simula la pulsación desde otro proceso (otra ventana tiene el foco).
  setTimeout(() => {
    execFile('powershell', ['-NoProfile', '-Command',
      'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("+{F2}")'],
      () => setTimeout(() => {
        console.log('Resultado:', pulsado ? 'el atajo salta' : 'el atajo NO salta');
        app.quit();
      }, 1500));
  }, 1000);
});
app.on('will-quit', () => globalShortcut.unregisterAll());
