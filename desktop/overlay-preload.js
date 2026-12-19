const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pakerOverlay', {
  done: (r) => ipcRenderer.send('regionDone', r || null),
  exitDraw: () => ipcRenderer.send('overlayExit'),
  onCursor: (cb) => { ipcRenderer.on('cursor', (e, p) => cb(p)); },
  onDraw: (cb) => { ipcRenderer.on('draw', (e, o) => cb(o)); },
  onClear: (cb) => { ipcRenderer.on('clear', () => cb()); },
});
