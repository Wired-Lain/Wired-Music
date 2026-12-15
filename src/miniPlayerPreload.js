const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wmMini', {
  getInitialState: () => ipcRenderer.invoke('mini-player:get-state'),
  sendControl: (action, value) => ipcRenderer.send('mini-player:control', { action, value }),
  setMode: (mode) => ipcRenderer.send('mini-player:set-mode', mode),
  requestQueue: () => ipcRenderer.invoke('mini-player:request-queue'),
  requestLyrics: () => ipcRenderer.invoke('mini-player:request-lyrics'),
  playQueueIndex: (index) => ipcRenderer.send('mini-player:play-queue-index', index),
  openCast: () => ipcRenderer.send('mini-player:open-cast'),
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
  onModeUpdate: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('mini-player:mode', (_event, mode) => cb(mode));
  },
  onCastStateUpdate: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('cast:state-updated', (_event, castState) => cb(castState));
  },
});
