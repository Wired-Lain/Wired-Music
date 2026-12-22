const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');

const pkg = require('../package.json');
const {
  selectReleaseAsset,
  isReleaseTagForPlatform,
  selectLatestReleaseForPlatform,
  isValidInstallerFile,
} = require('../src/updater');
const {
  acceleratorDisplayParts,
  acceleratorFromKeyboardEvent,
  validateGlobalAccelerator,
  resolveShortcutBinds,
} = require('../src/shortcuts');
const { parseWiredLink } = require('../src/sharedLinks');
const { parseLrc } = require('../src/lyrics');
const { getBrandingAndStudioCSS } = require('../src/studioStyles');
const { BUILTIN_THEMES, generateThemeCSS, DEFAULT_GLOBAL_EFFECTS } = require('../src/themes');

const EFFECTIVE_PLATFORM =
  process.env.SIMULATE_DARWIN === '1' ? 'darwin' : process.platform;
const IS_DARWIN_EFFECTIVE = EFFECTIVE_PLATFORM === 'darwin';
const ARTIFACTS_DIR = path.join(__dirname, '..', 'ci-artifacts');

const watchdog = setTimeout(() => {
  console.error('[CI] Watchdog timeout exceeded (60s). Exiting.');
  app.exit(1);
}, 60000);
if (typeof watchdog.unref === 'function') watchdog.unref();

function runUnitTests() {
  console.log('[CI] Running cross-platform unit tests...');

  const sampleAssets = [
    { name: 'Wired-Music-Setup.exe', browser_download_url: 'https://example.com/win.exe', size: 80000000 },
    { name: 'Wired-Music-Setup.exe.blockmap', browser_download_url: 'https://example.com/win.blockmap', size: 10000 },
    { name: 'Wired-Music-uninstaller.exe', browser_download_url: 'https://example.com/uninst.exe', size: 200000 },
    { name: 'Wired-Music-mac-arm64.dmg', browser_download_url: 'https://example.com/arm64.dmg', size: 95000000 },
    { name: 'Wired-Music-mac-arm64.dmg.blockmap', browser_download_url: 'https://example.com/arm64.blockmap', size: 12000 },
    { name: 'Wired-Music-mac-x64.dmg', browser_download_url: 'https://example.com/x64.dmg', size: 98000000 },
  ];

  assert.equal(selectReleaseAsset(sampleAssets, 'darwin', 'arm64')?.name, 'Wired-Music-mac-arm64.dmg');
  assert.equal(selectReleaseAsset(sampleAssets, 'darwin', 'x64')?.name, 'Wired-Music-mac-x64.dmg');
  assert.equal(
    selectReleaseAsset(
      [{ name: 'Wired-Music-universal.dmg', browser_download_url: 'https://example.com/u.dmg' }],
      'darwin',
      'arm64'
    )?.name,
    'Wired-Music-universal.dmg'
  );
  assert.equal(selectReleaseAsset(sampleAssets, 'win32', 'x64')?.name, 'Wired-Music-Setup.exe');
  assert.equal(selectReleaseAsset([], 'darwin', 'arm64'), null);

  assert.equal(isReleaseTagForPlatform('v4.1.1-mac', 'win32'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-macos', 'win32'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-darwin', 'win32'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-mac', 'darwin'), true);
  assert.equal(isReleaseTagForPlatform('v4.1.1-android', 'win32'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-android', 'darwin'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-win', 'darwin'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-windows', 'darwin'), false);
  assert.equal(isReleaseTagForPlatform('v4.1.1-win', 'win32'), true);
  assert.equal(isReleaseTagForPlatform('v4.2.0', 'win32'), true);
  assert.equal(isReleaseTagForPlatform('v4.2.0', 'darwin'), true);

  const macOnlyReleases = [
    {
      tag_name: 'v4.1.1-mac',
      draft: false,
      prerelease: false,
      assets: [
        { name: 'Wired-Music-mac-arm64.dmg', browser_download_url: 'https://example.com/411-arm64.dmg' },
        { name: 'Wired-Music-mac-x64.dmg', browser_download_url: 'https://example.com/411-x64.dmg' },
      ],
    },
    {
      tag_name: 'v4.1.0',
      draft: false,
      prerelease: false,
      assets: [
        { name: 'Wired-Music-Setup.exe', browser_download_url: 'https://example.com/410.exe' },
        { name: 'Wired-Music-mac-arm64.dmg', browser_download_url: 'https://example.com/410-arm64.dmg' },
      ],
    },
  ];
  assert.equal(selectLatestReleaseForPlatform(macOnlyReleases, 'win32', 'x64')?.version, '4.1.0');
  assert.equal(selectLatestReleaseForPlatform(macOnlyReleases, 'win32', 'x64')?.asset.name, 'Wired-Music-Setup.exe');
  assert.equal(selectLatestReleaseForPlatform(macOnlyReleases, 'darwin', 'arm64')?.version, '4.1.1-mac');
  assert.equal(selectLatestReleaseForPlatform(macOnlyReleases, 'darwin', 'x64')?.version, '4.1.1-mac');

  const mixedReleases = [
    {
      tag_name: 'v4.1.3-mac',
      draft: true,
      prerelease: false,
      assets: [{ name: 'Wired-Music-mac-arm64.dmg', browser_download_url: 'https://example.com/draft.dmg' }],
    },
    {
      tag_name: 'v4.1.3',
      draft: false,
      prerelease: true,
      assets: [{ name: 'Wired-Music-Setup.exe', browser_download_url: 'https://example.com/pre.exe' }],
    },
    {
      tag_name: 'v4.1.2-win',
      draft: false,
      prerelease: false,
      assets: [{ name: 'Wired-Music-Setup.exe', browser_download_url: 'https://example.com/412.exe' }],
    },
    {
      tag_name: 'v4.1.1-mac',
      draft: false,
      prerelease: false,
      assets: [
        { name: 'Wired-Music-mac-arm64.dmg', browser_download_url: 'https://example.com/411-arm64.dmg' },
        // Even if a -mac tag mistakenly includes an .exe, Windows must skip it.
        { name: 'Wired-Music-Setup.exe', browser_download_url: 'https://example.com/wrong.exe' },
      ],
    },
    ...macOnlyReleases.slice(1),
  ];
  assert.equal(selectLatestReleaseForPlatform(mixedReleases, 'win32', 'x64')?.version, '4.1.2-win');
  assert.equal(selectLatestReleaseForPlatform(mixedReleases, 'darwin', 'arm64')?.version, '4.1.1-mac');
  assert.equal(
    selectLatestReleaseForPlatform(
      [{ tag_name: 'v4.1.1-mac', draft: false, prerelease: false, assets: [{ name: 'Wired-Music-Setup.exe' }] }],
      'win32',
      'x64'
    ),
    null
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wm-ci-unit-'));
  try {
    const validExe = path.join(tmpDir, 'test.exe');
    const exeBuf = Buffer.alloc(1024 * 1024 + 64, 0);
    exeBuf[0] = 0x4d;
    exeBuf[1] = 0x5a;
    fs.writeFileSync(validExe, exeBuf);
    assert.equal(isValidInstallerFile(validExe, 'win32'), true);

    const badExe = path.join(tmpDir, 'bad.exe');
    fs.writeFileSync(badExe, Buffer.alloc(1024 * 1024 + 64, 0x20));
    assert.equal(isValidInstallerFile(badExe, 'win32'), false);

    const validDmg = path.join(tmpDir, 'Wired-Music-mac-arm64.dmg');
    fs.writeFileSync(validDmg, Buffer.alloc(5 * 1024 * 1024 + 64, 0));
    assert.equal(isValidInstallerFile(validDmg, 'darwin'), true);

    const tinyDmg = path.join(tmpDir, 'tiny.dmg');
    fs.writeFileSync(tinyDmg, Buffer.alloc(1024, 0));
    assert.equal(isValidInstallerFile(tinyDmg, 'darwin'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  assert.deepEqual(acceleratorDisplayParts('CommandOrControl+Shift+M', 'darwin'), ['Cmd', 'Shift', 'M']);
  assert.deepEqual(acceleratorDisplayParts('Shift+Alt+Space', 'darwin'), ['Option', 'Shift', 'Space']);
  assert.deepEqual(acceleratorDisplayParts('CommandOrControl+Shift+M', 'win32'), ['Ctrl', 'Shift', 'M']);
  assert.deepEqual(acceleratorDisplayParts('Shift+Alt+Space', 'win32'), ['Alt', 'Shift', 'Space']);

  assert.equal(
    acceleratorFromKeyboardEvent({ key: 'm', metaKey: true, shiftKey: true, altKey: false, ctrlKey: false }, 'darwin'),
    'CommandOrControl+Shift+M'
  );
  assert.equal(
    acceleratorFromKeyboardEvent({ key: 'm', metaKey: false, shiftKey: true, altKey: false, ctrlKey: true }, 'win32'),
    'CommandOrControl+Shift+M'
  );

  assert.equal(validateGlobalAccelerator('Command+Q', 'darwin').ok, false);
  assert.equal(validateGlobalAccelerator('Command+W', 'darwin').ok, false);
  assert.equal(validateGlobalAccelerator('Command+Space', 'darwin').ok, false);
  assert.equal(validateGlobalAccelerator('CommandOrControl+Shift+M', 'darwin').ok, true);

  const parsedLink = parseWiredLink('wiredmusic://watch/dQw4w9WgXcQ');
  assert.ok(parsedLink, 'parseWiredLink should parse valid track link');
  assert.equal(parsedLink.videoId, 'dQw4w9WgXcQ');

  const lrc = parseLrc('[00:01.00]Hello world\n[00:05.50]Wired Music');
  assert.ok(Array.isArray(lrc) && lrc.length >= 2, 'parseLrc should parse synced LRC lines');

  console.log('[CI] Unit tests passed.');
}

function loadLogoDataUrl() {
  try {
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'logo.png'));
    return `data:image/png;base64,${buf.toString('base64')}`;
  } catch (_e) {
    return '';
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForSelector(wc, selector, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await wc.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (found) return;
    await wait(120);
  }
  throw new Error(`Timed out waiting for selector: ${selector}`);
}

async function saveScreenshot(win, filename, { requireNonBlack = false } = {}) {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const img = await win.webContents.capturePage();
  const outPath = path.join(ARTIFACTS_DIR, filename);
  fs.writeFileSync(outPath, img.toPNG());
  console.log(`[CI] Saved screenshot: ${outPath}`);
  if (requireNonBlack) {
    const size = img.getSize();
    const bmp = img.toBitmap();
    let nonBlackPixels = 0;
    for (let i = 0; i < bmp.length; i += 64) {
      if (bmp[i] > 8 || bmp[i + 1] > 8 || bmp[i + 2] > 8) {
        nonBlackPixels++;
      }
    }
    console.log(`::notice::${filename} size=${size.width}x${size.height} nonBlackSampled=${nonBlackPixels}`);
    assert.ok(nonBlackPixels > 50, `Expected non-black rendered frame for ${filename}, got ${nonBlackPixels} sampled non-black pixels`);
  }
}

async function runElectronUiTest() {
  console.log(
    `[CI] Running Electron UI verification (host=${process.platform}, effective=${EFFECTIVE_PLATFORM})...`
  );

  const activeTheme = BUILTIN_THEMES[0];
  const logoDataUrl = loadLogoDataUrl();
  const resolvedBinds = resolveShortcutBinds({});
  const shortcutRows = [
    { id: 'prev', label: 'Previous track', accelerator: resolvedBinds.prev, defaultAccelerator: 'Shift+Alt+Left', source: 'default' },
    { id: 'next', label: 'Next track', accelerator: resolvedBinds.next, defaultAccelerator: 'Shift+Alt+Right', source: 'default' },
    { id: 'togglePlay', label: 'Play / pause', accelerator: resolvedBinds.togglePlay, defaultAccelerator: 'Shift+Alt+Space', source: 'default' },
    { id: 'toggleMiniPlayer', label: 'Toggle Mini Player', accelerator: resolvedBinds.toggleMiniPlayer, defaultAccelerator: 'CommandOrControl+Shift+M', source: 'default' },
    { id: 'toggleSettings', label: 'Toggle Settings', accelerator: resolvedBinds.toggleSettings, defaultAccelerator: 'CommandOrControl+Shift+T', source: 'default' },
  ];

  const stubUpdater = {
    currentVersion: pkg.version,
    status: 'up-to-date',
    latestVersion: pkg.version,
    releaseName: '',
    releaseNotes: '',
    releaseUrl: 'https://github.com/Wired-Lain/Wired-Music/releases',
    downloadUrl: '',
    assetName: '',
    assetSize: 0,
    downloadProgress: 0,
    downloadedPath: '',
    lastCheckedAt: Date.now(),
    error: '',
  };

  ipcMain.on('adblock:get-script', (e) => {
    e.returnValue = '';
  });
  ipcMain.on('rpc:get-bridge-script', (e) => {
    e.returnValue = '';
  });
  ipcMain.handle('branding:get', () => ({
    appName: 'Wired Music',
    logoDataUrl,
    version: pkg.version,
    platform: EFFECTIVE_PLATFORM,
  }));
  ipcMain.handle('window:get-state', () => ({
    isMaximized: false,
    isFullScreen: false,
    canGoBack: true,
    canGoForward: false,
    version: pkg.version,
    platform: EFFECTIVE_PLATFORM,
  }));
  ipcMain.handle('themes:get-state', () => ({
    activeThemeId: activeTheme.id,
    activeTheme,
    builtInThemes: BUILTIN_THEMES,
    customThemes: [],
    globalEffects: { ...DEFAULT_GLOBAL_EFFECTS },
  }));
  ipcMain.handle('rpc:get-status', () => ({
    enabled: true,
    clientId: '',
    state: 'connected',
    username: 'CI Tester',
    lastError: '',
    currentTrack: null,
  }));
  ipcMain.handle('updater:get-status', () => stubUpdater);
  ipcMain.handle('updater:check', () => stubUpdater);
  ipcMain.handle('lyrics:get-config', () => ({
    enabled: true,
    providers: ['better-lyrics', 'unison', 'lrclib', 'yt-captions'],
    highlightStyle: 'word',
  }));
  ipcMain.handle('shared-links:get-config', () => ({
    openMode: 'ask',
    replaceShareLinks: true,
  }));
  ipcMain.handle('shortcuts:get-state', () => ({
    enabled: true,
    rows: shortcutRows,
  }));
  ipcMain.handle('shortcuts:set-capturing', () => true);
  ipcMain.handle('cast:get-state', () => ({
    state: 'idle',
    scanning: false,
    devices: [],
    activeDevice: null,
    currentTrack: null,
    isPlaying: false,
    volume: 60,
    muted: false,
    lastError: '',
  }));
  ipcMain.handle('changelog:get-latest', () => null);
  ipcMain.handle('changelog:get-pending', () => ({ shouldShow: false }));
  ipcMain.handle('changelog:check-startup', () => ({ shouldShow: false }));
  ipcMain.handle('mini-player:get-open-state', () => false);
  ipcMain.handle('mini-player:get-state', () => ({
    logoDataUrl,
    theme: activeTheme,
    pinned: true,
    mode: 'compact',
    castState: { state: 'idle', activeDevice: null },
    track: {
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      album: 'After Hours',
      thumbnail: logoDataUrl,
      isPlaying: true,
      currentTime: 64,
      duration: 200,
      volume: 82,
      muted: false,
      shuffle: false,
      repeatMode: 'NONE',
      liked: true,
    },
  }));
  ipcMain.handle('window:minimize', () => true);
  ipcMain.handle('window:maximize-toggle', () => false);
  ipcMain.handle('window:close', () => true);
  ipcMain.handle('window:go-back', () => true);

  const mockHtmlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wm-ci-html-'));
  const mockHtmlPath = path.join(mockHtmlDir, 'index.html');
  fs.writeFileSync(
    mockHtmlPath,
    `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Wired Music</title></head>
<body style="margin:0;background:${activeTheme.colors.bg};color:${activeTheme.colors.text};font-family:system-ui,-apple-system,sans-serif;">
  <div style="padding:72px 32px 24px;">
    <h1 style="margin:0 0 8px;font-size:24px;">Wired Music CI Verification</h1>
    <p style="margin:0;opacity:0.75;">Platform: ${EFFECTIVE_PLATFORM} • Version: v${pkg.version}</p>
  </div>
</body>
</html>`,
    'utf8'
  );

  const winOpts = {
    width: 1280,
    height: 820,
    show: true,
    backgroundColor: activeTheme.colors.bg,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, '..', 'preload.js'),
      paintWhenInitiallyHidden: true,
    },
  };
  if (process.platform === 'darwin') {
    winOpts.titleBarStyle = 'hiddenInset';
    winOpts.trafficLightPosition = { x: 12, y: 12 };
  } else {
    winOpts.frame = false;
  }

  const win = new BrowserWindow(winOpts);
  const errors = [];
  win.webContents.on('console-message', (event) => {
    const level = event && typeof event === 'object' ? event.level : 0;
    const message = event && typeof event === 'object' ? String(event.message || '') : '';
    if (level >= 3 && !message.includes('ERR_FILE_NOT_FOUND')) {
      errors.push(`renderer console error: ${message}`);
    }
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    errors.push(`render-process-gone: ${details.reason}`);
  });

  await win.loadFile(mockHtmlPath);
  await win.webContents.insertCSS(getBrandingAndStudioCSS());
  await win.webContents.insertCSS(generateThemeCSS(activeTheme, DEFAULT_GLOBAL_EFFECTS));
  await waitForSelector(win.webContents, '#wm-titlebar');
  await wait(450);

  const tbReport = await win.webContents.executeJavaScript(`(() => {
    const bar = document.getElementById('wm-titlebar');
    const back = document.getElementById('wm-tb-back');
    const min = document.getElementById('wm-tb-min');
    const max = document.getElementById('wm-tb-max');
    const close = document.getElementById('wm-tb-close');
    const divider = bar.querySelector('.wm-tb-divider');
    return {
      isDarwinClass: document.documentElement.classList.contains('wm-platform-darwin'),
      barHeight: bar.getBoundingClientRect().height,
      paddingLeft: parseFloat(getComputedStyle(bar).paddingLeft),
      backLeft: back ? back.getBoundingClientRect().left : -1,
      minDisplay: min ? getComputedStyle(min).display : 'missing',
      maxDisplay: max ? getComputedStyle(max).display : 'missing',
      closeDisplay: close ? getComputedStyle(close).display : 'missing',
      dividerDisplay: divider ? getComputedStyle(divider).display : 'missing',
    };
  })()`);
  console.log('[CI] Title bar report:', JSON.stringify(tbReport));

  assert.ok(tbReport.barHeight >= 36, `Expected title bar height >= 36, got ${tbReport.barHeight}`);
  if (IS_DARWIN_EFFECTIVE) {
    assert.equal(tbReport.isDarwinClass, true, 'Expected wm-platform-darwin class on <html>');
    assert.ok(tbReport.paddingLeft >= 72, `Expected macOS padding-left >= 72, got ${tbReport.paddingLeft}`);
    assert.ok(tbReport.backLeft >= 70, `Expected Back button left >= 70 to clear traffic lights, got ${tbReport.backLeft}`);
    assert.equal(tbReport.minDisplay, 'none', 'Expected #wm-tb-min hidden on macOS');
    assert.equal(tbReport.maxDisplay, 'none', 'Expected #wm-tb-max hidden on macOS');
    assert.equal(tbReport.closeDisplay, 'none', 'Expected #wm-tb-close hidden on macOS');
    assert.equal(tbReport.dividerDisplay, 'none', 'Expected .wm-tb-divider hidden on macOS');
  } else {
    assert.equal(tbReport.isDarwinClass, false, 'Did not expect wm-platform-darwin class on Windows');
    assert.notEqual(tbReport.minDisplay, 'none', 'Expected #wm-tb-min visible on Windows');
    assert.notEqual(tbReport.maxDisplay, 'none', 'Expected #wm-tb-max visible on Windows');
    assert.notEqual(tbReport.closeDisplay, 'none', 'Expected #wm-tb-close visible on Windows');
  }

  await saveScreenshot(win, 'macos-main.png', { requireNonBlack: true });

  await win.webContents.executeJavaScript(`document.getElementById('wm-tb-settings').click()`);
  await waitForSelector(win.webContents, '.wm-studio-modal');
  await wait(250);

  const settingsFooter = await win.webContents.executeJavaScript(`(() => {
    const metaSpan = document.querySelector('.wm-sidebar-meta span');
    const hint = document.querySelector('.wm-footer-hint');
    return {
      platformLabel: metaSpan ? metaSpan.textContent.trim() : '',
      footerHint: hint ? hint.textContent.trim() : '',
    };
  })()`);
  console.log('[CI] Settings footer:', JSON.stringify(settingsFooter));

  const expectedLabel = IS_DARWIN_EFFECTIVE ? 'macOS Desktop' : 'Windows Desktop';
  const expectedHintToken = IS_DARWIN_EFFECTIVE ? 'Cmd + Shift + T' : 'Ctrl + Shift + T';
  assert.equal(settingsFooter.platformLabel, expectedLabel);
  assert.ok(
    settingsFooter.footerHint.includes(expectedHintToken),
    `Expected footer hint to include "${expectedHintToken}", got "${settingsFooter.footerHint}"`
  );

  await win.webContents.executeJavaScript(`(() => {
    const btn = document.querySelector('.wm-tab-btn[data-tab="shortcuts"]');
    if (btn) btn.click();
  })()`);
  await waitForSelector(win.webContents, '.wm-shortcut-keys kbd, kbd');
  await wait(300);

  const kbdTexts = await win.webContents.executeJavaScript(
    `Array.from(document.querySelectorAll('.wm-studio-modal kbd')).map(el => el.textContent.trim())`
  );
  console.log('[CI] Shortcuts kbd labels:', JSON.stringify(kbdTexts));

  if (IS_DARWIN_EFFECTIVE) {
    assert.ok(kbdTexts.includes('Cmd'), `Expected Cmd keycap on macOS, got ${JSON.stringify(kbdTexts)}`);
    assert.ok(kbdTexts.includes('Option'), `Expected Option keycap on macOS, got ${JSON.stringify(kbdTexts)}`);
  } else {
    assert.ok(kbdTexts.includes('Ctrl'), `Expected Ctrl keycap on Windows, got ${JSON.stringify(kbdTexts)}`);
    assert.ok(kbdTexts.includes('Alt'), `Expected Alt keycap on Windows, got ${JSON.stringify(kbdTexts)}`);
  }

  await saveScreenshot(win, 'macos-settings.png');

  const miniWin = new BrowserWindow({
    width: 448,
    height: 168,
    frame: false,
    transparent: true,
    show: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, '..', 'src', 'miniPlayerPreload.js'),
      paintWhenInitiallyHidden: true,
    },
  });
  win.destroy();

  miniWin.webContents.on('console-message', (event) => {
    const level = event && typeof event === 'object' ? event.level : 0;
    const message = event && typeof event === 'object' ? String(event.message || '') : '';
    if (level >= 3) errors.push(`mini player console error: ${message}`);
  });
  await miniWin.loadFile(path.join(__dirname, '..', 'src', 'miniPlayer.html'));
  await wait(500);
  await saveScreenshot(miniWin, 'macos-mini-player.png');
  miniWin.destroy();

  fs.rmSync(mockHtmlDir, { recursive: true, force: true });

  if (errors.length > 0) {
    throw new Error(`Console/renderer errors detected:\n${errors.join('\n')}`);
  }
  console.log(`[CI] All checks passed for ${EFFECTIVE_PLATFORM}!`);
}

if (process.platform !== 'darwin') {
  app.disableHardwareAcceleration();
} else {
  app.commandLine.appendSwitch('disable-features', 'MacWebContentsOcclusion');
}
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  try {
    runUnitTests();
    await runElectronUiTest();
    clearTimeout(watchdog);
    app.exit(0);
  } catch (err) {
    clearTimeout(watchdog);
    const msg = err && err.message ? String(err.message).replace(/\r?\n/g, ' ') : String(err);
    console.log(`::error::${msg}`);
    console.error('[CI] FAILED:', err && err.stack ? err.stack : err);
    app.exit(1);
  }
});
