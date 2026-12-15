const { ipcRenderer, webFrame } = require('electron');

if (!window.__WIRED_MUSIC_INITIALIZED__) {
  window.__WIRED_MUSIC_INITIALIZED__ = true;

  try {
    const adblockScript = ipcRenderer.sendSync('adblock:get-script');
    if (adblockScript) {
      webFrame.executeJavaScript(adblockScript).catch(() => {});
    }
  } catch (err) {
    console.error('Wired Music adblock init error:', err);
  }

  try {
    const bridgeScript = ipcRenderer.sendSync('rpc:get-bridge-script');
    if (bridgeScript) {
      webFrame.executeJavaScript(bridgeScript).catch(() => {});
    }
  } catch (err) {
    console.error('Wired Music track bridge init error:', err);
  }

  let branding = { appName: 'Wired Music', logoDataUrl: '' };
  let themeState = {
    activeThemeId: 'wired-neon',
    activeTheme: null,
    builtInThemes: [],
    customThemes: [],
  };

  let studioOpen = false;
  let activeTab = 'browse'; // 'browse' | 'editor' | 'rpc' | 'updates'
  let editorDraft = null;
  let editorIsEditingExisting = false;
  let rpcState = {
    enabled: true,
    clientId: '',
    state: 'connecting',
    username: '',
    lastError: '',
    currentTrack: null,
  };
  let rpcDraftClientId = null;
  let updaterState = {
    currentVersion: '3.0.0',
    status: 'idle',
    latestVersion: '',
    releaseName: '',
    releaseNotes: '',
    releaseUrl: 'https://github.com/Wired-Lain/Wired-Music/releases',
    downloadUrl: '',
    assetName: '',
    assetSize: 0,
    downloadProgress: 0,
    downloadedPath: '',
    lastCheckedAt: null,
    error: '',
  };
  let previewTimer = null;
  let toastTimer = null;

  const COLOR_FIELDS = [
    { key: 'bg', label: 'Background' },
    { key: 'surface', label: 'Surface / Sidebar' },
    { key: 'surfaceHover', label: 'Hover / Chips' },
    { key: 'playerBar', label: 'Player & Nav Bar' },
    { key: 'accent', label: 'Primary Accent' },
    { key: 'accentSecondary', label: 'Secondary Accent' },
    { key: 'text', label: 'Primary Text' },
    { key: 'textMuted', label: 'Muted Text' },
  ];

  // --- Safe DOM Helper (Zero innerHTML to satisfy YouTube Music Trusted Types) ---
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === 'className') {
        node.className = v;
      } else if (k === 'textContent') {
        node.textContent = v;
      } else if (k === 'style' && typeof v === 'object') {
        Object.assign(node.style, v);
      } else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === 'disabled' || k === 'checked' || k === 'hidden' || k === 'readOnly' || k === 'selected') {
        node[k] = Boolean(v);
      } else if (k in node && (k === 'value' || k === 'type' || k === 'placeholder' || k === 'min' || k === 'max' || k === 'step' || k === 'title' || k === 'alt' || k === 'src')) {
        node[k] = v;
      } else {
        node.setAttribute(k, String(v));
      }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  function createPaletteSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    const path = document.createElementNS(ns, 'path');
    path.setAttribute(
      'd',
      'M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z'
    );
    svg.appendChild(path);

    const dots = [
      ['13.5', '6.5'],
      ['17.5', '10.5'],
      ['8.5', '7.5'],
      ['6.5', '12.5'],
    ];
    for (const [cx, cy] of dots) {
      const circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
      circle.setAttribute('r', '0.8');
      circle.setAttribute('fill', 'currentColor');
      svg.appendChild(circle);
    }
    return svg;
  }

  function createSettingsSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '3');
    svg.appendChild(circle);

    const path = document.createElementNS(ns, 'path');
    path.setAttribute(
      'd',
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
    );
    svg.appendChild(path);
    return svg;
  }

  function createSlidersSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const d of [
      'M4 21v-7',
      'M4 10V3',
      'M12 21v-9',
      'M12 8V3',
      'M20 21v-5',
      'M20 12V3',
      'M1 14h6',
      'M9 8h6',
      'M17 16h6',
    ]) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function createDiscordSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M18 8a3 3 0 0 0-3-3H9a3 3 0 0 0-3 3v8l3-2h6l3 2V8z');
    svg.appendChild(p1);
    const c1 = document.createElementNS(ns, 'circle');
    c1.setAttribute('cx', '9.5');
    c1.setAttribute('cy', '10.5');
    c1.setAttribute('r', '1');
    c1.setAttribute('fill', 'currentColor');
    svg.appendChild(c1);
    const c2 = document.createElementNS(ns, 'circle');
    c2.setAttribute('cx', '14.5');
    c2.setAttribute('cy', '10.5');
    c2.setAttribute('r', '1');
    c2.setAttribute('fill', 'currentColor');
    svg.appendChild(c2);
    return svg;
  }

  function createUpdateSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const d of [
      'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
      'M7 10l5 5 5-5',
      'M12 15V3',
    ]) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function createCastSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const d of [
      'M2 16.1A5 5 0 0 1 5.9 20',
      'M2 12.05A9 9 0 0 1 9.95 20',
      'M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6',
    ]) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', '2');
    line.setAttribute('y1', '20');
    line.setAttribute('x2', '2.01');
    line.setAttribute('y2', '20');
    svg.appendChild(line);
    return svg;
  }

  function cloneTheme(theme) {
    return JSON.parse(JSON.stringify(theme));
  }

  function getActiveThemeObj() {
    const all = [
      ...(themeState.builtInThemes || []),
      ...(themeState.customThemes || []),
    ];
    return (
      all.find((t) => t.id === themeState.activeThemeId) ||
      themeState.activeTheme ||
      all[0]
    );
  }

  function showToast(message) {
    let toast = document.getElementById('wm-toast-banner');
    if (!toast) {
      toast = el('div', { id: 'wm-toast-banner', className: 'wm-toast' });
      document.documentElement.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('wm-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('wm-show');
    }, 2400);
  }

  // --- Wired Music Branding (Logo + Favicon) ---
  function applyFavicon() {
    if (!branding.logoDataUrl || !document.head) return;
    const existing = document.querySelectorAll('link[rel*="icon"]');
    existing.forEach((link) => {
      if (link.href !== branding.logoDataUrl) {
        link.href = branding.logoDataUrl;
      }
    });
    if (existing.length === 0) {
      document.head.appendChild(
        el('link', { rel: 'icon', type: 'image/png', href: branding.logoDataUrl })
      );
    }
  }

  function injectWiredLogo() {
    const anchors = document.querySelectorAll(
      'ytmusic-logo a.yt-simple-endpoint, ytmusic-nav-bar .left-content a[href="/"]'
    );
    anchors.forEach((anchor) => {
      if (anchor.querySelector('.wm-brand-logo')) return;
      anchor.setAttribute('aria-label', 'Wired Music Home');
      anchor.setAttribute('title', 'Wired Music');

      const brandWrap = el('span', { className: 'wm-brand-logo' }, [
        branding.logoDataUrl
          ? el('img', {
              className: 'wm-brand-icon',
              src: branding.logoDataUrl,
              alt: 'Wired Music',
            })
          : null,
        el('span', { className: 'wm-brand-text', textContent: 'Wired Music' }),
      ]);
      anchor.appendChild(brandWrap);
    });
  }

  let miniPlayerOpen = false;

  function createMiniPlayerSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    const outer = document.createElementNS(ns, 'rect');
    outer.setAttribute('x', '2');
    outer.setAttribute('y', '4');
    outer.setAttribute('width', '20');
    outer.setAttribute('height', '15');
    outer.setAttribute('rx', '2.5');
    svg.appendChild(outer);

    const inner = document.createElementNS(ns, 'rect');
    inner.setAttribute('x', '11');
    inner.setAttribute('y', '10');
    inner.setAttribute('width', '8.5');
    inner.setAttribute('height', '6.5');
    inner.setAttribute('rx', '1.4');
    inner.setAttribute('fill', 'currentColor');
    svg.appendChild(inner);

    return svg;
  }

  function syncMiniPlayerButtonState() {
    document.querySelectorAll('.wm-mini-player-btn').forEach((btn) => {
      btn.classList.toggle('wm-active', miniPlayerOpen);
      btn.title = miniPlayerOpen
        ? 'Close Mini Player (Ctrl+Shift+M)'
        : 'Open Mini Player (Ctrl+Shift+M)';
    });
  }

  function isElementVisible(node) {
    if (!node || !node.isConnected) return false;
    const style = window.getComputedStyle(node);
    if (
      !style ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0'
    ) {
      return false;
    }
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function unwrapBarControl(bar, node) {
    if (!node || !bar.contains(node)) return null;
    const wrapper = node.closest(
      'ytmusic-menu-renderer, yt-icon-button, tp-yt-paper-icon-button, yt-button-shape'
    );
    if (wrapper && bar.contains(wrapper) && wrapper.parentElement) {
      return wrapper;
    }
    return node.parentElement ? node : null;
  }

  function findPlayerExpandWrapper(bar) {
    const selectors = [
      '.toggle-player-page-button',
      '[class*="toggle-player-page"]',
      '[class*="toggle-player"]',
      'button[aria-label*="player page" i]',
      'button[aria-label*="Open player" i]',
      'button[aria-label*="Close player" i]',
      'tp-yt-paper-icon-button[aria-label*="player" i]',
      '[title*="player page" i]',
      '[title*="Open player" i]',
      '[title*="Close player" i]',
    ];
    for (const sel of selectors) {
      const candidates = bar.querySelectorAll(sel);
      for (const candidate of candidates) {
        if (!isElementVisible(candidate)) continue;
        const wrapped = unwrapBarControl(bar, candidate);
        if (wrapped && isElementVisible(wrapped)) return wrapped;
      }
    }
    return null;
  }

  function findRightSideAnchorForABLayout(bar) {
    const barRect = bar.getBoundingClientRect();
    const rightHalfX = barRect.left + barRect.width * 0.52;

    // Check 1: Far-right three-dot Action menu on 2026 A/B layout
    const menuCandidates = bar.querySelectorAll(
      'ytmusic-menu-renderer, button[aria-label*="Action menu" i], button[aria-label*="More actions" i]'
    );
    for (const candidate of menuCandidates) {
      if (!isElementVisible(candidate)) continue;
      const rect = candidate.getBoundingClientRect();
      if (rect.left < rightHalfX) continue;
      const wrapper = unwrapBarControl(bar, candidate);
      if (wrapper && wrapper.parentElement && bar.contains(wrapper.parentElement) && isElementVisible(wrapper.parentElement)) {
        return { parent: wrapper.parentElement, before: wrapper };
      }
    }

    // Check 2: Visible Volume / Mute / Captions control on the right half
    const ctrlCandidates = bar.querySelectorAll(
      '.volume, tp-yt-paper-icon-button[aria-label*="Mute" i], button[aria-label*="Mute" i], button[aria-label*="Volume" i], button[aria-label*="caption" i], button[aria-label*="subtitle" i]'
    );
    let rightmostWrapper = null;
    let rightmostX = -1;
    for (const candidate of ctrlCandidates) {
      if (!isElementVisible(candidate)) continue;
      const rect = candidate.getBoundingClientRect();
      if (rect.left < rightHalfX) continue;
      const wrapper = unwrapBarControl(bar, candidate);
      if (wrapper && wrapper.parentElement && bar.contains(wrapper.parentElement) && rect.right >= rightmostX) {
        rightmostX = rect.right;
        rightmostWrapper = wrapper;
      }
    }
    if (rightmostWrapper) {
      return { parent: rightmostWrapper.parentElement, after: rightmostWrapper };
    }

    // Check 3: Visible right-controls container or rightmost visible direct child container
    for (const sel of ['.right-controls-buttons', '.right-controls']) {
      for (const node of bar.querySelectorAll(sel)) {
        if (isElementVisible(node)) {
          return { parent: node };
        }
      }
    }
    let fallbackChild = null;
    let maxRight = -1;
    for (const child of bar.children) {
      if (!isElementVisible(child)) continue;
      const r = child.getBoundingClientRect();
      if (r.right >= maxRight) {
        maxRight = r.right;
        fallbackChild = child;
      }
    }
    return fallbackChild ? { parent: fallbackChild } : null;
  }

  function createMiniPlayerButton() {
    return el(
      'div',
      {
        role: 'button',
        tabindex: '0',
        className: `wm-mini-player-btn${miniPlayerOpen ? ' wm-active' : ''}`,
        title: 'Open Mini Player (Ctrl+Shift+M)',
        'aria-label': 'Toggle Wired Music Mini Player',
        onClick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          ipcRenderer.invoke('mini-player:toggle').catch(() => {});
        },
        onKeydown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            ipcRenderer.invoke('mini-player:toggle').catch(() => {});
          }
        },
      },
      [createMiniPlayerSvg()]
    );
  }

  function injectMiniPlayerButton() {
    const firstBtn = document.querySelector('.wm-mini-player-btn');
    if (firstBtn && firstBtn.offsetWidth > 0 && firstBtn.offsetHeight > 0) {
      syncMiniPlayerButtonState();
      return;
    }

    const bar = document.querySelector('ytmusic-player-bar');
    if (!bar || !isElementVisible(bar)) {
      document.querySelectorAll('.wm-mini-player-btn.wm-mini-floating').forEach((n) => n.remove());
      return;
    }

    const existingList = Array.from(document.querySelectorAll('.wm-mini-player-btn'));
    if (existingList.length > 0) {
      existingList.forEach((n) => n.remove());
    }

    const btn = createMiniPlayerButton();
    const expandWrapper = findPlayerExpandWrapper(bar);

    if (expandWrapper && expandWrapper.parentElement) {
      expandWrapper.parentElement.insertBefore(btn, expandWrapper);
    } else {
      const anchor = findRightSideAnchorForABLayout(bar);
      if (anchor && anchor.parent) {
        if (anchor.before && anchor.before.parentElement === anchor.parent) {
          anchor.parent.insertBefore(btn, anchor.before);
        } else if (anchor.after && anchor.after.parentElement === anchor.parent) {
          anchor.parent.insertBefore(btn, anchor.after.nextSibling);
        } else {
          anchor.parent.appendChild(btn);
        }
      }
    }

    if (!isElementVisible(btn)) {
      btn.remove();
      const barRect = bar.getBoundingClientRect();
      btn.classList.add('wm-mini-floating');
      Object.assign(btn.style, {
        position: 'fixed',
        right: '56px',
        bottom: `${Math.max(12, Math.round(window.innerHeight - barRect.bottom + (barRect.height - 36) / 2))}px`,
        zIndex: '220',
      });
      document.documentElement.appendChild(btn);
    }

    syncMiniPlayerButtonState();
  }

  let dismissedUpdateVersion = '';
  let popupHiddenForDownload = false;

  function getDismissedUpdateVersion() {
    try {
      return localStorage.getItem('wm_dismissed_update_version') || dismissedUpdateVersion;
    } catch (_e) {
      return dismissedUpdateVersion;
    }
  }

  function dismissUpdateVersion(ver) {
    dismissedUpdateVersion = ver || '';
    try {
      if (ver) {
        localStorage.setItem('wm_dismissed_update_version', ver);
      }
    } catch (_e) {}
    renderUpdatePopup();
  }

  function renderUpdatePopup() {
    let root = document.getElementById('wm-update-popup-root');
    const ver = updaterState && updaterState.latestVersion ? String(updaterState.latestVersion) : '';
    const status = updaterState && updaterState.status ? updaterState.status : 'idle';

    const shouldShowAvailable = status === 'available' && ver && getDismissedUpdateVersion() !== ver;
    const shouldShowDownloading = status === 'downloading' && ver && !popupHiddenForDownload;
    const shouldShowReady = status === 'ready' && ver && getDismissedUpdateVersion() !== ver;

    if (studioOpen || !ver || (!shouldShowAvailable && !shouldShowDownloading && !shouldShowReady)) {
      if (root) root.remove();
      return;
    }

    if (!root) {
      root = el('div', { id: 'wm-update-popup-root' });
      document.documentElement.appendChild(root);
    }
    while (root.firstChild) {
      root.removeChild(root.firstChild);
    }

    let titleText = 'New Update Available';
    let msgText = `Wired Music v${ver} is out! Would you like to update now?`;
    let progressNode = null;
    let actionButtons = [];
    let onDismiss = () => dismissUpdateVersion(ver);

    if (shouldShowAvailable) {
      actionButtons = [
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn wm-update-popup-btn-primary',
          textContent: 'Update Now',
          onClick: () => {
            popupHiddenForDownload = false;
            ipcRenderer.invoke('updater:download').catch(() => {});
          },
        }),
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn',
          textContent: 'Not Now',
          onClick: onDismiss,
        }),
      ];
    } else if (shouldShowDownloading) {
      const pct = Math.max(
        0,
        Math.min(
          100,
          Math.round(updaterState.downloadProgress ?? updaterState.progress ?? 0)
        )
      );
      titleText = 'Downloading Update';
      msgText = `Downloading Wired Music v${ver}... ${pct}%`;
      onDismiss = () => {
        popupHiddenForDownload = true;
        renderUpdatePopup();
      };
      progressNode = el('div', { className: 'wm-update-progress-track' }, [
        el('div', {
          className: 'wm-update-progress-fill',
          style: { width: `${pct}%` },
        }),
      ]);
      actionButtons = [
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn wm-update-popup-btn-primary',
          textContent: 'Downloading...',
          disabled: true,
        }),
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn',
          textContent: 'Hide',
          onClick: onDismiss,
        }),
      ];
    } else if (shouldShowReady) {
      titleText = 'Update Ready';
      msgText = `Wired Music v${ver} is ready. Restart now to install?`;
      actionButtons = [
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn wm-update-popup-btn-primary',
          textContent: 'Restart & Install',
          onClick: () => {
            ipcRenderer.invoke('updater:install').catch(() => {});
          },
        }),
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn',
          textContent: 'Later',
          onClick: onDismiss,
        }),
      ];
    }

    const card = el('div', { className: 'wm-update-popup', role: 'dialog', 'aria-label': titleText }, [
      el('div', { className: 'wm-update-popup-header' }, [
        el('div', { className: 'wm-update-popup-title-wrap' }, [
          branding.logoDataUrl
            ? el('img', {
                className: 'wm-update-popup-logo',
                src: branding.logoDataUrl,
                alt: 'Wired Music',
              })
            : null,
          el('span', { className: 'wm-update-popup-title', textContent: titleText }),
          el('span', { className: 'wm-update-popup-version', textContent: `v${ver}` }),
        ]),
        el('button', {
          type: 'button',
          className: 'wm-update-popup-close',
          textContent: '×',
          title: 'Dismiss',
          'aria-label': 'Dismiss update notification',
          onClick: onDismiss,
        }),
      ]),
      el('p', { className: 'wm-update-popup-msg', textContent: msgText }),
      progressNode,
      el('div', { className: 'wm-update-popup-actions' }, actionButtons),
    ]);

    root.appendChild(card);
  }

  let settingsMenuOpen = false;

  function closeSettingsMenu() {
    settingsMenuOpen = false;
    const menuRoot = document.getElementById('wm-settings-menu-root');
    if (menuRoot) menuRoot.remove();
  }

  function renderSettingsMenu(anchorEl) {
    let menuRoot = document.getElementById('wm-settings-menu-root');
    if (!settingsMenuOpen) {
      if (menuRoot) menuRoot.remove();
      return;
    }

    const trigger = anchorEl || document.querySelector('.wm-theme-trigger-btn');
    if (!trigger) {
      closeSettingsMenu();
      return;
    }

    if (!menuRoot) {
      menuRoot = el('div', { id: 'wm-settings-menu-root' });
      document.documentElement.appendChild(menuRoot);
    }
    while (menuRoot.firstChild) {
      menuRoot.removeChild(menuRoot.firstChild);
    }

    const rect = trigger.getBoundingClientRect();
    const rightOffset = Math.max(12, Math.round(window.innerWidth - rect.right));
    const topOffset = Math.round(rect.bottom + 8);

    const rpcDotClass =
      rpcState.state === 'connected'
        ? 'wm-dot-connected'
        : rpcState.state === 'error'
          ? 'wm-dot-error'
          : 'wm-dot-idle';

    const updateBadge =
      updaterState.status === 'available' || updaterState.status === 'ready'
        ? el('span', {
            className: 'wm-settings-menu-badge',
            textContent: `v${updaterState.latestVersion}`,
          })
        : null;

    const makeMenuItem = (iconNode, titleText, descText, badgeNode, onSelect) =>
      el(
        'button',
        {
          type: 'button',
          className: 'wm-settings-menu-item',
          onClick: (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeSettingsMenu();
            onSelect();
          },
        },
        [
          el('span', { className: 'wm-settings-menu-icon' }, [iconNode]),
          el('span', { className: 'wm-settings-menu-copy' }, [
            el('span', { className: 'wm-settings-menu-title' }, [
              titleText,
              badgeNode,
            ]),
            el('span', { className: 'wm-settings-menu-desc', textContent: descText }),
          ]),
        ]
      );

    const dropdown = el(
      'div',
      {
        className: 'wm-settings-dropdown',
        role: 'menu',
        style: {
          top: `${topOffset}px`,
          right: `${rightOffset}px`,
        },
      },
      [
        makeMenuItem(
          createPaletteSvg(),
          'Themes',
          'Browse & switch color presets',
          null,
          () => {
            activeTab = 'browse';
            openStudio();
          }
        ),
        makeMenuItem(
          createSlidersSvg(),
          'Custom Theme Builder',
          'Colors, wallpapers, blur & custom CSS',
          null,
          () => {
            if (!editorDraft) {
              const base = getActiveThemeObj();
              const copy = cloneTheme(base);
              copy.id = `custom-${Date.now()}`;
              copy.builtin = false;
              copy.isNativeDefault = false;
              copy.name = `${base.name} Custom`;
              copy.description = `Customized from ${base.name}`;
              editorDraft = copy;
              editorIsEditingExisting = false;
            }
            activeTab = 'editor';
            openStudio();
          }
        ),
        makeMenuItem(
          createDiscordSvg(),
          'Discord RPC',
          'Rich Presence status & live track',
          el('span', { className: `wm-settings-status-dot ${rpcDotClass}` }),
          () => {
            activeTab = 'rpc';
            openStudio();
          }
        ),
        makeMenuItem(
          createMiniPlayerSvg(),
          'Mini Player',
          'Float compact player (Ctrl+Shift+M)',
          null,
          () => {
            ipcRenderer.invoke('mini-player:toggle').catch(() => {});
          }
        ),
        makeMenuItem(
          createUpdateSvg(),
          'Updates',
          'Check & install app updates',
          updateBadge,
          () => {
            activeTab = 'updates';
            openStudio();
          }
        ),
      ]
    );

    menuRoot.appendChild(dropdown);
  }

  async function toggleSettingsMenu(anchorEl) {
    if (settingsMenuOpen) {
      closeSettingsMenu();
      return;
    }
    settingsMenuOpen = true;
    renderSettingsMenu(anchorEl);
    try {
      const [nextRpc, nextUpdater] = await Promise.all([
        ipcRenderer.invoke('rpc:get-status').catch(() => null),
        ipcRenderer.invoke('updater:get-status').catch(() => null),
      ]);
      if (nextRpc) rpcState = nextRpc;
      if (nextUpdater) updaterState = nextUpdater;
      if (settingsMenuOpen) {
        renderSettingsMenu(anchorEl);
      }
    } catch (_e) {}
  }

  function injectThemeTriggerButton() {
    const rightContent = document.querySelector('ytmusic-nav-bar .right-content');
    if (!rightContent) return;
    if (!rightContent.querySelector('.wm-theme-trigger-btn')) {
      const btn = el(
        'div',
        {
          role: 'button',
          tabindex: '0',
          className: 'wm-theme-trigger-btn',
          title: 'Wired Music Settings (Ctrl+Shift+T)',
          'aria-label': 'Open Wired Music Settings Menu',
          onClick: (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleSettingsMenu(btn);
          },
          onKeydown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              toggleSettingsMenu(btn);
            }
          },
        },
        [createSettingsSvg()]
      );

      rightContent.insertBefore(btn, rightContent.firstChild);
    }
  }

  // --- Theme Studio Modal ---
  function scheduleLivePreview(draft) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
      ipcRenderer.invoke('themes:preview', draft).catch(() => {});
    }, 40);
  }

  function revertPreviewIfNeeded() {
    const active = getActiveThemeObj();
    if (active) {
      ipcRenderer.invoke('themes:preview', active).catch(() => {});
    }
  }

  function startEditorFromTheme(sourceTheme, isEditingExisting) {
    const copy = cloneTheme(sourceTheme);
    if (!isEditingExisting) {
      copy.id = `custom-${Date.now()}`;
      copy.builtin = false;
      copy.isNativeDefault = false;
      copy.name = `${sourceTheme.name} Custom`;
      copy.description = `Customized from ${sourceTheme.name}`;
    }
    editorDraft = copy;
    editorIsEditingExisting = Boolean(isEditingExisting);
    activeTab = 'editor';
    renderStudio();
    scheduleLivePreview(editorDraft);
  }

  function buildThemeCard(theme) {
    const isActive = theme.id === themeState.activeThemeId;
    const isLight = theme.mode === 'light';
    const c = theme.colors;

    const previewBox = el(
      'div',
      {
        className: 'wm-card-preview',
        style: {
          background: `linear-gradient(145deg, ${c.bg} 0%, ${c.surface} 100%)`,
          borderColor: isLight ? 'rgba(0, 0, 0, 0.16)' : undefined,
        },
      },
      [
        el('div', { className: 'wm-card-preview-top' }, [
          el('div', { className: 'wm-swatch-row' }, [
            el('span', {
              className: 'wm-swatch-dot',
              style: { background: c.bg, borderColor: isLight ? 'rgba(0,0,0,0.20)' : undefined },
            }),
            el('span', {
              className: 'wm-swatch-dot',
              style: { background: c.surface, borderColor: isLight ? 'rgba(0,0,0,0.20)' : undefined },
            }),
            el('span', {
              className: 'wm-swatch-dot',
              style: { background: c.accent, borderColor: isLight ? 'rgba(0,0,0,0.20)' : undefined },
            }),
            el('span', {
              className: 'wm-swatch-dot',
              style: { background: c.accentSecondary, borderColor: isLight ? 'rgba(0,0,0,0.20)' : undefined },
            }),
          ]),
          isActive
            ? el('span', { className: 'wm-active-pill', textContent: 'Active' })
            : isLight
              ? el('span', { className: 'wm-mode-pill', textContent: 'Light' })
              : null,
        ]),
        el('div', {
          className: 'wm-card-preview-bar',
          style: {
            background: `linear-gradient(90deg, ${c.accent}, ${c.accentSecondary})`,
          },
        }),
      ]
    );

    const actions = [];
    if (theme.builtin) {
      actions.push(
        el('button', {
          type: 'button',
          className: 'wm-btn wm-btn-sm',
          textContent: 'Customize',
          onClick: (e) => {
            e.stopPropagation();
            startEditorFromTheme(theme, false);
          },
        })
      );
    } else {
      actions.push(
        el('button', {
          type: 'button',
          className: 'wm-btn wm-btn-sm',
          textContent: 'Edit',
          onClick: (e) => {
            e.stopPropagation();
            startEditorFromTheme(theme, true);
          },
        }),
        el('button', {
          type: 'button',
          className: 'wm-btn wm-btn-sm',
          textContent: 'Export',
          onClick: async (e) => {
            e.stopPropagation();
            const res = await ipcRenderer.invoke('themes:export-theme', theme);
            if (res && !res.canceled) {
              showToast(`Exported "${theme.name}"`);
            }
          },
        }),
        el('button', {
          type: 'button',
          className: 'wm-btn wm-btn-sm wm-btn-danger',
          textContent: 'Delete',
          onClick: async (e) => {
            e.stopPropagation();
            themeState = await ipcRenderer.invoke('themes:delete', theme.id);
            showToast(`Deleted "${theme.name}"`);
            renderStudio();
          },
        })
      );
    }

    return el(
      'div',
      {
        className: `wm-theme-card${isActive ? ' wm-selected' : ''}`,
        onClick: async () => {
          themeState = await ipcRenderer.invoke('themes:select', theme.id);
          showToast(`Applied "${theme.name}"`);
          renderStudio();
        },
      },
      [
        previewBox,
        el('div', { className: 'wm-card-info' }, [
          el('div', { className: 'wm-card-name', textContent: theme.name }),
          el('div', {
            className: 'wm-card-desc',
            textContent: theme.description || 'Custom Wired Music theme',
          }),
        ]),
        el('div', { className: 'wm-card-actions' }, actions),
      ]
    );
  }

  function buildBrowseBody() {
    const container = el('div');

    if (themeState.customThemes && themeState.customThemes.length > 0) {
      container.appendChild(
        el('div', { className: 'wm-section-label', textContent: 'Your Custom Themes' })
      );
      container.appendChild(
        el(
          'div',
          { className: 'wm-theme-grid' },
          themeState.customThemes.map((t) => buildThemeCard(t))
        )
      );
    }

    const allBuiltIn = themeState.builtInThemes || [];
    const lightBuiltIn = allBuiltIn.filter((t) => t.mode === 'light');
    const darkBuiltIn = allBuiltIn.filter((t) => t.mode !== 'light');

    container.appendChild(
      el('div', { className: 'wm-section-label', textContent: 'Light Mode Presets' })
    );
    container.appendChild(
      el(
        'div',
        { className: 'wm-theme-grid' },
        lightBuiltIn.map((t) => buildThemeCard(t))
      )
    );

    container.appendChild(
      el('div', { className: 'wm-section-label', textContent: 'Dark Mode Presets' })
    );
    container.appendChild(
      el(
        'div',
        { className: 'wm-theme-grid' },
        darkBuiltIn.map((t) => buildThemeCard(t))
      )
    );

    return container;
  }

  function buildEditorBody() {
    if (!editorDraft) {
      const base = getActiveThemeObj();
      editorDraft = cloneTheme(base);
      editorDraft.id = `custom-${Date.now()}`;
      editorDraft.builtin = false;
      editorDraft.isNativeDefault = false;
      editorDraft.name = `${base.name} Custom`;
      editorIsEditingExisting = false;
    }

    const container = el('div');

    // Name & Description row
    const topGrid = el('div', { className: 'wm-editor-grid' }, [
      el('div', { className: 'wm-field' }, [
        el('label', { className: 'wm-field-label', textContent: 'Theme Name' }),
        el('input', {
          type: 'text',
          className: 'wm-input',
          value: editorDraft.name,
          placeholder: 'My Custom Theme',
          onInput: (e) => {
            editorDraft.name = e.target.value;
          },
        }),
      ]),
      el('div', { className: 'wm-field' }, [
        el('label', { className: 'wm-field-label', textContent: 'Short Description' }),
        el('input', {
          type: 'text',
          className: 'wm-input',
          value: editorDraft.description || '',
          placeholder: 'Describe your vibe...',
          onInput: (e) => {
            editorDraft.description = e.target.value;
          },
        }),
      ]),
    ]);
    container.appendChild(topGrid);

    // Colors Grid
    container.appendChild(
      el('div', { className: 'wm-section-label', textContent: 'Palette Colors' })
    );
    const colorGrid = el('div', { className: 'wm-color-grid' });

    for (const field of COLOR_FIELDS) {
      const picker = el('input', {
        type: 'color',
        className: 'wm-color-picker',
        value: editorDraft.colors[field.key] || '#000000',
      });
      const hexInput = el('input', {
        type: 'text',
        className: 'wm-color-hex',
        value: editorDraft.colors[field.key] || '#000000',
      });

      picker.addEventListener('input', (e) => {
        const val = e.target.value;
        editorDraft.colors[field.key] = val;
        hexInput.value = val;
        scheduleLivePreview(editorDraft);
      });

      hexInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          editorDraft.colors[field.key] = val;
          picker.value = val;
          scheduleLivePreview(editorDraft);
        }
      });

      colorGrid.appendChild(
        el('div', { className: 'wm-color-item' }, [
          el('label', { textContent: field.label }),
          el('div', { className: 'wm-color-row' }, [picker, hexInput]),
        ])
      );
    }
    container.appendChild(colorGrid);

    // Visual Effects toggles
    container.appendChild(
      el('div', { className: 'wm-section-label', textContent: 'Effects & Wallpaper' })
    );

    const glassCheckbox = el('input', {
      type: 'checkbox',
      checked: Boolean(editorDraft.effects.glassmorphism),
      onChange: (e) => {
        editorDraft.effects.glassmorphism = e.target.checked;
        scheduleLivePreview(editorDraft);
      },
    });

    const glowCheckbox = el('input', {
      type: 'checkbox',
      checked: Boolean(editorDraft.effects.accentGlow),
      onChange: (e) => {
        editorDraft.effects.accentGlow = e.target.checked;
        scheduleLivePreview(editorDraft);
      },
    });

    container.appendChild(
      el('div', { className: 'wm-toggle-row' }, [
        el('label', { className: 'wm-toggle-label' }, [
          glassCheckbox,
          'Glassmorphism Blur',
        ]),
        el('label', { className: 'wm-toggle-label' }, [
          glowCheckbox,
          'Neon Accent Glow',
        ]),
      ])
    );

    // Wallpaper URL & Local Picker
    const wallpaperInput = el('input', {
      type: 'text',
      className: 'wm-input',
      value: editorDraft.effects.wallpaperUrl.startsWith('data:')
        ? '(Local image loaded)'
        : editorDraft.effects.wallpaperUrl || '',
      placeholder: 'https://... image URL or pick a local file',
      onInput: (e) => {
        const val = e.target.value.trim();
        if (val !== '(Local image loaded)') {
          editorDraft.effects.wallpaperUrl = val;
          scheduleLivePreview(editorDraft);
        }
      },
    });

    container.appendChild(
      el('div', { className: 'wm-field' }, [
        el('label', { className: 'wm-field-label', textContent: 'Background Wallpaper (Optional)' }),
        el('div', { className: 'wm-wallpaper-row' }, [
          wallpaperInput,
          el('button', {
            type: 'button',
            className: 'wm-btn',
            textContent: 'Pick Image',
            onClick: async () => {
              const res = await ipcRenderer.invoke('themes:pick-wallpaper');
              if (res && res.error) {
                showToast(res.error);
                return;
              }
              if (res && !res.canceled && res.dataUrl) {
                editorDraft.effects.wallpaperUrl = res.dataUrl;
                wallpaperInput.value = '(Local image loaded)';
                scheduleLivePreview(editorDraft);
                showToast('Wallpaper loaded');
              }
            },
          }),
          el('button', {
            type: 'button',
            className: 'wm-btn wm-btn-danger',
            textContent: 'Clear',
            onClick: () => {
              editorDraft.effects.wallpaperUrl = '';
              wallpaperInput.value = '';
              scheduleLivePreview(editorDraft);
            },
          }),
        ]),
      ])
    );

    // Wallpaper Sliders
    const opacityValLabel = el('span', {
      textContent: `${Math.round((editorDraft.effects.wallpaperOpacity ?? 0.24) * 100)}%`,
    });
    const blurValLabel = el('span', {
      textContent: `${editorDraft.effects.wallpaperBlur ?? 8}px`,
    });

    container.appendChild(
      el('div', { className: 'wm-editor-grid' }, [
        el('div', { className: 'wm-field' }, [
          el('label', { className: 'wm-field-label' }, [
            'Wallpaper Opacity',
            opacityValLabel,
          ]),
          el('input', {
            type: 'range',
            className: 'wm-range',
            min: '0.05',
            max: '0.85',
            step: '0.01',
            value: String(editorDraft.effects.wallpaperOpacity ?? 0.24),
            onInput: (e) => {
              const v = parseFloat(e.target.value);
              editorDraft.effects.wallpaperOpacity = v;
              opacityValLabel.textContent = `${Math.round(v * 100)}%`;
              scheduleLivePreview(editorDraft);
            },
          }),
        ]),
        el('div', { className: 'wm-field' }, [
          el('label', { className: 'wm-field-label' }, ['Wallpaper Blur', blurValLabel]),
          el('input', {
            type: 'range',
            className: 'wm-range',
            min: '0',
            max: '28',
            step: '1',
            value: String(editorDraft.effects.wallpaperBlur ?? 8),
            onInput: (e) => {
              const v = parseInt(e.target.value, 10);
              editorDraft.effects.wallpaperBlur = v;
              blurValLabel.textContent = `${v}px`;
              scheduleLivePreview(editorDraft);
            },
          }),
        ]),
      ])
    );

    // Custom CSS
    container.appendChild(
      el('div', { className: 'wm-field' }, [
        el('label', {
          className: 'wm-field-label',
          textContent: 'Custom CSS (Advanced — live updates as you type)',
        }),
        el('textarea', {
          className: 'wm-textarea',
          value: editorDraft.customCss || '',
          placeholder: '/* Add any custom YouTube Music CSS overrides here */',
          onInput: (e) => {
            editorDraft.customCss = e.target.value;
            scheduleLivePreview(editorDraft);
          },
        }),
      ])
    );

    return container;
  }

  function buildRpcBody() {
    const container = el('div');

    let badgeClass = 'wm-status-idle';
    let badgeText = 'Connecting to Discord...';
    if (!rpcState.enabled || rpcState.state === 'disabled') {
      badgeClass = 'wm-status-disabled';
      badgeText = 'Disabled';
    } else if (rpcState.state === 'connected') {
      badgeClass = 'wm-status-connected';
      badgeText = rpcState.username
        ? `Connected as @${rpcState.username}`
        : 'Connected to Discord';
    } else if (rpcState.state === 'error') {
      badgeClass = 'wm-status-error';
      badgeText = 'Connection Error';
    } else if (rpcState.state === 'disconnected') {
      badgeClass = 'wm-status-idle';
      badgeText = 'Disconnected (auto-retrying)';
    }

    const enableCheckbox = el('input', {
      type: 'checkbox',
      checked: Boolean(rpcState.enabled),
      onChange: async (e) => {
        const nextEnabled = e.target.checked;
        rpcState = (await ipcRenderer.invoke('rpc:update-config', {
          enabled: nextEnabled,
        })) || rpcState;
        showToast(nextEnabled ? 'Discord RPC enabled' : 'Discord RPC disabled');
        renderStudio();
      },
    });

    const statusCard = el('div', { className: 'wm-rpc-card' }, [
      el('div', { className: 'wm-rpc-row' }, [
        el('div', {}, [
          el('div', { className: 'wm-section-label', style: { marginBottom: '6px' }, textContent: 'Discord Rich Presence Status' }),
          el('span', { className: `wm-rpc-status-badge ${badgeClass}` }, [
            el('span', { className: 'wm-rpc-status-dot' }),
            badgeText,
          ]),
        ]),
        el('div', { className: 'wm-rpc-row', style: { gap: '12px' } }, [
          el('label', { className: 'wm-toggle-label' }, [
            enableCheckbox,
            'Enable Discord RPC',
          ]),
          el('button', {
            type: 'button',
            className: 'wm-btn',
            textContent: 'Reconnect Now',
            onClick: async () => {
              rpcState = (await ipcRenderer.invoke('rpc:reconnect')) || rpcState;
              showToast('Reconnecting to Discord...');
              renderStudio();
            },
          }),
        ]),
      ]),
      rpcState.lastError
        ? el('div', { className: 'wm-rpc-error-text', textContent: rpcState.lastError })
        : null,
    ]);
    container.appendChild(statusCard);

    const track = rpcState.currentTrack;
    const trackCard = el('div', { className: 'wm-rpc-card' }, [
      el('div', { className: 'wm-section-label', style: { marginBottom: '0' }, textContent: 'Currently Detected Track' }),
      track
        ? el('div', { className: 'wm-rpc-track-box' }, [
            el('div', { className: 'wm-rpc-track-title', textContent: track.title }),
            el('div', {
              className: 'wm-rpc-track-meta',
              textContent: `${track.artist || 'Wired Music'} • ${
                track.isPlaying ? 'Playing' : 'Paused'
              }`,
            }),
          ])
        : el('div', { className: 'wm-rpc-track-box' }, [
            el('div', {
              className: 'wm-rpc-track-meta',
              textContent: 'Start playing a song or podcast to broadcast to Discord.',
            }),
          ]),
    ]);
    container.appendChild(trackCard);

    return container;
  }

  function buildUpdatesBody() {
    const container = el('div');

    let badgeClass = 'wm-status-idle';
    let badgeText = 'Ready to check for updates';
    if (updaterState.status === 'checking') {
      badgeClass = 'wm-status-idle';
      badgeText = 'Checking GitHub Releases...';
    } else if (updaterState.status === 'up-to-date') {
      badgeClass = 'wm-status-connected';
      badgeText = `Up to date (v${updaterState.currentVersion})`;
    } else if (updaterState.status === 'available') {
      badgeClass = 'wm-status-idle';
      badgeText = `Update available: v${updaterState.latestVersion}`;
    } else if (updaterState.status === 'downloading') {
      badgeClass = 'wm-status-idle';
      badgeText = `Downloading... ${updaterState.downloadProgress}%`;
    } else if (updaterState.status === 'ready') {
      badgeClass = 'wm-status-connected';
      badgeText = `v${updaterState.latestVersion} ready to install`;
    } else if (updaterState.status === 'error') {
      badgeClass = 'wm-status-error';
      badgeText = 'Update Check Error';
    }

    const versionCard = el('div', { className: 'wm-rpc-card' }, [
      el('div', { className: 'wm-rpc-row' }, [
        el('div', {}, [
          el('div', {
            className: 'wm-section-label',
            style: { marginBottom: '6px' },
            textContent: `Wired Music v${updaterState.currentVersion || '3.0.0'}`,
          }),
          el('span', { className: `wm-rpc-status-badge ${badgeClass}` }, [
            el('span', { className: 'wm-rpc-status-dot' }),
            badgeText,
          ]),
        ]),
        el('div', { className: 'wm-rpc-row', style: { gap: '8px' } }, [
          el('button', {
            type: 'button',
            className: 'wm-btn',
            textContent:
              updaterState.status === 'checking' ? 'Checking...' : 'Check for Updates',
            onClick: async () => {
              if (
                updaterState.status === 'checking' ||
                updaterState.status === 'downloading'
              ) {
                return;
              }
              const next = await ipcRenderer.invoke('updater:check');
              if (next) updaterState = next;
              renderUpdatePopup();
              renderStudio();
            },
          }),
          el('button', {
            type: 'button',
            className: 'wm-btn',
            textContent: "What's New",
            onClick: async () => {
              const payload = await ipcRenderer.invoke('changelog:get-latest').catch(() => null);
              if (payload && payload.entry) {
                openWhatsNewModal(payload, false);
              }
            },
          }),
          el('button', {
            type: 'button',
            className: 'wm-btn',
            textContent: 'View on GitHub',
            onClick: () => {
              ipcRenderer.invoke('updater:open-release', updaterState.releaseUrl);
            },
          }),
        ]),
      ]),
      updaterState.error
        ? el('div', { className: 'wm-rpc-error-text', textContent: updaterState.error })
        : null,
    ]);
    container.appendChild(versionCard);

    if (
      updaterState.status === 'available' ||
      updaterState.status === 'downloading' ||
      updaterState.status === 'ready'
    ) {
      const sizeMb =
        updaterState.assetSize > 0
          ? ` • ${(updaterState.assetSize / (1024 * 1024)).toFixed(1)} MB`
          : '';
      const actionBtn =
        updaterState.status === 'ready'
          ? el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-primary',
              textContent: 'Install & Restart',
              onClick: async () => {
                const res = await ipcRenderer.invoke('updater:install');
                if (res && !res.ok && res.error) {
                  showToast(res.error);
                }
              },
            })
          : updaterState.status === 'downloading'
            ? el('button', {
                type: 'button',
                className: 'wm-btn wm-btn-primary',
                textContent: `Downloading (${updaterState.downloadProgress}%)...`,
              })
            : updaterState.downloadUrl
              ? el('button', {
                  type: 'button',
                  className: 'wm-btn wm-btn-primary',
                  textContent: `Download Update${sizeMb}`,
                  onClick: async () => {
                    const next = await ipcRenderer.invoke('updater:download');
                    if (next) updaterState = next;
                    renderUpdatePopup();
                    renderStudio();
                  },
                })
              : el('button', {
                  type: 'button',
                  className: 'wm-btn wm-btn-primary',
                  textContent: 'Open Release Page',
                  onClick: () => {
                    ipcRenderer.invoke('updater:open-release', updaterState.releaseUrl);
                  },
                });

      const releaseCard = el('div', { className: 'wm-rpc-card' }, [
        el('div', { className: 'wm-rpc-row' }, [
          el('div', {}, [
            el('div', {
              className: 'wm-rpc-track-title',
              textContent:
                updaterState.releaseName || `Wired Music v${updaterState.latestVersion}`,
            }),
            el('div', {
              className: 'wm-rpc-track-meta',
              textContent: updaterState.assetName
                ? `Installer: ${updaterState.assetName}${sizeMb}`
                : 'New release published on GitHub',
            }),
          ]),
          actionBtn,
        ]),
        updaterState.status === 'downloading'
          ? el('div', { className: 'wm-update-progress-track' }, [
              el('div', {
                className: 'wm-update-progress-fill',
                style: { width: `${updaterState.downloadProgress}%` },
              }),
            ])
          : null,
        updaterState.releaseNotes
          ? el('div', {
              className: 'wm-update-notes',
              textContent: updaterState.releaseNotes,
            })
          : null,
      ]);
      container.appendChild(releaseCard);
    }

    return container;
  }

  function renderStudio() {
    let root = document.getElementById('wm-theme-root');
    if (!studioOpen) {
      if (root) root.remove();
      return;
    }

    if (!root) {
      root = el('div', { id: 'wm-theme-root' });
      document.documentElement.appendChild(root);
    }

    while (root.firstChild) {
      root.removeChild(root.firstChild);
    }

    const header = el('div', { className: 'wm-studio-header' }, [
      el('div', { className: 'wm-studio-title-wrap' }, [
        branding.logoDataUrl
          ? el('img', { src: branding.logoDataUrl, alt: 'Wired Music' })
          : null,
        el('div', {}, [
          el('h2', { className: 'wm-studio-title', textContent: 'Wired Music Settings' }),
          el('p', {
            className: 'wm-studio-subtitle',
            textContent: 'Customize themes, Discord Rich Presence, and app updates',
          }),
        ]),
      ]),
      el('button', {
        type: 'button',
        className: 'wm-studio-close',
        textContent: '×',
        title: 'Close (Esc)',
        onClick: () => closeStudio(true),
      }),
    ]);

    const tabsBar = el('div', { className: 'wm-studio-tabs' }, [
      el('div', { className: 'wm-tab-group' }, [
        el('button', {
          type: 'button',
          className: `wm-tab-btn${activeTab === 'browse' ? ' wm-active' : ''}`,
          textContent: 'Themes',
          onClick: () => {
            if (activeTab === 'editor') revertPreviewIfNeeded();
            activeTab = 'browse';
            renderStudio();
          },
        }),
        el('button', {
          type: 'button',
          className: `wm-tab-btn${activeTab === 'editor' ? ' wm-active' : ''}`,
          textContent: editorIsEditingExisting ? 'Edit Theme' : 'Custom Builder',
          onClick: () => {
            if (!editorDraft) {
              startEditorFromTheme(getActiveThemeObj(), false);
            } else {
              activeTab = 'editor';
              renderStudio();
              scheduleLivePreview(editorDraft);
            }
          },
        }),
        el('button', {
          type: 'button',
          className: `wm-tab-btn${activeTab === 'rpc' ? ' wm-active' : ''}`,
          textContent: 'Discord RPC',
          onClick: async () => {
            if (activeTab === 'editor') revertPreviewIfNeeded();
            activeTab = 'rpc';
            rpcDraftClientId = null;
            window.dispatchEvent(new Event('wm-request-track-sync'));
            reportTrack(true);
            try {
              const latest = await ipcRenderer.invoke('rpc:get-status');
              if (latest) rpcState = latest;
            } catch (_e) {}
            renderStudio();
          },
        }),
        el('button', {
          type: 'button',
          className: `wm-tab-btn${activeTab === 'updates' ? ' wm-active' : ''}`,
          textContent:
            updaterState.status === 'available' || updaterState.status === 'ready'
              ? 'Updates •'
              : 'Updates',
          onClick: async () => {
            if (activeTab === 'editor') revertPreviewIfNeeded();
            activeTab = 'updates';
            try {
              const latest = await ipcRenderer.invoke('updater:get-status');
              if (latest) updaterState = latest;
            } catch (_e) {}
            renderStudio();
          },
        }),
      ]),
      el('div', { className: 'wm-header-actions' }, [
        el('button', {
          type: 'button',
          className: 'wm-btn',
          textContent: 'Import (.json / .css)',
          onClick: async () => {
            const res = await ipcRenderer.invoke('themes:import-file');
            if (res && res.error) {
              showToast(res.error);
              return;
            }
            if (res && !res.canceled && res.state) {
              themeState = res.state;
              activeTab = 'browse';
              showToast(`Imported "${res.theme.name}"`);
              renderStudio();
            }
          },
        }),
        el('button', {
          type: 'button',
          className: 'wm-btn wm-btn-primary',
          textContent: '+ New Theme',
          onClick: () => startEditorFromTheme(getActiveThemeObj(), false),
        }),
      ]),
    ]);

    const body = el('div', { className: 'wm-studio-body' }, [
      activeTab === 'browse'
        ? buildBrowseBody()
        : activeTab === 'editor'
          ? buildEditorBody()
          : activeTab === 'rpc'
            ? buildRpcBody()
            : buildUpdatesBody(),
    ]);

    const footerRight =
      activeTab === 'editor'
        ? [
            el('button', {
              type: 'button',
              className: 'wm-btn',
              textContent: 'Export JSON',
              onClick: async () => {
                if (!editorDraft) return;
                const res = await ipcRenderer.invoke('themes:export-theme', editorDraft);
                if (res && !res.canceled) {
                  showToast(`Exported "${editorDraft.name}"`);
                }
              },
            }),
            el('button', {
              type: 'button',
              className: 'wm-btn',
              textContent: 'Cancel',
              onClick: () => {
                revertPreviewIfNeeded();
                editorDraft = null;
                editorIsEditingExisting = false;
                activeTab = 'browse';
                renderStudio();
              },
            }),
            el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-primary',
              textContent: 'Save & Apply',
              onClick: async () => {
                if (!editorDraft) return;
                themeState = await ipcRenderer.invoke('themes:save', editorDraft);
                showToast(`Saved "${editorDraft.name}"`);
                editorDraft = null;
                editorIsEditingExisting = false;
                activeTab = 'browse';
                renderStudio();
              },
            }),
          ]
        : [
            el('button', {
              type: 'button',
              className: 'wm-btn',
              textContent: 'Done',
              onClick: () => closeStudio(false),
            }),
          ];

    const footer = el('div', { className: 'wm-studio-footer' }, [
      el('div', {
        className: 'wm-footer-hint',
        textContent: 'Shortcut: Ctrl + Shift + T  •  Press Alt for top menu',
      }),
      el('div', { className: 'wm-footer-actions' }, footerRight),
    ]);

    const modal = el('div', { className: 'wm-studio-modal' }, [
      header,
      tabsBar,
      body,
      footer,
    ]);

    // Prevent YouTube Music global single-key shortcuts while interacting with the studio
    ['keydown', 'keyup', 'keypress'].forEach((evtName) => {
      modal.addEventListener(evtName, (e) => {
        if (e.key === 'Escape') return;
        e.stopPropagation();
      });
    });

    const backdrop = el(
      'div',
      {
        className: 'wm-studio-backdrop wm-open',
        onClick: (e) => {
          if (e.target === backdrop) closeStudio(true);
        },
      },
      [modal]
    );

    root.appendChild(backdrop);
  }

  async function openStudio() {
    closeSettingsMenu();
    window.dispatchEvent(new Event('wm-request-track-sync'));
    reportTrack(true);
    const [nextThemes, nextRpc, nextUpdater] = await Promise.all([
      ipcRenderer.invoke('themes:get-state'),
      ipcRenderer.invoke('rpc:get-status').catch(() => null),
      ipcRenderer.invoke('updater:get-status').catch(() => null),
    ]);
    if (nextThemes) themeState = nextThemes;
    if (nextRpc) {
      rpcState = nextRpc;
      prevRpcConnected = nextRpc.state === 'connected';
    }
    if (nextUpdater) {
      updaterState = nextUpdater;
    }
    rpcDraftClientId = null;
    studioOpen = true;
    renderUpdatePopup();
    renderStudio();
  }

  function closeStudio(revertDraft) {
    if (revertDraft && activeTab === 'editor') {
      revertPreviewIfNeeded();
    }
    studioOpen = false;
    editorDraft = null;
    editorIsEditingExisting = false;
    rpcDraftClientId = null;
    activeTab = 'browse';
    renderStudio();
    renderUpdatePopup();
  }

  function toggleStudio() {
    if (studioOpen) {
      closeStudio(true);
    } else {
      openStudio();
    }
  }

  let castState = {
    state: 'idle',
    scanning: false,
    devices: [],
    activeDevice: null,
    currentTrack: null,
    isPlaying: false,
    volume: 60,
    muted: false,
    lastError: '',
  };
  let castModalOpen = false;
  let tvCodeInputValue = '';
  let whatsNewOpen = false;
  let whatsNewPayload = null;

  function closeWhatsNewModal() {
    whatsNewOpen = false;
    const root = document.getElementById('wm-whatsnew-root');
    if (root) root.remove();
  }

  function renderWhatsNewModal() {
    let root = document.getElementById('wm-whatsnew-root');
    if (!whatsNewOpen || !whatsNewPayload || !whatsNewPayload.entry) {
      if (root) root.remove();
      return;
    }

    if (!root) {
      root = el('div', {
        id: 'wm-whatsnew-root',
        onClick: (e) => {
          if (e.target === root) closeWhatsNewModal();
        },
      });
      document.documentElement.appendChild(root);
    }
    while (root.firstChild) {
      root.removeChild(root.firstChild);
    }

    const entry = whatsNewPayload.entry;
    const sections = Array.isArray(entry.sections) ? entry.sections : [];
    const sectionNodes = sections.map((sec) => {
      const tone =
        sec.tone === 'red' ? 'wm-tone-red' : sec.tone === 'amber' ? 'wm-tone-amber' : 'wm-tone-green';
      const items = Array.isArray(sec.items) ? sec.items : [];
      const itemNodes = items.map((item) =>
        el('li', { className: 'wm-whatsnew-item' }, [
          item.lead ? el('span', { className: 'wm-whatsnew-lead', textContent: `${item.lead} ` }) : null,
          item.text || '',
        ])
      );
      return el('div', { className: `wm-whatsnew-section ${tone}` }, [
        el('h4', { className: 'wm-whatsnew-section-head', textContent: sec.title || 'UPDATES' }),
        el('ul', { className: 'wm-whatsnew-list' }, itemNodes),
      ]);
    });

    const modal = el(
      'div',
      { className: 'wm-whatsnew-modal', role: 'dialog', 'aria-label': "What's New" },
      [
        el('div', { className: 'wm-whatsnew-header' }, [
          el('div', {}, [
            el('div', { className: 'wm-whatsnew-title-row' }, [
              el('h3', { className: 'wm-whatsnew-title', textContent: "WHAT'S NEW" }),
              entry.version
                ? el('span', { className: 'wm-whatsnew-version', textContent: `v${entry.version}` })
                : null,
            ]),
            entry.date ? el('div', { className: 'wm-whatsnew-date', textContent: entry.date }) : null,
          ]),
          el('button', {
            type: 'button',
            className: 'wm-studio-close',
            textContent: '×',
            title: 'Close',
            'aria-label': "Close What's New",
            onClick: closeWhatsNewModal,
          }),
        ]),
        el('div', { className: 'wm-whatsnew-body' }, sectionNodes),
        el('div', { className: 'wm-whatsnew-footer' }, [
          el('span', {}, [
            'Missed an update? ',
            el('button', {
              type: 'button',
              className: 'wm-whatsnew-link',
              textContent: 'Check out our previous change logs',
              onClick: () => {
                ipcRenderer
                  .invoke('updater:open-release', whatsNewPayload && whatsNewPayload.releasesUrl)
                  .catch(() => {});
              },
            }),
          ]),
        ]),
      ]
    );

    ['keydown', 'keyup', 'keypress'].forEach((evtName) => {
      modal.addEventListener(evtName, (e) => {
        if (e.key === 'Escape') return;
        e.stopPropagation();
      });
    });

    root.appendChild(modal);
  }

  function openWhatsNewModal(payload, markAsSeen = false) {
    if (!payload || !payload.entry) return;
    closeSettingsMenu();
    if (castModalOpen) closeCastModal();
    if (studioOpen) closeStudio(true);
    whatsNewPayload = payload;
    whatsNewOpen = true;
    renderWhatsNewModal();
    if (markAsSeen && payload.currentVersion) {
      ipcRenderer.invoke('changelog:mark-seen', payload.currentVersion).catch(() => {});
    }
  }

  function syncCastButtonState() {
    const isCasting = Boolean(castState && castState.state === 'connected');
    document.querySelectorAll('ytmusic-cast-button').forEach((btn) => {
      btn.classList.toggle('wm-casting-active', isCasting);
      btn.title =
        isCasting && castState.activeDevice
          ? `Casting to ${castState.activeDevice.name}`
          : 'Cast to Device';
    });
  }

  function closeCastModal() {
    castModalOpen = false;
    const root = document.getElementById('wm-cast-root');
    if (root) root.remove();
  }

  function renderCastModal() {
    let root = document.getElementById('wm-cast-root');
    if (!castModalOpen) {
      if (root) root.remove();
      return;
    }

    const activeEl = document.activeElement;
    const wasEditingTvCode = Boolean(activeEl && activeEl.id === 'wm-cast-tv-input');
    const prevSelStart = wasEditingTvCode ? activeEl.selectionStart : null;
    const prevSelEnd = wasEditingTvCode ? activeEl.selectionEnd : null;

    if (!root) {
      root = el('div', {
        id: 'wm-cast-root',
        onClick: (e) => {
          if (e.target === root) closeCastModal();
        },
      });
      document.documentElement.appendChild(root);
    }
    while (root.firstChild) {
      root.removeChild(root.firstChild);
    }

    const bodyChildren = [];

    if (castState.lastError) {
      bodyChildren.push(
        el('div', {
          className: 'wm-cast-error',
          textContent: castState.lastError,
        })
      );
    }

    if (castState.state === 'connecting' && castState.activeDevice) {
      bodyChildren.push(
        el('div', {
          className: 'wm-cast-connecting-card',
          textContent: `Connecting to ${castState.activeDevice.name}...`,
        })
      );
    }

    if (castState.state === 'connected' && castState.activeDevice) {
      const trackLabel =
        castState.currentTrack && castState.currentTrack.title
          ? `${castState.currentTrack.title}${castState.currentTrack.artist ? ` — ${castState.currentTrack.artist}` : ''}`
          : 'Ready to play on Cast device';

      bodyChildren.push(
        el('div', { className: 'wm-cast-active-card' }, [
          el('div', { className: 'wm-cast-active-top' }, [
            el('div', {
              className: 'wm-cast-active-name',
              textContent: `Casting to ${castState.activeDevice.name}`,
            }),
            el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-danger wm-btn-sm',
              textContent: 'Stop Casting',
              onClick: () => {
                ipcRenderer.invoke('cast:disconnect').catch(() => {});
              },
            }),
          ]),
          el('div', {
            className: 'wm-cast-active-track',
            textContent: trackLabel,
          }),
          el('div', {
            className: 'wm-cast-active-track',
            textContent: 'Control playback and volume from Wired Music',
          }),
        ])
      );
    }

    const getFreshTrackInfo = () =>
      new Promise((resolve) => {
        window.dispatchEvent(new Event('wm-request-track-sync'));
        setTimeout(() => {
          resolve(extractTrackInfo());
        }, 60);
      });

    const devices = Array.isArray(castState.devices) ? castState.devices : [];
    const deviceRows = devices.map((dev) => {
      const isCurrent = Boolean(
        castState.state === 'connected' &&
          castState.activeDevice &&
          castState.activeDevice.id === dev.id
      );
      const isConnectingThis = Boolean(
        castState.state === 'connecting' &&
          castState.activeDevice &&
          castState.activeDevice.id === dev.id
      );
      return el('div', { className: 'wm-cast-device-row' }, [
        el('div', { className: 'wm-cast-device-meta' }, [
          el('div', { className: 'wm-cast-device-name', textContent: dev.name }),
          el('div', {
            className: 'wm-cast-device-sub',
            textContent: dev.model || 'Chromecast',
          }),
        ]),
        el('button', {
          type: 'button',
          className: `wm-btn wm-btn-sm${isCurrent ? ' wm-btn-primary' : ''}`,
          textContent: isCurrent ? 'Connected' : isConnectingThis ? 'Connecting...' : 'Cast',
          disabled: isCurrent || castState.state === 'connecting',
          onClick: async () => {
            const track = await getFreshTrackInfo();
            ipcRenderer
              .invoke('cast:connect-device', { deviceId: dev.id, track })
              .catch(() => {});
          },
        }),
      ]);
    });

    bodyChildren.push(
      el('div', {}, [
        el('div', { className: 'wm-cast-section-head' }, [
          el('h4', { className: 'wm-cast-section-title', textContent: 'Nearby Cast Devices' }),
          castState.scanning
            ? el('span', { className: 'wm-cast-scanning-tag', textContent: 'Scanning...' })
            : null,
        ]),
        devices.length > 0
          ? el('div', { className: 'wm-cast-device-list' }, deviceRows)
          : el('div', {
              className: 'wm-cast-empty',
              textContent: castState.scanning
                ? 'Searching your local network for Chromecast, Google TV, and Nest devices...'
                : 'No Chromecast devices found yet. Make sure your PC and Chromecast/TV are on the same Wi-Fi, or use Link with TV Code below.',
            }),
      ])
    );

    bodyChildren.push(el('div', { className: 'wm-cast-divider' }));

    const submitTvCode = async () => {
      const track = await getFreshTrackInfo();
      ipcRenderer
        .invoke('cast:pair-tv-code', { code: tvCodeInputValue, track })
        .catch(() => {});
    };

    const tvInput = el('input', {
      id: 'wm-cast-tv-input',
      type: 'text',
      className: 'wm-input',
      placeholder: 'e.g. 123 456 789 012',
      value: tvCodeInputValue,
      onInput: (e) => {
        tvCodeInputValue = e.target.value;
      },
      onKeydown: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitTvCode();
        }
      },
    });

    bodyChildren.push(
      el('div', {}, [
        el('div', { className: 'wm-cast-section-head' }, [
          el('h4', { className: 'wm-cast-section-title', textContent: 'Link with TV Code' }),
        ]),
        el('p', {
          className: 'wm-cast-tv-hint',
          textContent: 'Open YouTube on your Smart TV or Console → Settings → Link with TV code',
        }),
        el('div', { className: 'wm-cast-tv-row' }, [
          tvInput,
          el('button', {
            type: 'button',
            className: 'wm-btn wm-btn-primary',
            textContent: 'Connect TV',
            disabled: castState.state === 'connecting',
            onClick: submitTvCode,
          }),
        ]),
      ])
    );

    const modal = el('div', { className: 'wm-cast-modal', role: 'dialog', 'aria-label': 'Cast to Device' }, [
      el('div', { className: 'wm-cast-header' }, [
        el('div', { className: 'wm-cast-title-wrap' }, [
          el('span', { className: 'wm-cast-title-icon' }, [createCastSvg()]),
          el('h3', { className: 'wm-cast-title', textContent: 'Cast to Device' }),
        ]),
        el('div', { className: 'wm-cast-header-actions' }, [
          el('button', {
            type: 'button',
            className: 'wm-btn wm-btn-sm',
            textContent: castState.scanning ? 'Scanning...' : 'Rescan',
            onClick: () => {
              ipcRenderer.invoke('cast:scan').catch(() => {});
            },
          }),
          el('button', {
            type: 'button',
            className: 'wm-studio-close',
            textContent: '×',
            title: 'Close',
            'aria-label': 'Close Cast modal',
            onClick: closeCastModal,
          }),
        ]),
      ]),
      el('div', { className: 'wm-cast-body' }, bodyChildren),
    ]);

    ['keydown', 'keyup', 'keypress'].forEach((evtName) => {
      modal.addEventListener(evtName, (e) => {
        if (e.key === 'Escape') return;
        e.stopPropagation();
      });
    });

    root.appendChild(modal);

    if (wasEditingTvCode && castState.state !== 'connected') {
      tvInput.focus();
      if (typeof prevSelStart === 'number' && typeof prevSelEnd === 'number') {
        try {
          tvInput.setSelectionRange(prevSelStart, prevSelEnd);
        } catch (_e) {}
      }
    }
  }

  async function openCastModal() {
    closeSettingsMenu();
    if (studioOpen) closeStudio(true);
    castModalOpen = true;
    renderCastModal();
    try {
      const current = await ipcRenderer.invoke('cast:get-state').catch(() => null);
      if (current) castState = current;
      const scanned = await ipcRenderer.invoke('cast:scan').catch(() => null);
      if (scanned) castState = scanned;
      syncCastButtonState();
      if (castModalOpen) renderCastModal();
    } catch (_e) {}
  }

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target && typeof e.target.closest === 'function' ? e.target : null;
      const castBtn = target ? target.closest('ytmusic-cast-button') : null;
      if (!castBtn) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      openCastModal();
    },
    true
  );

  ipcRenderer.on('cast:state-updated', (_event, nextCast) => {
    if (!nextCast) return;
    castState = nextCast;
    syncCastButtonState();
    if (castModalOpen) {
      renderCastModal();
    }
  });

  ipcRenderer.on('cast:open-modal', () => {
    openCastModal();
  });

  ipcRenderer.on('changelog:open', async () => {
    const payload = await ipcRenderer.invoke('changelog:get-latest').catch(() => null);
    if (payload && payload.entry) {
      openWhatsNewModal(payload, false);
    }
  });

  // --- IPC Listeners ---
  ipcRenderer.on('themes:toggle-studio', () => {
    toggleStudio();
  });

  ipcRenderer.on('themes:open-tab', (_event, tabName) => {
    if (tabName === 'browse' || tabName === 'editor' || tabName === 'rpc' || tabName === 'updates') {
      activeTab = tabName;
    }
    openStudio();
  });

  ipcRenderer.on('updater:status-updated', (_event, nextUpdater) => {
    if (!nextUpdater) return;
    const prevStatus = updaterState && updaterState.status;
    updaterState = nextUpdater;
    if (prevStatus !== 'ready' && nextUpdater.status === 'ready') {
      popupHiddenForDownload = false;
    }
    renderUpdatePopup();
    if (settingsMenuOpen) renderSettingsMenu();
    if (studioOpen && activeTab === 'updates') {
      renderStudio();
    }
  });

  let miniTrackTimer = null;
  let lastMiniSig = '';
  let syncDomCallback = null;

  function stopMiniTrackTimer() {
    if (miniTrackTimer) {
      clearInterval(miniTrackTimer);
      miniTrackTimer = null;
    }
    lastMiniSig = '';
  }

  function startMiniTrackTimer() {
    stopMiniTrackTimer();
    miniTrackTimer = setInterval(() => {
      if (!miniPlayerOpen) {
        stopMiniTrackTimer();
        return;
      }
      const track = extractTrackInfo();
      if (!track) return;
      const sig = `${track.videoId}|${track.isPlaying}|${Math.floor(track.currentTime || 0)}|${track.volume}|${track.muted}|${track.shuffle}|${track.repeatMode}|${track.liked}`;
      if (!track.isPlaying && sig === lastMiniSig) return;
      lastMiniSig = sig;
      ipcRenderer.send('mini-player:track-state', track);
    }, 1000);
  }

  ipcRenderer.on('mini-player:open-changed', (_event, isOpen) => {
    miniPlayerOpen = Boolean(isOpen);
    syncMiniPlayerButtonState();
    if (miniPlayerOpen) {
      window.dispatchEvent(new Event('wm-request-track-sync'));
      const track = extractTrackInfo();
      if (track) ipcRenderer.send('mini-player:track-state', track);
      startMiniTrackTimer();
    } else {
      stopMiniTrackTimer();
      if (typeof syncDomCallback === 'function') {
        syncDomCallback();
      }
    }
  });

  function findBarControl(bar, selectors) {
    if (!bar) return null;
    for (const sel of selectors) {
      const found = bar.querySelector(sel);
      if (found) return found;
    }
    return null;
  }

  ipcRenderer.on('player:control', (_event, payload) => {
    if (!payload || !payload.action) return;
    const bar = document.querySelector('ytmusic-player-bar');
    if (payload.action === 'play-pause') {
      const btn = findBarControl(bar, [
        '#play-pause-button',
        'button[aria-label="Play" i]',
        'button[aria-label="Pause" i]',
        '[title="Play" i]',
        '[title="Pause" i]',
      ]);
      if (btn) {
        btn.click();
      } else {
        const video = document.querySelector('video');
        if (video) {
          if (video.paused) video.play().catch(() => {});
          else video.pause();
        }
      }
    } else if (payload.action === 'prev') {
      const btn = findBarControl(bar, [
        '.previous-button',
        'button[aria-label*="Previous" i]',
        '[title*="Previous" i]',
      ]);
      if (btn) btn.click();
    } else if (payload.action === 'next') {
      const btn = findBarControl(bar, [
        '.next-button',
        'button[aria-label*="Next" i]',
        '[title*="Next" i]',
      ]);
      if (btn) btn.click();
    } else if (payload.action === 'shuffle') {
      const btn = findBarControl(bar, [
        '.shuffle',
        'button[aria-label*="Shuffle" i]',
        '[title*="Shuffle" i]',
      ]);
      if (btn) btn.click();
    } else if (payload.action === 'repeat') {
      const btn = findBarControl(bar, [
        '.repeat',
        'button[aria-label*="Repeat" i]',
        '[title*="Repeat" i]',
      ]);
      if (btn) btn.click();
    } else if (payload.action === 'seek') {
      window.postMessage(
        {
          source: 'wired-music-player-cmd',
          action: 'seek',
          seconds: Number(payload.value) || 0,
        },
        '*'
      );
    } else if (payload.action === 'volume') {
      window.postMessage(
        {
          source: 'wired-music-player-cmd',
          action: 'volume',
          volume: Number(payload.value),
        },
        '*'
      );
    } else if (payload.action === 'toggle-mute') {
      window.postMessage(
        {
          source: 'wired-music-player-cmd',
          action: 'toggle-mute',
        },
        '*'
      );
    } else if (payload.action === 'toggle-like') {
      const likeRenderer = bar ? bar.querySelector('ytmusic-like-button-renderer') : null;
      const likeBtn =
        (likeRenderer &&
          (likeRenderer.querySelector('button[aria-label*="Like" i]:not([aria-label*="Dislike" i])') ||
            likeRenderer.querySelector('#button-shape-like button') ||
            likeRenderer.querySelector('.like button'))) ||
        findBarControl(bar, [
          'ytmusic-like-button-renderer button[aria-label*="Like" i]:not([aria-label*="Dislike" i])',
          'ytmusic-like-button-renderer #button-shape-like button',
          '.like button',
        ]);
      if (likeBtn) likeBtn.click();
    } else if (payload.action === 'pause-local') {
      window.postMessage({ source: 'wired-music-player-cmd', action: 'pause-local' }, '*');
      const video = document.querySelector('video');
      if (video && !video.paused) {
        video.pause();
      }
      const playBtn = findBarControl(bar, [
        '#play-pause-button',
        'button[aria-label="Pause" i]',
        '[title="Pause" i]',
      ]);
      const lbl =
        (playBtn && (playBtn.getAttribute('aria-label') || playBtn.getAttribute('title') || '')).toLowerCase();
      if (playBtn && lbl.includes('pause')) {
        playBtn.click();
      }
    } else if (payload.action === 'play-local') {
      window.postMessage({ source: 'wired-music-player-cmd', action: 'play-local' }, '*');
      const video = document.querySelector('video');
      if (video && video.paused) {
        video.play().catch(() => {});
      }
      const playBtn = findBarControl(bar, [
        '#play-pause-button',
        'button[aria-label="Play" i]',
        '[title="Play" i]',
      ]);
      const lbl =
        (playBtn && (playBtn.getAttribute('aria-label') || playBtn.getAttribute('title') || '')).toLowerCase();
      if (playBtn && lbl.includes('play') && !lbl.includes('pause')) {
        playBtn.click();
      }
    }

    setTimeout(() => {
      window.dispatchEvent(new Event('wm-request-track-sync'));
      const updated = extractTrackInfo();
      if (updated) ipcRenderer.send('mini-player:track-state', updated);
      reportTrack(true);
    }, 150);
  });

  ipcRenderer.on('cast:playback-sync', (_event, payload) => {
    window.postMessage(
      {
        source: 'wired-music-cast-sync-cmd',
        enabled: Boolean(payload && payload.enabled),
      },
      '*'
    );
  });

  function scrapeQueueFromDom() {
    const items = [];
    const queueRoot =
      document.querySelector('ytmusic-player-queue #contents') ||
      document.querySelector('ytmusic-player-queue');
    if (queueRoot) {
      const rows = Array.from(queueRoot.querySelectorAll('ytmusic-player-queue-item')).slice(0, 60);
      rows.forEach((row, index) => {
        const titleEl = row.querySelector('.song-title, yt-formatted-string.song-title');
        const bylineEl = row.querySelector('.byline, yt-formatted-string.byline');
        const durEl = row.querySelector('.duration, yt-formatted-string.duration');
        const imgEl = row.querySelector('img');
        const title = (titleEl && titleEl.textContent ? titleEl.textContent : '').trim();
        const artist = (bylineEl && bylineEl.textContent ? bylineEl.textContent : '').trim();
        const duration = (durEl && durEl.textContent ? durEl.textContent : '').trim();
        let thumbnail = imgEl && typeof imgEl.src === 'string' && imgEl.src.startsWith('https://') ? imgEl.src : '';
        if (!thumbnail) {
          const link = row.querySelector('a[href*="watch?v="]');
          const m = link && link.href ? link.href.match(/[?&]v=([a-zA-Z0-9_-]{11})/) : null;
          if (m) thumbnail = `https://i.ytimg.com/vi/${m[1]}/mqdefault.jpg`;
        }
        if (thumbnail) {
          thumbnail = thumbnail.replace(/w\d+-h\d+/g, 'w120-h120');
        }
        items.push({
          index,
          title,
          artist,
          duration,
          thumbnail,
          selected: row.hasAttribute('selected'),
        });
      });
    }
    return items;
  }

  ipcRenderer.on('mini-player:get-queue', (_event, reqId) => {
    let settled = false;
    const finish = (items) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onRes);
      ipcRenderer.send(`mini-player:queue-reply-${reqId}`, items);
    };

    const timer = setTimeout(() => {
      finish(scrapeQueueFromDom());
    }, 600);

    const onRes = (event) => {
      if (
        event.source === window &&
        event.data &&
        event.data.source === 'wired-music-queue-res' &&
        event.data.reqId === reqId
      ) {
        clearTimeout(timer);
        const list = Array.isArray(event.data.items) && event.data.items.length > 0
          ? event.data.items
          : scrapeQueueFromDom();
        finish(list);
      }
    };

    window.addEventListener('message', onRes);
    window.postMessage({ source: 'wired-music-queue-req', reqId }, '*');
  });

  ipcRenderer.on('mini-player:play-queue-index', (_event, index) => {
    const queueRoot =
      document.querySelector('ytmusic-player-queue #contents') ||
      document.querySelector('ytmusic-player-queue');
    if (!queueRoot) return;
    const rows = queueRoot.querySelectorAll('ytmusic-player-queue-item');
    const row = rows[Number(index)];
    if (!row) return;
    const target =
      row.querySelector('ytmusic-play-button-renderer button') ||
      row.querySelector('ytmusic-play-button-renderer') ||
      row.querySelector('.play-button') ||
      row.querySelector('.thumbnail-overlay') ||
      row;
    if (target) target.click();
  });

  function readVisibleLyricsText() {
    const selectors = [
      'ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"] ytmusic-description-shelf-renderer .description',
      'ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"] .non-expandable.description',
      '[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"] yt-formatted-string.description',
      'ytmusic-description-shelf-renderer yt-formatted-string.description',
      'ytmusic-section-list-renderer yt-formatted-string.non-expandable.description',
    ];
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      const text = node && (node.textContent || node.innerText || '').trim();
      if (text && text.length > 10) {
        return text;
      }
    }
    return '';
  }

  ipcRenderer.on('mini-player:get-lyrics', async (_event, reqId) => {
    let lyrics = readVisibleLyricsText();
    if (!lyrics) {
      const tabs = Array.from(document.querySelectorAll('ytmusic-player-page tp-yt-paper-tab'));
      const lyricsTab = tabs.find(
        (t) =>
          /^lyrics$/i.test((t.textContent || '').trim()) &&
          !t.hasAttribute('disabled') &&
          t.getAttribute('aria-disabled') !== 'true'
      );
      if (lyricsTab) {
        const previousTab = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
        lyricsTab.click();
        for (let i = 0; i < 6; i += 1) {
          await new Promise((r) => setTimeout(r, 150));
          lyrics = readVisibleLyricsText();
          if (lyrics) break;
        }
        if (previousTab && previousTab !== lyricsTab) {
          previousTab.click();
        }
      }
    }
    ipcRenderer.send(`mini-player:lyrics-reply-${reqId}`, { lyrics: lyrics || '' });
  });

  ipcRenderer.on('themes:updated', (_event, nextState) => {
    themeState = nextState;
    if (studioOpen && activeTab === 'browse') {
      renderStudio();
    }
  });

  let prevRpcConnected = false;
  ipcRenderer.on('rpc:status-updated', (_event, nextRpc) => {
    if (!nextRpc) return;
    const isNowConnected = nextRpc.state === 'connected';
    const transitionedToConnected = isNowConnected && !prevRpcConnected;
    prevRpcConnected = isNowConnected;
    rpcState = nextRpc;

    if (transitionedToConnected) {
      window.dispatchEvent(new Event('wm-request-track-sync'));
      reportTrack(true);
    }

    if (studioOpen && activeTab === 'rpc') {
      const activeEl = document.activeElement;
      const isTypingClientId =
        activeEl && activeEl.tagName === 'INPUT' && activeEl.type === 'text';
      if (!isTypingClientId) {
        renderStudio();
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (whatsNewOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeWhatsNewModal();
        return;
      }
      if (castModalOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeCastModal();
        return;
      }
      if (settingsMenuOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeSettingsMenu();
        return;
      }
      if (studioOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeStudio(true);
      }
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (!settingsMenuOpen) return;
    const dropdown = document.querySelector('.wm-settings-dropdown');
    const triggerBtn = document.querySelector('.wm-theme-trigger-btn');
    if (
      dropdown &&
      !dropdown.contains(e.target) &&
      (!triggerBtn || !triggerBtn.contains(e.target))
    ) {
      closeSettingsMenu();
    }
  });

  // --- Discord RPC Song Reporting (Main-World Bridge + Resilient DOM) ---
  let latestMainTrack = null;
  let lastTrackSignature = '';
  let lastReportWallTime = 0;
  let lastReportedPosition = 0;
  let lastWasPlaying = false;

  window.addEventListener('message', (event) => {
    if (
      event.source === window &&
      event.data &&
      event.data.source === 'wired-music-track-bridge'
    ) {
      latestMainTrack = event.data.payload;
      reportTrack(false);
    } else if (
      event.source === window &&
      event.data &&
      event.data.source === 'wired-music-cast-event' &&
      typeof event.data.type === 'string'
    ) {
      ipcRenderer.send('cast:playback-event', {
        type: event.data.type,
        currentTime: Number(event.data.currentTime) || 0,
        volume: Number.isFinite(Number(event.data.volume)) ? Number(event.data.volume) : undefined,
        muted: typeof event.data.muted === 'boolean' ? event.data.muted : undefined,
      });
    }
  });

  function readFirstText(selectors) {
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      if (!node) continue;
      const raw = (node.textContent || node.innerText || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (raw) return raw;
    }
    return '';
  }

  function cleanTrackTitle(str) {
    const t = typeof str === 'string' ? str.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (!t || t === 'YouTube Music' || t === 'Wired Music') return '';
    return t;
  }

  function extractTrackInfo() {
    if (
      (latestMainTrack && latestMainTrack.isAd) ||
      document.querySelector(
        '.html5-video-player.ad-showing, .html5-video-player.ad-interrupting'
      )
    ) {
      return null;
    }

    const domTitle = readFirstText([
      'ytmusic-player-bar .title',
      'ytmusic-player-bar yt-formatted-string.title',
      'ytmusic-player-bar .content-info-wrapper .title',
      '.title.ytmusic-player-bar',
    ]);

    const rawDomByline = readFirstText([
      'ytmusic-player-bar .byline',
      'ytmusic-player-bar .subtitle',
      'ytmusic-player-bar .content-info-wrapper .byline',
      'ytmusic-player-bar .content-info-wrapper .subtitle',
    ]);

    const bylineParts = rawDomByline
      .split('•')
      .map((s) => s.trim())
      .filter(Boolean);
    const domArtist = bylineParts[0] || rawDomByline || '';
    const domAlbum = bylineParts[1] || '';

    let domThumbnail = '';
    for (const sel of [
      'ytmusic-player-bar img.image',
      'ytmusic-player-bar .thumbnail-image-wrapper img',
      'ytmusic-player-bar .middle-controls img',
      'ytmusic-player-bar img[src*="googleusercontent.com"]',
      'ytmusic-player-bar img[src*="ytimg.com"]',
    ]) {
      const imgEl = document.querySelector(sel);
      if (imgEl && typeof imgEl.src === 'string' && imgEl.src.startsWith('https://')) {
        domThumbnail = imgEl.src.replace(/w\d+-h\d+/g, 'w544-h544');
        break;
      }
    }

    const ms = latestMainTrack && latestMainTrack.mediaSession;
    const vd = latestMainTrack && latestMainTrack.videoData;

    const title =
      cleanTrackTitle(ms && ms.title) ||
      cleanTrackTitle(domTitle) ||
      cleanTrackTitle(vd && vd.title);
    if (!title) return null;

    const artist =
      (ms && ms.artist) || domArtist || (vd && vd.author) || 'Wired Music';
    const album = (ms && ms.album) || domAlbum || '';

    let urlVideoId = '';
    const linkEl =
      document.querySelector('ytmusic-player-bar a.yt-simple-endpoint[href*="watch?v="]') ||
      document.querySelector('a.ytp-title-link[href*="watch?v="]');
    const rawHref = (linkEl && linkEl.href) || location.href;
    try {
      const parsed = new URL(rawHref, 'https://music.youtube.com');
      const vid = parsed.searchParams.get('v');
      if (vid) urlVideoId = vid.trim();
    } catch (_e) {}

    const videoId = (vd && vd.video_id) || urlVideoId || '';
    const songUrl = videoId ? `https://music.youtube.com/watch?v=${videoId}` : '';

    let thumbnail =
      (ms && ms.artwork) ||
      domThumbnail ||
      (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');
    if (thumbnail && thumbnail.startsWith('https://')) {
      thumbnail = thumbnail.replace(/w\d+-h\d+/g, 'w544-h544');
    }

    const video = document.querySelector('video');
    const barEl = document.querySelector('ytmusic-player-bar');
    const shuffleBtnEl = findBarControl(barEl, [
      '.shuffle',
      'button[aria-label*="Shuffle" i]',
      '[title*="Shuffle" i]',
    ]);
    const shuffle = Boolean(
      (barEl && barEl.hasAttribute('shuffle-on')) ||
        (shuffleBtnEl &&
          (shuffleBtnEl.getAttribute('aria-pressed') === 'true' ||
            shuffleBtnEl.getAttribute('aria-checked') === 'true'))
    );
    let repeatMode = 'NONE';
    if (barEl) {
      const attrMode = (barEl.getAttribute('repeat-mode') || '').toUpperCase();
      if (attrMode === 'ONE' || attrMode === 'ALL' || attrMode === 'NONE') {
        repeatMode = attrMode;
      } else {
        const repeatBtnEl = findBarControl(barEl, [
          '.repeat',
          'button[aria-label*="Repeat" i]',
          '[title*="Repeat" i]',
        ]);
        const repeatLbl = (
          (repeatBtnEl &&
            (repeatBtnEl.getAttribute('aria-label') || repeatBtnEl.getAttribute('title'))) ||
          ''
        ).toLowerCase();
        if (repeatLbl.includes('one') || repeatLbl.includes('repeat current')) {
          repeatMode = 'ONE';
        } else if (repeatLbl.includes('repeat all') || (repeatBtnEl && repeatBtnEl.getAttribute('aria-pressed') === 'true')) {
          repeatMode = 'ALL';
        }
      }
    }

    const isPlaying =
      latestMainTrack && typeof latestMainTrack.playerState === 'number'
        ? latestMainTrack.playerState === 1
        : Boolean(video && !video.paused && !video.ended);
    const currentTime =
      latestMainTrack && Number.isFinite(latestMainTrack.currentTime)
        ? latestMainTrack.currentTime
        : video && Number.isFinite(video.currentTime)
          ? video.currentTime
          : 0;
    const duration =
      latestMainTrack &&
      Number.isFinite(latestMainTrack.duration) &&
      latestMainTrack.duration > 0
        ? latestMainTrack.duration
        : video && Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : 0;
    const volume =
      latestMainTrack && Number.isFinite(latestMainTrack.volume)
        ? latestMainTrack.volume
        : video && Number.isFinite(video.volume)
          ? Math.max(0, Math.min(100, Math.round(video.volume * 100)))
          : 100;
    const muted =
      latestMainTrack && typeof latestMainTrack.muted === 'boolean'
        ? latestMainTrack.muted
        : Boolean(video && video.muted);

    const liked = Boolean(
      barEl &&
        ((() => {
          const renderer = barEl.querySelector('ytmusic-like-button-renderer');
          if (!renderer) return false;
          if ((renderer.getAttribute('like-status') || '').toUpperCase() === 'LIKE') {
            return true;
          }
          const likeBtn =
            renderer.querySelector('button[aria-label*="Like" i]:not([aria-label*="Dislike" i])') ||
            renderer.querySelector('#button-shape-like button') ||
            renderer.querySelector('.like button');
          return Boolean(likeBtn && likeBtn.getAttribute('aria-pressed') === 'true');
        })())
    );

    const hintsMatchVideo = Boolean(
      latestMainTrack &&
        latestMainTrack.videoData &&
        latestMainTrack.videoData.video_id === videoId
    );

    return {
      title,
      artist,
      album,
      videoId,
      thumbnail,
      isPlaying,
      currentTime,
      duration,
      songUrl,
      shuffle,
      repeatMode,
      liked,
      volume,
      muted,
      playerState:
        latestMainTrack && typeof latestMainTrack.playerState === 'number'
          ? latestMainTrack.playerState
          : null,
      streamGoogId:
        hintsMatchVideo && typeof latestMainTrack.streamGoogId === 'string'
          ? latestMainTrack.streamGoogId
          : '',
      streamAudioClens:
        hintsMatchVideo && Array.isArray(latestMainTrack.streamAudioClens)
          ? latestMainTrack.streamAudioClens
          : [],
    };
  }

  function reportTrack(force = false) {
    const track = extractTrackInfo();
    if (!track) return;

    const sig = `${track.title}::${track.artist}::${track.isPlaying}::${track.thumbnail}::${track.videoId}::${track.streamGoogId || ''}`;
    const now = Date.now();
    const expectedPos = lastWasPlaying
      ? lastReportedPosition + (now - lastReportWallTime) / 1000
      : lastReportedPosition;
    const drifted =
      track.isPlaying && Math.abs(track.currentTime - expectedPos) > 3;

    if (force || sig !== lastTrackSignature || drifted) {
      lastTrackSignature = sig;
      lastReportWallTime = now;
      lastReportedPosition = track.currentTime;
      lastWasPlaying = track.isPlaying;
      ipcRenderer.send('song-change', track);
    } else if (miniPlayerOpen) {
      ipcRenderer.send('mini-player:track-state', track);
    }
  }

  setInterval(() => {
    if (!miniPlayerOpen) {
      injectMiniPlayerButton();
    }
    reportTrack(false);
  }, 3000);

  // --- Zero-Latency Silent Fallback Ad Skipper & Anti-Pause (Stay Awake) ---
  let wasMutedBeforeAd = null;
  let adActive = false;
  const observedPlayers = new WeakSet();
  const observedVideos = new WeakSet();

  function handleAdState() {
    const player = document.querySelector('.html5-video-player');
    const video = document.querySelector('video');
    const isAd = Boolean(
      player &&
        (player.classList.contains('ad-showing') ||
          player.classList.contains('ad-interrupting'))
    );

    if (isAd) {
      if (!adActive && video) {
        wasMutedBeforeAd = video.muted;
        adActive = true;
      }

      if (video) {
        video.muted = true;
      }

      const skipBtn = document.querySelector(
        '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot button'
      );
      if (skipBtn) skipBtn.click();

      if (video) {
        if (
          Number.isFinite(video.duration) &&
          video.duration > 0 &&
          video.currentTime < video.duration - 0.1
        ) {
          video.currentTime = video.duration;
        }
        if (!video.paused) {
          video.playbackRate = 16;
        }
      }
    } else if (adActive) {
      adActive = false;
      if (video) {
        video.playbackRate = 1;
        if (wasMutedBeforeAd !== null) {
          video.muted = wasMutedBeforeAd;
        }
      }
      wasMutedBeforeAd = null;
    }
  }

  function attachAdWatchers() {
    const player = document.querySelector('.html5-video-player');
    if (player && !observedPlayers.has(player)) {
      observedPlayers.add(player);
      const classObserver = new MutationObserver(() => {
        handleAdState();
      });
      classObserver.observe(player, {
        attributes: true,
        attributeFilter: ['class'],
      });
      handleAdState();
    }

    const video = document.querySelector('video');
    if (video && !observedVideos.has(video)) {
      observedVideos.add(video);
      for (const evtName of [
        'loadstart',
        'loadedmetadata',
        'durationchange',
        'play',
        'timeupdate',
      ]) {
        video.addEventListener(evtName, handleAdState);
      }
      for (const rpcEvt of ['play', 'pause', 'seeked', 'loadeddata', 'playing']) {
        video.addEventListener(rpcEvt, () => {
          window.dispatchEvent(new Event('wm-request-track-sync'));
          reportTrack(true);
        });
      }
      handleAdState();
    }
  }

  setInterval(() => {
    attachAdWatchers();
    handleAdState();

    const continueBtn =
      document.querySelector('yt-confirm-dialog-renderer #confirm-button') ||
      document.querySelector('.ytp-pause-overlay .ytp-button');
    if (continueBtn && continueBtn.offsetParent !== null) {
      continueBtn.click();
    }
  }, 2000);

  // --- Bootstrap Branding & Theme UI ---
  async function initWiredUI() {
    try {
      branding = await ipcRenderer.invoke('branding:get');
      themeState = await ipcRenderer.invoke('themes:get-state');
      const [nextUpdater, nextCast] = await Promise.all([
        ipcRenderer.invoke('updater:get-status').catch(() => null),
        ipcRenderer.invoke('cast:get-state').catch(() => null),
      ]);
      if (nextUpdater) updaterState = nextUpdater;
      if (nextCast) castState = nextCast;
    } catch (err) {
      console.error('Wired Music init IPC error:', err);
    }

    ipcRenderer
      .invoke('changelog:get-pending')
      .then((pending) => {
        if (pending && pending.shouldShow && pending.entry) {
          setTimeout(() => {
            if (!whatsNewOpen && !studioOpen && !castModalOpen) {
              openWhatsNewModal(pending, true);
            }
          }, 650);
        }
      })
      .catch(() => {});

    const syncDom = () => {
      applyFavicon();
      injectWiredLogo();
      injectThemeTriggerButton();
      injectMiniPlayerButton();
      syncCastButtonState();
      attachAdWatchers();
      renderUpdatePopup();
    };
    syncDomCallback = syncDom;

    syncDom();

    let domSyncTimer = null;
    const scheduleDomSync = () => {
      if (domSyncTimer) return;
      domSyncTimer = setTimeout(() => {
        domSyncTimer = null;
        attachAdWatchers();
        if (miniPlayerOpen) return;
        injectWiredLogo();
        injectThemeTriggerButton();
        injectMiniPlayerButton();
        syncCastButtonState();
      }, 220);
    };

    const observer = new MutationObserver(() => {
      scheduleDomSync();
    });

    const target = document.body || document.documentElement;
    if (target) {
      observer.observe(target, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initWiredUI, { once: true });
  } else {
    initWiredUI();
  }
}
