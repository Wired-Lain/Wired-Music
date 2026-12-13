const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wmMini', {
  getInitialState: () => ipcRenderer.invoke('mini-player:get-state'),
  sendControl: (action, value) => ipcRenderer.send('mini-player:control', { action, value }),
  onTrackUpdate: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('mini-player:track', (_event, data) => cb(data));
  },
  onThemeUpdate: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('mini-player:theme', (_event, theme) => cb(theme));
  },
  onPinUpdate: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('mini-player:pin-state', (_event, pinned) => cb(pinned));
  },
});
