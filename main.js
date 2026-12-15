const { app, BrowserWindow, ipcMain, session, Menu, dialog, shell, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {
  BUILTIN_THEMES,
  normalizeTheme,
  generateThemeCSS,
  loadThemeStore,
  saveThemeStore,
  getAllThemes,
  getActiveTheme,
} = require('./src/themes');
const { getBrandingAndStudioCSS } = require('./src/studioStyles');
const {
  AD_BLOCK_CSS,
  setupNetworkAdblock,
  getMainWorldAdblockScript,
} = require('./src/adblock');
const {
  DiscordRpcManager,
  getMainWorldTrackBridgeScript,
} = require('./src/discordRpc');
const { AppUpdater, GITHUB_REPO_URL } = require('./src/updater');
const { WiredCastManager } = require('./src/caster');
const { getChangelogForVersion, shouldShowChangelog } = require('./src/changelog');

const MINI_PLAYER_SIZES = {
  compact: { width: 448, height: 168 },
  artwork: { width: 374, height: 456 },
};

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.wiredmusic.app');
}

let mainWindow;
let miniPlayerWindow = null;
let miniPlayerPinned = true;
let miniPlayerMode = 'compact';
let miniPlayerLastBounds = null;
let latestTrackState = null;
let isQuitting = false;
let themeStore;
let rpcManager;
let appUpdater;
let castManager;
let baseCssKeys = [];
let themeCssKeys = [];
let cssQueue = Promise.resolve();
let logoDataUrl = '';
let pendingDeepLink = null;
let pendingAutoplayVideoId = null;
let changelogShownThisSession = false;

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

function parseWiredMusicProtocolUrl(rawArg) {
  if (typeof rawArg !== 'string') return null;
  const cleaned = rawArg.trim().replace(/^["']+|["']+$/g, '');
  if (!/^wiredmusic:\/\//i.test(cleaned)) return null;
  try {
    const parsed = new URL(cleaned);
    const paramId = (parsed.searchParams.get('v') || '').trim().replace(/\/+$/, '');
    if (VIDEO_ID_REGEX.test(paramId)) {
      return { url: `https://music.youtube.com/watch?v=${paramId}`, videoId: paramId };
    }
    const pathSegments = parsed.pathname.split('/').filter(Boolean);
    for (const seg of pathSegments) {
      const candidate = seg.trim().replace(/\/+$/, '');
      if (VIDEO_ID_REGEX.test(candidate)) {
        return { url: `https://music.youtube.com/watch?v=${candidate}`, videoId: candidate };
      }
    }
    const hostCandidate = (parsed.hostname || '').trim().replace(/\/+$/, '');
    if (VIDEO_ID_REGEX.test(hostCandidate)) {
      return { url: `https://music.youtube.com/watch?v=${hostCandidate}`, videoId: hostCandidate };
    }
    return { url: 'https://music.youtube.com', videoId: '' };
  } catch (_err) {
    return null;
  }
}

function extractDeepLinkFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv) {
    const parsed = parseWiredMusicProtocolUrl(arg);
    if (parsed) return parsed;
  }
  return null;
}

pendingDeepLink = extractDeepLinkFromArgv(process.argv);

function kickstartDeepLinkPlayback(videoId) {
  if (!mainWindow || mainWindow.isDestroyed() || !VIDEO_ID_REGEX.test(videoId || '')) {
    return;
  }
  const safeId = JSON.stringify(videoId);
  mainWindow.webContents
    .executeJavaScript(
      `(() => {
        const targetId = ${safeId};
        if (window.__wmAutoplayTimer) {
          clearInterval(window.__wmAutoplayTimer);
          window.__wmAutoplayTimer = null;
        }
        let ticks = 0;
        let didLoadVideoById = false;
        let didClickPlay = false;

        const attempt = () => {
          ticks += 1;
          const player =
            document.getElementById('movie_player') ||
            document.querySelector('.html5-video-player');
          const video = document.querySelector('video');
          const vd =
            player && typeof player.getVideoData === 'function'
              ? player.getVideoData()
              : null;

          if (
            player &&
            vd &&
            vd.video_id &&
            vd.video_id !== targetId &&
            !didLoadVideoById &&
            typeof player.loadVideoById === 'function'
          ) {
            didLoadVideoById = true;
            try {
              player.loadVideoById(targetId);
            } catch (_e) {}
          }

          const playerState =
            player && typeof player.getPlayerState === 'function'
              ? player.getPlayerState()
              : null;

          if (
            video &&
            !video.paused &&
            video.currentTime > 0.1 &&
            (playerState === null || playerState === 1)
          ) {
            clearInterval(window.__wmAutoplayTimer);
            window.__wmAutoplayTimer = null;
            return;
          }

          if (player && typeof player.playVideo === 'function') {
            try {
              player.playVideo();
            } catch (_e) {}
          }
          if (video && typeof video.play === 'function') {
            try {
              video.play().catch(() => {});
            } catch (_e) {}
          }

          if (
            ticks >= 5 &&
            !didClickPlay &&
            (!video || video.paused || playerState === 2 || playerState === 5 || playerState === -1)
          ) {
            const btn = document.querySelector('ytmusic-player-bar #play-pause-button');
            if (btn) {
              const label = (
                btn.getAttribute('aria-label') ||
                btn.getAttribute('title') ||
                ''
              ).toLowerCase();
              if (label.includes('play') && !label.includes('pause')) {
                didClickPlay = true;
                btn.click();
              }
            }
          }

          if (ticks >= 34) {
            clearInterval(window.__wmAutoplayTimer);
            window.__wmAutoplayTimer = null;
          }
        };

        attempt();
        window.__wmAutoplayTimer = setInterval(attempt, 300);
      })();`
    )
    .catch(() => {});
}

function loadLogoDataUrl() {
  const pngPath = path.join(__dirname, 'assets', 'logo.png');
  try {
    if (fs.existsSync(pngPath)) {
      const base64 = fs.readFileSync(pngPath).toString('base64');
      return `data:image/png;base64,${base64}`;
    }
  } catch (err) {
    console.error('Failed to read assets/logo.png:', err);
  }
  return '';
}

function getThemeStatePayload() {
  const activeTheme = getActiveTheme(themeStore);
  return {
    activeThemeId: activeTheme.id,
    activeTheme,
    builtInThemes: BUILTIN_THEMES,
    customThemes: themeStore.customThemes,
  };
}

function enqueueCssTask(fn) {
  cssQueue = cssQueue.then(fn, fn);
  return cssQueue;
}

function applyBaseCSS() {
  return enqueueCssTask(async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const oldKeys = baseCssKeys.splice(0);
      for (const key of oldKeys) {
        await mainWindow.webContents.removeInsertedCSS(key).catch(() => {});
      }
      const newKey = await mainWindow.webContents.insertCSS(
        `${AD_BLOCK_CSS}\n${getBrandingAndStudioCSS()}`
      );
      baseCssKeys.push(newKey);
    } catch (err) {
      console.error('Failed to inject base CSS:', err);
    }
  });
}

function applyThemeCSS(theme) {
  return enqueueCssTask(async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const normalized = normalizeTheme(theme);
    const css = generateThemeCSS(normalized);
    try {
      const oldKeys = themeCssKeys.splice(0);
      for (const key of oldKeys) {
        await mainWindow.webContents.removeInsertedCSS(key).catch(() => {});
      }
      if (css && css.trim()) {
        const newKey = await mainWindow.webContents.insertCSS(css);
        themeCssKeys.push(newKey);
      }
      mainWindow.setBackgroundColor(normalized.colors.bg);
      if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
        miniPlayerWindow.webContents.send('mini-player:theme', normalized);
      }
    } catch (err) {
      console.error('Failed to inject theme CSS:', err);
    }
  });
}

function broadcastThemeState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('themes:updated', getThemeStatePayload());
}

function rebuildAppMenu() {
  const allThemes = getAllThemes(themeStore);
  const active = getActiveTheme(themeStore);

  const themeMenuItems = [
    {
      label: 'Open Wired Music Settings...',
      accelerator: 'CmdOrCtrl+Shift+T',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('themes:toggle-studio');
        }
      },
    },
    { type: 'separator' },
    ...allThemes.map((theme) => ({
      label: theme.name,
      type: 'radio',
      checked: theme.id === active.id,
      click: async () => {
        themeStore.activeThemeId = theme.id;
        themeStore = saveThemeStore(app.getPath('userData'), themeStore);
        await applyThemeCSS(theme);
        rebuildAppMenu();
        broadcastThemeState();
      },
    })),
  ];

  const template = [
    {
      label: 'Wired Music',
      submenu: [
        {
          label: 'Check for Updates...',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('themes:open-tab', 'updates');
            }
            if (appUpdater) {
              appUpdater.checkForUpdates({ silent: false });
            }
          },
        },
        {
          label: "What's New...",
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('changelog:open');
            }
          },
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle Mini Player',
          accelerator: 'CmdOrCtrl+Shift+M',
          click: () => toggleMiniPlayer(),
        },
        {
          label: 'Mini Player Style',
          submenu: [
            {
              label: 'Compact Bar',
              type: 'radio',
              checked: miniPlayerMode === 'compact',
              click: () => setMiniPlayerMode('compact'),
            },
            {
              label: 'Artwork Card',
              type: 'radio',
              checked: miniPlayerMode === 'artwork',
              click: () => setMiniPlayerMode('artwork'),
            },
          ],
        },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Themes',
      submenu: themeMenuItems,
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function getPrefsPath(userDataPath) {
  return path.join(userDataPath, 'wired-music-prefs.json');
}

function loadWiredPrefs(userDataPath) {
  try {
    const prefsPath = getPrefsPath(userDataPath);
    if (!fs.existsSync(prefsPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(prefsPath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_err) {
    return {};
  }
}

function saveWiredPrefs(userDataPath, patch) {
  try {
    const existing = loadWiredPrefs(userDataPath);
    const next = { ...existing, ...patch };
    fs.writeFileSync(getPrefsPath(userDataPath), JSON.stringify(next, null, 2), 'utf8');
  } catch (_err) {}
}

function buildChangelogPayload(forceShow = false) {
  const currentVersion = app.getVersion();
  const prefs = loadWiredPrefs(app.getPath('userData'));
  const lastSeenVersion =
    typeof prefs.lastSeenChangelogVersion === 'string'
      ? prefs.lastSeenChangelogVersion.trim()
      : '';
  const shouldShow =
    forceShow || (!changelogShownThisSession && shouldShowChangelog(currentVersion, lastSeenVersion));
  return {
    shouldShow,
    currentVersion,
    previousVersion: lastSeenVersion,
    entry: getChangelogForVersion(currentVersion),
    releasesUrl: `${GITHUB_REPO_URL}/releases`,
  };
}

function clampBoundsToWorkArea(x, y, width, height) {
  let wa = screen.getPrimaryDisplay().workArea;
  try {
    wa = screen.getDisplayMatching({ x, y, width, height }).workArea || wa;
  } catch (_e) {}
  const minX = wa.x + 8;
  const maxX = Math.max(minX, wa.x + wa.width - width - 8);
  const minY = wa.y + 8;
  const maxY = Math.max(minY, wa.y + wa.height - height - 8);
  return {
    x: Math.max(minX, Math.min(maxX, Math.round(x))),
    y: Math.max(minY, Math.min(maxY, Math.round(y))),
    width,
    height,
  };
}

function setMiniPlayerMode(nextMode) {
  miniPlayerMode = nextMode === 'artwork' ? 'artwork' : 'compact';
  saveWiredPrefs(app.getPath('userData'), { miniPlayerMode });
  rebuildAppMenu();

  if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
    const targetSize = MINI_PLAYER_SIZES[miniPlayerMode] || MINI_PLAYER_SIZES.compact;
    const cur = miniPlayerWindow.getBounds();
    const anchoredX = cur.x + (cur.width - targetSize.width);
    const anchoredY = cur.y + (cur.height - targetSize.height);
    const clamped = clampBoundsToWorkArea(
      anchoredX,
      anchoredY,
      targetSize.width,
      targetSize.height
    );
    miniPlayerWindow.setResizable(true);
    miniPlayerWindow.setBounds(clamped);
    miniPlayerWindow.setResizable(false);
    miniPlayerLastBounds = { x: clamped.x, y: clamped.y };
    miniPlayerWindow.webContents.send('mini-player:mode', miniPlayerMode);
  }
}

function queryMainWindow(reqChannel, replyPrefix, fallbackValue, timeoutMs = 3000) {
  return new Promise((resolve) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      resolve(fallbackValue);
      return;
    }
    const reqId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const replyChannel = `${replyPrefix}-${reqId}`;
    let finished = false;

    const handler = (_event, data) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(data !== undefined ? data : fallbackValue);
    };

    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      ipcMain.removeListener(replyChannel, handler);
      resolve(fallbackValue);
    }, timeoutMs);

    ipcMain.once(replyChannel, handler);
    mainWindow.webContents.send(reqChannel, reqId);
  });
}

function restoreMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendMiniPlayerOpenState(isOpen) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('mini-player:open-changed', Boolean(isOpen));
  }
}

function closeMiniPlayer() {
  if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
    miniPlayerWindow.close();
  }
  miniPlayerWindow = null;
}

function openMiniPlayer() {
  if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
    if (miniPlayerWindow.isMinimized()) miniPlayerWindow.restore();
    miniPlayerWindow.show();
    miniPlayerWindow.focus();
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      mainWindow.hide();
    }
    sendMiniPlayerOpenState(true);
    return;
  }

  const workArea = screen.getPrimaryDisplay().workArea;
  const targetSize = MINI_PLAYER_SIZES[miniPlayerMode] || MINI_PLAYER_SIZES.compact;
  const winW = targetSize.width;
  const winH = targetSize.height;
  const rawX =
    miniPlayerLastBounds && Number.isFinite(miniPlayerLastBounds.x)
      ? miniPlayerLastBounds.x
      : workArea.x + workArea.width - winW - 20;
  const rawY =
    miniPlayerLastBounds && Number.isFinite(miniPlayerLastBounds.y)
      ? miniPlayerLastBounds.y
      : workArea.y + workArea.height - winH - 20;
  const initialBounds = clampBoundsToWorkArea(rawX, rawY, winW, winH);

  miniPlayerWindow = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    x: initialBounds.x,
    y: initialBounds.y,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: false,
    alwaysOnTop: miniPlayerPinned,
    hasShadow: false,
    backgroundColor: '#00000000',
    title: 'Wired Music Mini Player',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'src', 'miniPlayerPreload.js'),
    },
  });

  miniPlayerWindow.loadFile(path.join(__dirname, 'src', 'miniPlayer.html'));

  miniPlayerWindow.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      (input.control || input.meta) &&
      input.shift &&
      input.key.toLowerCase() === 'm'
    ) {
      event.preventDefault();
      restoreMainWindow();
      closeMiniPlayer();
    }
  });

  miniPlayerWindow.on('moved', () => {
    if (!miniPlayerWindow || miniPlayerWindow.isDestroyed()) return;
    const b = miniPlayerWindow.getBounds();
    miniPlayerLastBounds = { x: b.x, y: b.y };
  });

  miniPlayerWindow.on('closed', () => {
    miniPlayerWindow = null;
    sendMiniPlayerOpenState(false);
    if (!isQuitting && mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      restoreMainWindow();
    }
  });

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide();
  }
  sendMiniPlayerOpenState(true);
}

function toggleMiniPlayer() {
  if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
    restoreMainWindow();
    closeMiniPlayer();
  } else {
    openMiniPlayer();
  }
}

function registerIpcHandlers() {
  const syncConnectedCastTrack = (data) => {
    if (!castManager || castManager.state !== 'connected' || !data) return;
    if (
      data.videoId &&
      (!castManager.currentTrack || castManager.currentTrack.videoId !== data.videoId)
    ) {
      castManager.loadTrack(data).catch(() => {});
    } else if (
      data.videoId &&
      castManager.currentTrack &&
      castManager.currentTrack.videoId === data.videoId
    ) {
      castManager.syncCurrentTrackState(data);
    }
  };

  ipcMain.on('song-change', (_event, data) => {
    if (data && data.title) {
      latestTrackState = data;
      if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
        miniPlayerWindow.webContents.send('mini-player:track', data);
      }
    }
    if (castManager && data && data.videoId) {
      castManager.updateTrackStreamHints(data);
    }
    if (rpcManager) {
      rpcManager.updateTrack(data);
    }
    syncConnectedCastTrack(data);
  });

  ipcMain.handle('mini-player:toggle', () => {
    toggleMiniPlayer();
    return { open: Boolean(miniPlayerWindow && !miniPlayerWindow.isDestroyed()) };
  });

  ipcMain.handle('mini-player:get-state', () => ({
    track: latestTrackState,
    theme: getActiveTheme(themeStore),
    logoDataUrl,
    pinned: miniPlayerPinned,
    mode: miniPlayerMode,
    castState: castManager ? castManager.getState() : null,
  }));

  ipcMain.on('mini-player:set-mode', (_event, mode) => {
    setMiniPlayerMode(mode);
  });

  ipcMain.handle('mini-player:request-queue', () =>
    queryMainWindow('mini-player:get-queue', 'mini-player:queue-reply', [], 3500)
  );

  ipcMain.handle('mini-player:request-lyrics', () =>
    queryMainWindow('mini-player:get-lyrics', 'mini-player:lyrics-reply', { lyrics: '' }, 4000)
  );

  ipcMain.on('mini-player:play-queue-index', (_event, index) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('mini-player:play-queue-index', index);
    }
  });

  ipcMain.on('mini-player:open-cast', () => {
    restoreMainWindow();
    closeMiniPlayer();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('cast:open-modal');
    }
  });

  ipcMain.on('mini-player:track-state', (_event, data) => {
    if (!data || !data.title) return;
    latestTrackState = data;
    if (castManager && data.videoId) {
      castManager.updateTrackStreamHints(data);
    }
    if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
      miniPlayerWindow.webContents.send('mini-player:track', data);
    }
    syncConnectedCastTrack(data);
  });

  ipcMain.on('mini-player:control', (_event, payload) => {
    if (!payload || !payload.action) return;
    if (payload.action === 'close' || payload.action === 'expand') {
      restoreMainWindow();
      closeMiniPlayer();
      return;
    }
    if (payload.action === 'toggle-pin') {
      miniPlayerPinned = !miniPlayerPinned;
      saveWiredPrefs(app.getPath('userData'), { miniPlayerPinned });
      if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
        miniPlayerWindow.setAlwaysOnTop(miniPlayerPinned);
        miniPlayerWindow.webContents.send('mini-player:pin-state', miniPlayerPinned);
      }
      return;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('player:control', payload);
    }
  });

  ipcMain.handle('cast:get-state', () => (castManager ? castManager.getState() : null));

  ipcMain.handle('cast:scan', () => {
    if (castManager) castManager.startScan();
    return castManager ? castManager.getState() : null;
  });

  const resolveCastTrackPayload = (payload) => {
    const rawTrack = payload && typeof payload === 'object' && payload.track ? payload.track : null;
    let track =
      rawTrack && rawTrack.videoId
        ? rawTrack
        : rawTrack && latestTrackState && latestTrackState.videoId
          ? { ...latestTrackState, ...rawTrack, videoId: latestTrackState.videoId }
          : latestTrackState || rawTrack;
    if (track && latestTrackState && track.videoId && track.videoId === latestTrackState.videoId) {
      track = {
        ...track,
        streamGoogId: track.streamGoogId || latestTrackState.streamGoogId || '',
        streamAudioClens:
          Array.isArray(track.streamAudioClens) && track.streamAudioClens.length > 0
            ? track.streamAudioClens
            : latestTrackState.streamAudioClens || [],
      };
    }
    if (track && track.title && track.videoId) latestTrackState = track;
    return track;
  };

  ipcMain.on('cast:playback-event', (_event, evt) => {
    if (castManager && evt) {
      castManager.syncPlaybackEvent(evt);
    }
  });

  ipcMain.handle('cast:connect-device', async (_event, payload) => {
    if (!castManager) return null;
    const deviceId = typeof payload === 'string' ? payload : payload && payload.deviceId;
    const track = resolveCastTrackPayload(payload);
    return castManager.connectDevice(deviceId, track);
  });

  ipcMain.handle('cast:pair-tv-code', async (_event, payload) => {
    if (!castManager) return null;
    const code = typeof payload === 'string' ? payload : payload && payload.code;
    const track = resolveCastTrackPayload(payload);
    return castManager.pairWithTvCode(code, track);
  });

  ipcMain.handle('cast:control', async (_event, payload) =>
    castManager ? castManager.control(payload && payload.action, payload && payload.value) : null
  );

  ipcMain.handle('cast:disconnect', async () =>
    castManager ? castManager.disconnect() : null
  );

  ipcMain.handle('rpc:get-status', () => (rpcManager ? rpcManager.getStatus() : null));

  ipcMain.handle('rpc:update-config', async (_event, cfg) =>
    rpcManager ? rpcManager.updateConfig(cfg) : null
  );

  ipcMain.handle('rpc:reconnect', async () =>
    rpcManager ? rpcManager.reconnectNow() : null
  );

  ipcMain.handle('updater:get-status', () =>
    appUpdater ? appUpdater.getStatus() : null
  );

  ipcMain.handle('updater:check', () =>
    appUpdater ? appUpdater.checkForUpdates({ silent: false }) : null
  );

  ipcMain.handle('updater:download', () =>
    appUpdater ? appUpdater.downloadUpdate() : null
  );

  ipcMain.handle('updater:install', () =>
    appUpdater
      ? appUpdater.installUpdate(() => setTimeout(() => app.quit(), 500))
      : null
  );

  ipcMain.handle('updater:open-release', (_event, url) => {
    const target =
      typeof url === 'string' && url.startsWith('https://github.com/')
        ? url
        : `${GITHUB_REPO_URL}/releases`;
    return shell.openExternal(target);
  });

  ipcMain.handle('changelog:get-pending', () => buildChangelogPayload(false));

  ipcMain.handle('changelog:get-latest', () => buildChangelogPayload(true));

  ipcMain.handle('changelog:mark-seen', (_event, version) => {
    const seenVersion = String(version || app.getVersion()).trim();
    changelogShownThisSession = true;
    saveWiredPrefs(app.getPath('userData'), { lastSeenChangelogVersion: seenVersion });
    return { ok: true, version: seenVersion };
  });

  ipcMain.on('adblock:get-script', (event) => {
    event.returnValue = getMainWorldAdblockScript();
  });

  ipcMain.on('rpc:get-bridge-script', (event) => {
    event.returnValue = getMainWorldTrackBridgeScript();
  });

  ipcMain.handle('branding:get', () => ({
    appName: 'Wired Music',
    logoDataUrl,
  }));

  ipcMain.handle('themes:get-state', () => getThemeStatePayload());

  ipcMain.handle('themes:select', async (_event, themeId) => {
    const all = getAllThemes(themeStore);
    const chosen = all.find((t) => t.id === themeId);
    if (!chosen) return getThemeStatePayload();

    themeStore.activeThemeId = chosen.id;
    themeStore = saveThemeStore(app.getPath('userData'), themeStore);
    await applyThemeCSS(chosen);
    rebuildAppMenu();
    return getThemeStatePayload();
  });

  ipcMain.handle('themes:preview', async (_event, draftTheme) => {
    await applyThemeCSS(draftTheme);
    return { ok: true };
  });

  ipcMain.handle('themes:save', async (_event, themeInput) => {
    const normalized = normalizeTheme(themeInput, true);
    const existingIdx = themeStore.customThemes.findIndex(
      (t) => t.id === normalized.id
    );

    if (existingIdx >= 0) {
      themeStore.customThemes[existingIdx] = normalized;
    } else {
      themeStore.customThemes.push(normalized);
    }

    themeStore.activeThemeId = normalized.id;
    themeStore = saveThemeStore(app.getPath('userData'), themeStore);
    await applyThemeCSS(normalized);
    rebuildAppMenu();
    return getThemeStatePayload();
  });

  ipcMain.handle('themes:delete', async (_event, themeId) => {
    themeStore.customThemes = themeStore.customThemes.filter(
      (t) => t.id !== themeId
    );
    if (themeStore.activeThemeId === themeId) {
      themeStore.activeThemeId = 'wired-neon';
    }
    themeStore = saveThemeStore(app.getPath('userData'), themeStore);
    await applyThemeCSS(getActiveTheme(themeStore));
    rebuildAppMenu();
    return getThemeStatePayload();
  });

  ipcMain.handle('themes:pick-wallpaper', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose Wallpaper Image',
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] },
      ],
    });

    if (result.canceled || !result.filePaths.length) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const stats = fs.statSync(filePath);
    if (stats.size > 12 * 1024 * 1024) {
      return {
        canceled: false,
        error: 'Image is larger than 12 MB. Please choose a smaller file.',
      };
    }

    const ext = path.extname(filePath).toLowerCase().replace('.', '');
    const mimeMap = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
    };
    const mime = mimeMap[ext] || 'image/png';
    const dataUrl = `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
    return { canceled: false, dataUrl };
  });

  ipcMain.handle('themes:import-file', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Theme (.json or .css)',
      properties: ['openFile'],
      filters: [
        { name: 'Theme Files', extensions: ['json', 'css'] },
        { name: 'Wired Music Theme (JSON)', extensions: ['json'] },
        { name: 'Custom Stylesheet (CSS)', extensions: ['css'] },
      ],
    });

    if (result.canceled || !result.filePaths.length) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const ext = path.extname(filePath).toLowerCase();
    const baseName = path.basename(filePath, ext).slice(0, 40) || 'Imported Theme';
    const content = fs.readFileSync(filePath, 'utf8');

    try {
      let imported;
      if (ext === '.css') {
        const active = getActiveTheme(themeStore);
        imported = normalizeTheme(
          {
            ...active,
            id: `custom-${Date.now()}`,
            name: baseName,
            description: `Imported CSS from ${path.basename(filePath)}`,
            customCss: content,
          },
          true
        );
      } else {
        const parsed = JSON.parse(content);
        imported = normalizeTheme(
          {
            ...parsed,
            id: `custom-${Date.now()}`,
            name: parsed.name || baseName,
          },
          true
        );
      }

      themeStore.customThemes.push(imported);
      themeStore.activeThemeId = imported.id;
      themeStore = saveThemeStore(app.getPath('userData'), themeStore);
      await applyThemeCSS(imported);
      rebuildAppMenu();
      return { canceled: false, theme: imported, state: getThemeStatePayload() };
    } catch (err) {
      return {
        canceled: false,
        error: `Could not import theme: ${err.message}`,
      };
    }
  });

  ipcMain.handle('themes:export-theme', async (_event, themeInput) => {
    if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true };
    const theme = normalizeTheme(themeInput, true);
    const safeFileName =
      theme.name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'wired-theme';
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Wired Music Theme',
      defaultPath: `${safeFileName}.json`,
      filters: [{ name: 'Wired Music Theme (JSON)', extensions: ['json'] }],
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    const exportPayload = {
      name: theme.name,
      description: theme.description,
      colors: theme.colors,
      effects: theme.effects,
      customCss: theme.customCss,
    };

    fs.writeFileSync(
      result.filePath,
      JSON.stringify(exportPayload, null, 2),
      'utf8'
    );
    return { canceled: false, filePath: result.filePath };
  });
}

async function createWindow() {
  const prefs = loadWiredPrefs(app.getPath('userData'));
  if (prefs.miniPlayerMode === 'artwork' || prefs.miniPlayerMode === 'compact') {
    miniPlayerMode = prefs.miniPlayerMode;
  }
  if (typeof prefs.miniPlayerPinned === 'boolean') {
    miniPlayerPinned = prefs.miniPlayerPinned;
  }
  themeStore = loadThemeStore(app.getPath('userData'));
  logoDataUrl = loadLogoDataUrl();
  const initialTheme = getActiveTheme(themeStore);

  // Using the exact partition from your working code
  const ses = session.fromPartition('persist:youtube-music');
  setupNetworkAdblock(ses);
  if (castManager) {
    castManager.setSession(ses);
  }

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Wired Music',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    autoHideMenuBar: true,
    backgroundColor: initialTheme.colors.bg,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.js'),
      session: ses,
    },
  });

  rebuildAppMenu();

  mainWindow.on('page-title-updated', (event, title) => {
    event.preventDefault();
    const renamed = title
      ? title.replace(/YouTube Music/gi, 'Wired Music')
      : 'Wired Music';
    mainWindow.setTitle(renamed);
  });

  mainWindow.on('closed', () => {
    closeMiniPlayer();
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      (input.control || input.meta) &&
      input.shift &&
      input.key.toLowerCase() === 't'
    ) {
      event.preventDefault();
      mainWindow.webContents.send('themes:toggle-studio');
    } else if (
      input.type === 'keyDown' &&
      (input.control || input.meta) &&
      input.shift &&
      input.key.toLowerCase() === 'm'
    ) {
      event.preventDefault();
      toggleMiniPlayer();
    }
  });

  mainWindow.webContents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) {
      baseCssKeys = [];
      themeCssKeys = [];
    }
  });

  mainWindow.webContents.on('dom-ready', async () => {
    mainWindow.webContents.executeJavaScript(getMainWorldAdblockScript()).catch(() => {});
    mainWindow.webContents.executeJavaScript(getMainWorldTrackBridgeScript()).catch(() => {});
    await applyBaseCSS();
    await applyThemeCSS(getActiveTheme(themeStore));
  });

  mainWindow.webContents.on('did-finish-load', async () => {
    await applyBaseCSS();
    await applyThemeCSS(getActiveTheme(themeStore));
    if (pendingAutoplayVideoId) {
      const currentUrl = mainWindow.webContents.getURL() || '';
      if (
        currentUrl.includes(`watch?v=${pendingAutoplayVideoId}`) ||
        currentUrl.includes('music.youtube.com')
      ) {
        const targetId = pendingAutoplayVideoId;
        pendingAutoplayVideoId = null;
        kickstartDeepLinkPlayback(targetId);
      }
    }
  });

  const initialDeepLink = pendingDeepLink;
  pendingDeepLink = null;
  if (initialDeepLink && initialDeepLink.videoId) {
    pendingAutoplayVideoId = initialDeepLink.videoId;
  }
  const startUrl = (initialDeepLink && initialDeepLink.url) || 'https://music.youtube.com';
  mainWindow.loadURL(startUrl);
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const deepLink = extractDeepLinkFromArgv(commandLine);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      if (deepLink && deepLink.videoId) {
        pendingAutoplayVideoId = deepLink.videoId;
        mainWindow.loadURL(deepLink.url);
      } else if (deepLink) {
        const currentUrl = mainWindow.webContents.getURL();
        if (!currentUrl) {
          mainWindow.loadURL(deepLink.url);
        }
      }
    } else if (deepLink) {
      pendingDeepLink = deepLink;
    }
  });

  app.whenReady().then(() => {
    if (process.defaultApp && process.argv.length >= 2) {
      app.setAsDefaultProtocolClient('wiredmusic', process.execPath, [
        path.resolve(process.argv[1]),
      ]);
    } else {
      app.setAsDefaultProtocolClient('wiredmusic');
    }

    rpcManager = new DiscordRpcManager(app.getPath('userData'), {
      onStatusChange: (status) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('rpc:status-updated', status);
        }
      },
    });

    appUpdater = new AppUpdater(app.getVersion(), {
      onStatusChange: (status) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('updater:status-updated', status);
        }
      },
    });

    let lastCastSyncEnabled = null;
    castManager = new WiredCastManager({
      onStateChange: (state) => {
        const isConnected = Boolean(state && state.state === 'connected');
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.setAudioMuted(isConnected);
          if (lastCastSyncEnabled !== isConnected) {
            lastCastSyncEnabled = isConnected;
            mainWindow.webContents.send('cast:playback-sync', {
              enabled: isConnected,
            });
          }
          mainWindow.webContents.send('cast:state-updated', state);
        }
        if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
          miniPlayerWindow.webContents.send('cast:state-updated', state);
        }
      },
    });

    registerIpcHandlers();
    createWindow();
    rpcManager.start();

    const startupUpdateTimer = setTimeout(() => {
      if (appUpdater) appUpdater.checkForUpdates({ silent: true });
    }, 6000);
    if (typeof startupUpdateTimer.unref === 'function') startupUpdateTimer.unref();

    const periodicUpdateTimer = setInterval(() => {
      if (appUpdater) appUpdater.checkForUpdates({ silent: true });
    }, 4 * 60 * 60 * 1000);
    if (typeof periodicUpdateTimer.unref === 'function') periodicUpdateTimer.unref();
  });
}

app.on('before-quit', () => {
  isQuitting = true;
  if (castManager) {
    castManager.destroy();
  }
  if (rpcManager) {
    rpcManager.destroy();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
