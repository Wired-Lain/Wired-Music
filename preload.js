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

  let branding = { appName: 'Wired Music', logoDataUrl: '', version: '', platform: '' };
  let windowState = {
    isMaximized: false,
    isFullScreen: false,
    canGoBack: false,
    canGoForward: false,
    version: '',
    platform: '',
  };
  let latestTitleBarTrack = null;
  let themeState = {
    activeThemeId: 'wired-neon',
    activeTheme: null,
    builtInThemes: [],
    customThemes: [],
    globalEffects: { accentGlow: true },
  };
  let themeFilterMode = 'all'; // 'all' | 'dark' | 'light'
  let openSelectCloseFn = null;

  let studioOpen = false;
  let activeTab = 'browse'; // 'browse' | 'editor' | 'lyrics' | 'shared-links' | 'shortcuts' | 'rpc' | 'updates'
  let sharedLinksConfig = { openMode: 'ask', replaceShareLinks: true };
  let sharedLinksDraftUrl = '';
  let sharedLinkModalOpen = false;
  let sharedLinkPendingResolve = null;
  let shortcutsState = { enabled: true, rows: [] };
  let shortcutCapturingId = null;
  let suppressShortcutBlur = false;
  let shortcutErrorById = {};
  let shortcutResetConfirmOpen = false;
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
    currentVersion: '4.1.0',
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
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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

  function createLyricsSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const d of [
      'M9 18V5l12-2v13',
      'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
      'M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    ]) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function createLinkSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const d of [
      'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
      'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
    ]) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function createUpdateSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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

  function makeTbSvg(buildFn) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    buildFn(svg, ns);
    return svg;
  }

  function createBackSvg() {
    return makeTbSvg((svg, ns) => {
      for (const d of ['M19 12H5', 'M12 19l-7-7 7-7']) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
    });
  }

  function createWinMinSvg() {
    return makeTbSvg((svg, ns) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M5 12h14');
      svg.appendChild(p);
    });
  }

  function createWinMaxSvg() {
    return makeTbSvg((svg, ns) => {
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '5');
      rect.setAttribute('y', '5');
      rect.setAttribute('width', '14');
      rect.setAttribute('height', '14');
      rect.setAttribute('rx', '2');
      svg.appendChild(rect);
    });
  }

  function createWinRestoreSvg() {
    return makeTbSvg((svg, ns) => {
      const r1 = document.createElementNS(ns, 'rect');
      r1.setAttribute('x', '8');
      r1.setAttribute('y', '4');
      r1.setAttribute('width', '12');
      r1.setAttribute('height', '12');
      r1.setAttribute('rx', '1.8');
      svg.appendChild(r1);
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M16 16v2.2A1.8 1.8 0 0 1 14.2 20H5.8A1.8 1.8 0 0 1 4 18.2V9.8A1.8 1.8 0 0 1 5.8 8H8');
      svg.appendChild(p);
    });
  }

  function createWinCloseSvg() {
    return makeTbSvg((svg, ns) => {
      for (const d of ['M18 6L6 18', 'M6 6l12 12']) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
    });
  }

  function createGithubSvg() {
    return makeTbSvg((svg, ns) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute(
        'd',
        'M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22'
      );
      svg.appendChild(p);
    });
  }

  function createSparklesSvg() {
    return makeTbSvg((svg, ns) => {
      for (const d of [
        'M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z',
        'M5 3v4',
        'M3 5h4',
        'M19 17v4',
        'M17 19h4',
      ]) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
    });
  }

  function createKeyboardSvg() {
    return makeTbSvg((svg, ns) => {
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '2');
      rect.setAttribute('y', '4');
      rect.setAttribute('width', '20');
      rect.setAttribute('height', '16');
      rect.setAttribute('rx', '2');
      svg.appendChild(rect);
      for (const [cx, cy] of [
        ['6', '9'],
        ['10', '9'],
        ['14', '9'],
        ['18', '9'],
        ['6', '13'],
        ['10', '13'],
        ['14', '13'],
        ['18', '13'],
      ]) {
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', cx);
        c.setAttribute('cy', cy);
        c.setAttribute('r', '0.75');
        c.setAttribute('fill', 'currentColor');
        svg.appendChild(c);
      }
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M7 16h10');
      svg.appendChild(p);
    });
  }

  function createEditSvg() {
    return makeTbSvg((svg, ns) => {
      for (const d of [
        'M12 20h9',
        'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z',
      ]) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
    });
  }

  function createExportSvg() {
    return makeTbSvg((svg, ns) => {
      for (const d of [
        'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
        'M17 8l-5-5-5 5',
        'M12 3v12',
      ]) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
    });
  }

  function createTrashSvg() {
    return makeTbSvg((svg, ns) => {
      for (const d of [
        'M3 6h18',
        'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
      ]) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
    });
  }

  function createChevronRightSvg() {
    return makeTbSvg((svg, ns) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M9 18l6-6-6-6');
      svg.appendChild(p);
    });
  }

  function createChevronDownSvg() {
    return makeTbSvg((svg, ns) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M6 9l6 6 6-6');
      svg.appendChild(p);
    });
  }

  if (!window.__wmSelectOutsideBound) {
    window.__wmSelectOutsideBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (openSelectCloseFn && e.target && !e.target.closest('.wm-select-wrap')) {
        openSelectCloseFn();
      }
    });
  }

  function buildThemedSelect(opts = {}) {
    const options = Array.isArray(opts.options) ? opts.options : [];
    let currentVal = opts.value !== undefined && opts.value !== null ? String(opts.value) : '';
    const findLabel = (val) => {
      const match = options.find((o) => String(o.value) === val);
      return match ? match.label : opts.placeholder || 'Select...';
    };

    const labelSpan = el('span', {
      className: 'wm-select-label',
      textContent: findLabel(currentVal),
    });

    const triggerAttrs = {
      type: 'button',
      className: 'wm-select-trigger',
      'aria-haspopup': 'listbox',
      'aria-expanded': 'false',
    };
    if (opts.ariaLabel) triggerAttrs['aria-label'] = opts.ariaLabel;

    const trigger = el('button', triggerAttrs, [
      labelSpan,
      el('span', { className: 'wm-select-chevron' }, [createChevronDownSvg()]),
    ]);

    const menu = el('div', { className: 'wm-select-menu', role: 'listbox' });
    const wrapAttrs = {
      className: 'wm-select-wrap',
      'data-select-value': currentVal,
    };
    if (opts.maxWidth) {
      wrapAttrs.style = { maxWidth: opts.maxWidth };
    }
    const wrap = el('div', wrapAttrs, [trigger, menu]);

    const closeMenu = () => {
      wrap.classList.remove('wm-open');
      trigger.setAttribute('aria-expanded', 'false');
      if (openSelectCloseFn === closeMenu) {
        openSelectCloseFn = null;
      }
    };

    const optionButtons = options.map((opt) => {
      const optVal = String(opt.value);
      const isSel = optVal === currentVal;
      const btn = el(
        'button',
        {
          type: 'button',
          role: 'option',
          className: `wm-select-option${isSel ? ' wm-selected' : ''}`,
          'aria-selected': isSel ? 'true' : 'false',
          'data-value': optVal,
          onClick: (e) => {
            e.stopPropagation();
            currentVal = optVal;
            wrap.setAttribute('data-select-value', optVal);
            labelSpan.textContent = opt.label;
            optionButtons.forEach((b) => {
              const sel = b.getAttribute('data-value') === optVal;
              b.classList.toggle('wm-selected', sel);
              b.setAttribute('aria-selected', sel ? 'true' : 'false');
            });
            closeMenu();
            if (typeof opts.onChange === 'function') {
              opts.onChange(optVal);
            }
          },
        },
        [
          el('span', { textContent: opt.label }),
          el('span', { className: 'wm-select-option-check', textContent: '✓' }),
        ]
      );
      return btn;
    });
    optionButtons.forEach((b) => menu.appendChild(b));

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !wrap.classList.contains('wm-open');
      if (openSelectCloseFn && openSelectCloseFn !== closeMenu) {
        openSelectCloseFn();
      }
      if (willOpen) {
        wrap.classList.add('wm-open');
        trigger.setAttribute('aria-expanded', 'true');
        openSelectCloseFn = closeMenu;
      } else {
        closeMenu();
      }
    });

    return wrap;
  }

  function buildSwitch(checked, onChange, opts = {}) {
    const inputAttrs = {
      type: 'checkbox',
      checked: Boolean(checked),
      disabled: Boolean(opts.disabled),
      onChange: (e) => {
        if (typeof onChange === 'function') onChange(Boolean(e.target.checked), e);
      },
    };
    if (opts.ariaLabel) inputAttrs['aria-label'] = opts.ariaLabel;
    if (opts.dataAttr && opts.dataAttrValue !== undefined) {
      inputAttrs[opts.dataAttr] = opts.dataAttrValue;
    }
    return el(
      'label',
      {
        className: `wm-switch${opts.small ? ' wm-switch-sm' : ''}`,
        onClick: (e) => e.stopPropagation(),
      },
      [el('input', inputAttrs), el('span', { className: 'wm-switch-slider' })]
    );
  }

  function buildSwitchRow(opts) {
    const textChildren = [el('strong', { textContent: opts.title })];
    if (opts.description) {
      textChildren.push(el('span', { textContent: opts.description }));
    }
    const rowAttrs = { className: 'wm-setting-row' };
    if (opts.dataAttr && opts.dataAttrValue !== undefined) {
      rowAttrs[opts.dataAttr] = opts.dataAttrValue;
    }
    return el('div', rowAttrs, [
      el('div', { className: 'wm-toggle-text' }, textChildren),
      buildSwitch(opts.checked, opts.onChange, {
        small: opts.small,
        disabled: opts.disabled,
        ariaLabel: opts.ariaLabel || opts.title,
        dataAttr: opts.inputDataAttr,
        dataAttrValue: opts.inputDataAttrValue,
      }),
    ]);
  }

  function buildSettingsGroup(opts, children = []) {
    const groupNodes = [];
    if (opts && (opts.title || opts.description || opts.headerRight)) {
      const titleWrap = el('div', {}, [
        opts.title ? el('h3', { className: 'wm-group-title', textContent: opts.title }) : null,
        opts.description ? el('p', { className: 'wm-group-desc', textContent: opts.description }) : null,
      ]);
      groupNodes.push(
        el('div', { className: 'wm-group-header' }, [titleWrap, opts.headerRight || null])
      );
    }
    const list = Array.isArray(children) ? children.filter(Boolean) : [children].filter(Boolean);
    if (list.length > 0) {
      groupNodes.push(el('div', { className: 'wm-settings-card' }, list));
    }
    return el('section', { className: 'wm-settings-group' }, groupNodes);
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
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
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

  function isDarwinPlatform() {
    const p = (windowState && windowState.platform) || (branding && branding.platform) || '';
    if (p) return p === 'darwin';
    return typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || '');
  }

  function syncMiniPlayerButtonState() {
    const tbMiniBtn = document.getElementById('wm-tb-mini');
    if (tbMiniBtn) {
      const accelLabel = isDarwinPlatform() ? 'Cmd+Shift+M' : 'Ctrl+Shift+M';
      tbMiniBtn.classList.toggle('wm-active', miniPlayerOpen);
      tbMiniBtn.title = miniPlayerOpen
        ? `Close Mini Player (${accelLabel})`
        : `Mini Player (${accelLabel})`;
    }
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
    suppressShortcutBlur = true;
    try {
      while (root.firstChild) {
        root.removeChild(root.firstChild);
      }
    } finally {
      suppressShortcutBlur = false;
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
      const darwin = isDarwinPlatform();
      titleText = 'Update Ready';
      msgText = darwin
        ? `Wired Music v${ver} is downloaded. Open the .dmg installer now?`
        : `Wired Music v${ver} is ready. Restart now to install?`;
      actionButtons = [
        el('button', {
          type: 'button',
          className: 'wm-update-popup-btn wm-update-popup-btn-primary',
          textContent: darwin ? 'Open Installer' : 'Restart & Install',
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

  function setShortcutCapturing(nextId) {
    const wasCapturing = shortcutCapturingId !== null;
    shortcutCapturingId = nextId || null;
    const nowCapturing = shortcutCapturingId !== null;
    if (wasCapturing !== nowCapturing) {
      ipcRenderer.invoke('shortcuts:set-capturing', nowCapturing).catch(() => {});
    }
  }

  function shortcutDisplayParts(raw) {
    if (!raw) return [];
    const darwin = isDarwinPlatform();
    const tokens = String(raw).split('+').map((t) => t.trim()).filter(Boolean);
    return tokens.map((tok) => {
      const lower = tok.toLowerCase();
      if (lower === 'commandorcontrol' || lower === 'cmdorctrl') {
        return darwin ? 'Cmd' : 'Ctrl';
      }
      if (lower === 'control' || lower === 'ctrl') {
        return 'Ctrl';
      }
      if (lower === 'alt' || lower === 'option') return darwin ? 'Option' : 'Alt';
      if (lower === 'shift') return 'Shift';
      if (lower === 'super' || lower === 'meta' || lower === 'win' || lower === 'windows' || lower === 'command' || lower === 'cmd') {
        return darwin ? 'Cmd' : 'Win';
      }
      return tok;
    });
  }

  function shortcutFromKeyEvent(ev) {
    if (!ev || !ev.key) return null;
    const lower = String(ev.key).toLowerCase();
    if (['control', 'shift', 'alt', 'meta', 'os'].includes(lower)) return null;
    const aliasMap = {
      ' ': 'Space',
      Spacebar: 'Space',
      ArrowLeft: 'Left',
      ArrowRight: 'Right',
      ArrowUp: 'Up',
      ArrowDown: 'Down',
      Esc: 'Escape',
      Escape: 'Escape',
      Enter: 'Enter',
      Return: 'Enter',
      Tab: 'Tab',
      Backspace: 'Backspace',
      Delete: 'Delete',
      Home: 'Home',
      End: 'End',
      PageUp: 'PageUp',
      PageDown: 'PageDown',
      Insert: 'Insert',
      '+': 'Plus',
      '-': 'Minus',
    };
    let key = aliasMap[ev.key] || ev.key;
    if (key.length === 1) key = key.toUpperCase();
    else if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(key)) key = key.toUpperCase();
    else key = key[0].toUpperCase() + key.slice(1);

    const mods = [];
    if (isDarwinPlatform()) {
      if (ev.metaKey) mods.push('CommandOrControl');
      if (ev.ctrlKey) mods.push('Ctrl');
    } else {
      if (ev.ctrlKey) mods.push('CommandOrControl');
      if (ev.metaKey) mods.push('Super');
    }
    if (ev.altKey) mods.push('Alt');
    if (ev.shiftKey) mods.push('Shift');
    mods.push(key);
    return mods.join('+');
  }

  function syncCustomTitleBar() {
    const isDomFs = Boolean(
      document.fullscreenElement ||
        document.querySelector('ytmusic-app[is-fullscreen], ytmusic-app-layout[player-fullscreened], ytmusic-player[player-ui-state="FULLSCREEN"]')
    );
    document.documentElement.classList.toggle('wm-fullscreen', Boolean(windowState.isFullScreen || isDomFs));
    document.documentElement.classList.toggle('wm-platform-darwin', isDarwinPlatform());

    const bar = document.getElementById('wm-titlebar');
    if (!bar) return;

    const backBtn = document.getElementById('wm-tb-back');
    if (backBtn) {
      backBtn.disabled = !windowState.canGoBack;
    }

    const verEl = bar.querySelector('.wm-tb-version');
    const verText = windowState.version || branding.version || (updaterState && updaterState.currentVersion) || '';
    if (verEl) {
      verEl.textContent = verText ? `v${verText}` : '';
      verEl.hidden = !verText;
    }

    const logoImg = bar.querySelector('.wm-tb-logo');
    if (logoImg && branding.logoDataUrl && logoImg.src !== branding.logoDataUrl) {
      logoImg.src = branding.logoDataUrl;
    }

    const maxBtn = document.getElementById('wm-tb-max');
    if (maxBtn) {
      const nextMode = windowState.isMaximized ? 'restore' : 'maximize';
      if (maxBtn.dataset.mode !== nextMode) {
        maxBtn.dataset.mode = nextMode;
        while (maxBtn.firstChild) maxBtn.removeChild(maxBtn.firstChild);
        maxBtn.appendChild(windowState.isMaximized ? createWinRestoreSvg() : createWinMaxSvg());
      }
      maxBtn.title = windowState.isMaximized ? 'Restore' : 'Maximize';
      maxBtn.setAttribute('aria-label', windowState.isMaximized ? 'Restore Window' : 'Maximize Window');
    }

    const rpcDot = bar.querySelector('.wm-tb-rpc-dot');
    if (rpcDot) {
      rpcDot.classList.toggle('wm-connected', Boolean(rpcState && rpcState.enabled && rpcState.state === 'connected'));
      rpcDot.classList.toggle('wm-error', Boolean(rpcState && rpcState.enabled && rpcState.state === 'error'));
    }

    const npBtn = document.getElementById('wm-tb-now-playing');
    const npText = bar.querySelector('.wm-tb-np-text');
    if (npBtn && npText) {
      if (latestTitleBarTrack && latestTitleBarTrack.title) {
        npBtn.hidden = false;
        npBtn.classList.toggle('wm-playing', Boolean(latestTitleBarTrack.isPlaying));
        const artistSuffix = latestTitleBarTrack.artist ? ` — ${latestTitleBarTrack.artist}` : '';
        npText.textContent = `${latestTitleBarTrack.title}${artistSuffix}`;
        npBtn.title = npText.textContent;
      } else {
        npBtn.hidden = true;
        npBtn.classList.remove('wm-playing');
        npText.textContent = '';
      }
    }
  }

  function injectCustomTitleBar() {
    if (!document.documentElement) return;
    // Remove legacy navbar trigger button if present so Settings lives cleanly in Custom Title Bar
    const legacyNavBtn = document.querySelector('ytmusic-nav-bar .wm-theme-trigger-btn');
    if (legacyNavBtn) legacyNavBtn.remove();

    let bar = document.getElementById('wm-titlebar');
    if (bar) {
      syncCustomTitleBar();
      return;
    }

    const backBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-back',
        className: 'wm-tb-btn',
        title: 'Back',
        'aria-label': 'Go Back',
        disabled: !windowState.canGoBack,
        onClick: () => ipcRenderer.invoke('window:go-back').catch(() => {}),
      },
      [createBackSvg()]
    );

    const verStr = windowState.version || branding.version || '';
    const brandChip = el('div', { className: 'wm-tb-brand' }, [
      el('img', {
        className: 'wm-tb-logo',
        src: branding.logoDataUrl || '',
        alt: 'Wired Music',
      }),
      el('span', { className: 'wm-tb-title', textContent: 'Wired Music' }),
      el('span', {
        className: 'wm-tb-version',
        textContent: verStr ? `v${verStr}` : '',
        hidden: !verStr,
      }),
    ]);

    const nowPlayingBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-now-playing',
        className: 'wm-tb-now-playing',
        hidden: true,
        onClick: () => {
          const toggle =
            document.querySelector('ytmusic-player-bar .toggle-player-page-button') ||
            document.querySelector('ytmusic-player-bar .middle-controls');
          if (toggle) toggle.click();
        },
      },
      [
        el('span', { className: 'wm-tb-np-dot' }),
        el('span', { className: 'wm-tb-np-text' }),
      ]
    );

    const miniBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-mini',
        className: 'wm-tb-btn',
        title: 'Mini Player',
        'aria-label': 'Open Mini Player',
        onClick: () => ipcRenderer.invoke('mini-player:toggle').catch(() => {}),
      },
      [createMiniPlayerSvg()]
    );

    const rpcBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-rpc',
        className: 'wm-tb-btn',
        title: 'Discord Rich Presence',
        'aria-label': 'Open Discord Rich Presence Settings',
        onClick: () => {
          activeTab = 'rpc';
          openStudio();
        },
      },
      [createDiscordSvg(), el('span', { className: 'wm-tb-rpc-dot' })]
    );

    const settingsBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-settings',
        className: 'wm-tb-btn wm-theme-trigger-btn',
        title: 'Wired Music Settings',
        'aria-label': 'Open Wired Music Settings',
        onClick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleStudio();
        },
        onKeydown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            toggleStudio();
          }
        },
      },
      [createSettingsSvg()]
    );

    const minBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-min',
        className: 'wm-tb-btn wm-tb-win-btn',
        title: 'Minimize',
        'aria-label': 'Minimize Window',
        onClick: () => ipcRenderer.invoke('window:minimize').catch(() => {}),
      },
      [createWinMinSvg()]
    );

    const maxBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-max',
        className: 'wm-tb-btn wm-tb-win-btn',
        'data-mode': 'maximize',
        title: 'Maximize',
        'aria-label': 'Maximize Window',
        onClick: () => ipcRenderer.invoke('window:maximize-toggle').catch(() => {}),
      },
      [createWinMaxSvg()]
    );

    const closeBtn = el(
      'button',
      {
        type: 'button',
        id: 'wm-tb-close',
        className: 'wm-tb-btn wm-tb-win-btn wm-tb-close',
        title: 'Close',
        'aria-label': 'Close Window',
        onClick: () => ipcRenderer.invoke('window:close').catch(() => {}),
      },
      [createWinCloseSvg()]
    );

    bar = el('div', { id: 'wm-titlebar', role: 'banner' }, [
      el('div', { className: 'wm-tb-left' }, [backBtn, brandChip, nowPlayingBtn]),
      el('div', { className: 'wm-tb-right' }, [
        miniBtn,
        rpcBtn,
        settingsBtn,
        el('div', { className: 'wm-tb-divider' }),
        minBtn,
        maxBtn,
        closeBtn,
      ]),
    ]);

    document.documentElement.appendChild(bar);
    syncCustomTitleBar();
  }

  function injectThemeTriggerButton() {
    injectCustomTitleBar();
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
        el(
          'button',
          {
            type: 'button',
            className: 'wm-card-icon-btn',
            title: `Customize ${theme.name}`,
            'aria-label': `Customize ${theme.name}`,
            onClick: (e) => {
              e.stopPropagation();
              startEditorFromTheme(theme, false);
            },
          },
          [createEditSvg()]
        )
      );
    } else {
      actions.push(
        el(
          'button',
          {
            type: 'button',
            className: 'wm-card-icon-btn',
            title: `Edit ${theme.name}`,
            'aria-label': `Edit ${theme.name}`,
            onClick: (e) => {
              e.stopPropagation();
              startEditorFromTheme(theme, true);
            },
          },
          [createEditSvg()]
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'wm-card-icon-btn',
            title: `Export ${theme.name}`,
            'aria-label': `Export ${theme.name}`,
            onClick: async (e) => {
              e.stopPropagation();
              const res = await ipcRenderer.invoke('themes:export-theme', theme);
              if (res && !res.canceled) {
                showToast(`Exported "${theme.name}"`);
              }
            },
          },
          [createExportSvg()]
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'wm-card-icon-btn wm-danger',
            title: `Delete ${theme.name}`,
            'aria-label': `Delete ${theme.name}`,
            onClick: async (e) => {
              e.stopPropagation();
              themeState = await ipcRenderer.invoke('themes:delete', theme.id);
              showToast(`Deleted "${theme.name}"`);
              renderStudio();
            },
          },
          [createTrashSvg()]
        )
      );
    }

    return el(
      'div',
      {
        className: `wm-theme-card${isActive ? ' wm-selected' : ''}`,
        title: theme.description ? `${theme.name} — ${theme.description}` : theme.name,
        onClick: async () => {
          themeState = await ipcRenderer.invoke('themes:select', theme.id);
          showToast(`Applied "${theme.name}"`);
          renderStudio();
        },
      },
      [
        previewBox,
        el('div', { className: 'wm-card-footer' }, [
          el('div', { className: 'wm-card-name', textContent: theme.name }),
          el('div', { className: 'wm-card-icon-actions' }, actions),
        ]),
      ]
    );
  }

  function buildBrowseBody() {
    const container = el('div');
    const globalFx = themeState.globalEffects || { accentGlow: true };

    const updateGlobalEffect = async (patch, toastMsg) => {
      try {
        const next = await ipcRenderer.invoke('themes:update-global-effects', patch);
        if (next) themeState = next;
        showToast(toastMsg);
        renderStudio();
      } catch (_e) {
        showToast('Failed to update visual effect');
      }
    };

    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Visual Effects',
          description: 'Applied globally across every theme',
        },
        [
          buildSwitchRow({
            title: 'Accent glow',
            description: 'Soft accent glow on progress bars, active highlights, and controls',
            checked: globalFx.accentGlow !== false,
            dataAttr: 'data-global-effect',
            dataAttrValue: 'accentGlow',
            onChange: (nextVal) =>
              updateGlobalEffect(
                { accentGlow: nextVal },
                nextVal ? 'Accent glow enabled' : 'Accent glow disabled'
              ),
          }),
        ]
      )
    );

    const filterPills = el('div', { className: 'wm-theme-filter-pills' }, [
      el('button', {
        type: 'button',
        className: `wm-theme-filter-btn${themeFilterMode === 'all' ? ' wm-active' : ''}`,
        textContent: 'All',
        onClick: () => {
          themeFilterMode = 'all';
          renderStudio();
        },
      }),
      el('button', {
        type: 'button',
        className: `wm-theme-filter-btn${themeFilterMode === 'dark' ? ' wm-active' : ''}`,
        textContent: 'Dark',
        onClick: () => {
          themeFilterMode = 'dark';
          renderStudio();
        },
      }),
      el('button', {
        type: 'button',
        className: `wm-theme-filter-btn${themeFilterMode === 'light' ? ' wm-active' : ''}`,
        textContent: 'Light',
        onClick: () => {
          themeFilterMode = 'light';
          renderStudio();
        },
      }),
    ]);

    const matchesFilter = (t) => {
      if (themeFilterMode === 'light') return t.mode === 'light';
      if (themeFilterMode === 'dark') return t.mode !== 'light';
      return true;
    };

    const customList = (themeState.customThemes || []).filter(matchesFilter);
    const allBuiltIn = themeState.builtInThemes || [];
    const darkBuiltIn = allBuiltIn.filter((t) => t.mode !== 'light' && matchesFilter(t));
    const lightBuiltIn = allBuiltIn.filter((t) => t.mode === 'light' && matchesFilter(t));

    if (customList.length > 0) {
      container.appendChild(
        el('div', { className: 'wm-section-head' }, [
          el('div', { className: 'wm-section-label', textContent: 'Your Custom Themes' }),
          filterPills,
        ])
      );
      container.appendChild(
        el(
          'div',
          { className: 'wm-theme-grid' },
          customList.map((t) => buildThemeCard(t))
        )
      );
    }

    if (darkBuiltIn.length > 0) {
      container.appendChild(
        customList.length === 0
          ? el('div', { className: 'wm-section-head' }, [
              el('div', { className: 'wm-section-label', textContent: 'Dark Themes' }),
              filterPills,
            ])
          : el('div', { className: 'wm-section-label', textContent: 'Dark Themes' })
      );
      container.appendChild(
        el(
          'div',
          { className: 'wm-theme-grid' },
          darkBuiltIn.map((t) => buildThemeCard(t))
        )
      );
    }

    if (lightBuiltIn.length > 0) {
      container.appendChild(
        customList.length === 0 && darkBuiltIn.length === 0
          ? el('div', { className: 'wm-section-head' }, [
              el('div', { className: 'wm-section-label', textContent: 'Light Themes' }),
              filterPills,
            ])
          : el('div', { className: 'wm-section-label', textContent: 'Light Themes' })
      );
      container.appendChild(
        el(
          'div',
          { className: 'wm-theme-grid' },
          lightBuiltIn.map((t) => buildThemeCard(t))
        )
      );
    }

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

    // Live Mini App Preview
    const bpWallpaper = el('div', { className: 'wm-bp-wallpaper' });
    const bpHairline = el('div', { className: 'wm-bp-hairline' });
    const bpBrand = el('span', { className: 'wm-bp-brand', textContent: 'Wired Music' });
    const bpDots = [0, 1, 2].map(() => el('span', { className: 'wm-bp-dot' }));
    const bpTitlebar = el('div', { className: 'wm-bp-titlebar' }, [
      bpHairline,
      bpBrand,
      el('div', { className: 'wm-bp-dots' }, bpDots),
    ]);
    const bpNavActive = el('div', { className: 'wm-bp-nav-pill' });
    const bpNavMuted1 = el('div', { className: 'wm-bp-nav-pill' });
    const bpNavMuted2 = el('div', { className: 'wm-bp-nav-pill' });
    const bpSidebar = el('div', { className: 'wm-bp-sidebar' }, [
      bpNavActive,
      bpNavMuted1,
      bpNavMuted2,
    ]);
    const bpSearch = el('div', { className: 'wm-bp-search', textContent: 'Search songs, artists...' });
    const bpCards = [0, 1, 2].map((idx) =>
      el('div', { className: 'wm-bp-mini-card' }, [
        el('div', { className: 'wm-bp-line-primary' }),
        el('div', {
          className: 'wm-bp-line-muted',
          style: { width: idx === 1 ? '64%' : '50%' },
        }),
      ])
    );
    const bpMain = el('div', { className: 'wm-bp-main' }, [
      bpSearch,
      el('div', { className: 'wm-bp-cards' }, bpCards),
    ]);
    const bpBody = el('div', { className: 'wm-bp-body' }, [bpSidebar, bpMain]);
    const bpPlay = el('div', { className: 'wm-bp-play' });
    const bpProgressFill = el('div', { className: 'wm-bp-progress-fill' });
    const bpPlayer = el('div', { className: 'wm-bp-player' }, [
      bpPlay,
      el('div', { className: 'wm-bp-progress-track' }, [bpProgressFill]),
    ]);
    const previewCard = el('div', { className: 'wm-builder-preview' }, [
      bpWallpaper,
      bpTitlebar,
      bpBody,
      bpPlayer,
    ]);

    const syncBuilderPreview = () => {
      const c = editorDraft.colors || {};
      const fx = editorDraft.effects || {};
      const globalFx = themeState.globalEffects || { accentGlow: true };
      const bg = c.bg || '#0b0812';
      const surface = c.surface || '#151022';
      const surfaceHover = c.surfaceHover || '#221a36';
      const playerBar = c.playerBar || '#100c1c';
      const accent = c.accent || '#ff477e';
      const accent2 = c.accentSecondary || accent;
      const text = c.text || '#f8f4ff';
      const textMuted = c.textMuted || '#a698c2';

      previewCard.style.background = `linear-gradient(155deg, ${surface} 0%, ${bg} 100%)`;
      bpTitlebar.style.backgroundColor = playerBar;
      bpHairline.style.background = `linear-gradient(90deg, ${accent}, ${accent2})`;
      bpBrand.style.color = text;
      bpDots.forEach((d) => {
        d.style.backgroundColor = textMuted;
      });
      bpSidebar.style.backgroundColor = surface;
      bpNavActive.style.backgroundColor = accent;
      bpNavMuted1.style.backgroundColor = surfaceHover;
      bpNavMuted2.style.backgroundColor = surfaceHover;
      bpSearch.style.backgroundColor = surface;
      bpSearch.style.color = textMuted;

      bpCards.forEach((card, idx) => {
        card.style.backgroundColor = idx === 0 ? surfaceHover : surface;
        const primaryLine = card.querySelector('.wm-bp-line-primary');
        const mutedLine = card.querySelector('.wm-bp-line-muted');
        if (primaryLine) primaryLine.style.backgroundColor = idx === 0 ? accent : text;
        if (mutedLine) mutedLine.style.backgroundColor = textMuted;
      });

      bpPlayer.style.backgroundColor = playerBar;
      bpPlay.style.backgroundColor = accent;
      bpProgressFill.style.background = `linear-gradient(90deg, ${accent}, ${accent2})`;
      bpProgressFill.style.boxShadow =
        globalFx.accentGlow !== false ? `0 0 8px ${accent}` : 'none';

      if (fx.wallpaperUrl) {
        bpWallpaper.style.backgroundImage = `url("${fx.wallpaperUrl}")`;
        bpWallpaper.style.opacity = String(fx.wallpaperOpacity ?? 0.24);
        bpWallpaper.style.filter = `blur(${Math.min(14, Number(fx.wallpaperBlur ?? 8))}px)`;
      } else {
        bpWallpaper.style.backgroundImage = 'none';
        bpWallpaper.style.opacity = '0';
      }
    };

    syncBuilderPreview();
    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Live Theme Preview',
          description: 'Preview your palette, wallpaper, and accent bars in real time',
        },
        [el('div', { className: 'wm-card-pad' }, [previewCard])]
      )
    );

    const colorRefs = {};

    // Start from Preset + Name & Description card
    const builtIns = themeState.builtInThemes || [];
    const presetSelect = buildThemedSelect({
      value: '',
      placeholder: 'Choose a preset palette...',
      ariaLabel: 'Start from preset',
      maxWidth: '220px',
      options: builtIns.map((t) => ({ value: t.id, label: t.name })),
      onChange: (pickedId) => {
        const picked = builtIns.find((t) => t.id === pickedId);
        if (!picked) return;
        editorDraft.colors = { ...picked.colors };
        editorDraft.mode = picked.mode || 'dark';
        for (const field of COLOR_FIELDS) {
          const val = editorDraft.colors[field.key] || '#000000';
          if (colorRefs[field.key]) {
            colorRefs[field.key].picker.value = val;
            colorRefs[field.key].hexInput.value = val;
          }
        }
        syncBuilderPreview();
        scheduleLivePreview(editorDraft);
        showToast(`Loaded colors from "${picked.name}"`);
      },
    });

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

    container.appendChild(
      buildSettingsGroup({ title: 'Identity & Base Preset' }, [
        el('div', { className: 'wm-setting-row' }, [
          el('div', { className: 'wm-toggle-text' }, [
            el('strong', { textContent: 'Start from preset' }),
            el('span', { textContent: 'Load palette colors from any built-in light or dark preset' }),
          ]),
          presetSelect,
        ]),
        el('div', { className: 'wm-card-pad' }, [topGrid]),
      ])
    );

    // Colors Grid (4-column compact layout)
    const colorGrid = el('div', { className: 'wm-color-grid' });
    for (const field of COLOR_FIELDS) {
      const picker = el('input', {
        type: 'color',
        className: 'wm-color-picker',
        'data-color-key': field.key,
        value: editorDraft.colors[field.key] || '#000000',
      });
      const hexInput = el('input', {
        type: 'text',
        className: 'wm-color-hex',
        'data-hex-key': field.key,
        value: editorDraft.colors[field.key] || '#000000',
      });
      colorRefs[field.key] = { picker, hexInput };

      picker.addEventListener('input', (e) => {
        const val = e.target.value;
        editorDraft.colors[field.key] = val;
        hexInput.value = val;
        syncBuilderPreview();
        scheduleLivePreview(editorDraft);
      });

      hexInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          editorDraft.colors[field.key] = val;
          picker.value = val;
          syncBuilderPreview();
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

    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Palette Colors',
          description: 'Customize background surfaces, accents, and text contrast',
        },
        [el('div', { className: 'wm-card-pad' }, [colorGrid])]
      )
    );

    // Note linking to Global Visual Effects
    container.appendChild(
      el('div', { className: 'wm-builder-fx-note' }, [
        el('span', {
          textContent: 'Accent glow applies globally across every theme.',
        }),
        el('button', {
          type: 'button',
          className: 'wm-btn wm-btn-sm',
          textContent: 'Visual Effects',
          onClick: () => {
            activeTab = 'browse';
            renderStudio();
          },
        }),
      ])
    );

    // Wallpaper URL, Pick Image, Sliders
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
          syncBuilderPreview();
          scheduleLivePreview(editorDraft);
        }
      },
    });

    const opacityValLabel = el('span', {
      textContent: `${Math.round((editorDraft.effects.wallpaperOpacity ?? 0.24) * 100)}%`,
    });
    const blurValLabel = el('span', {
      textContent: `${editorDraft.effects.wallpaperBlur ?? 8}px`,
    });

    container.appendChild(
      buildSettingsGroup({ title: 'Background Wallpaper' }, [
        el('div', { className: 'wm-card-pad' }, [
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
                  syncBuilderPreview();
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
                syncBuilderPreview();
                scheduleLivePreview(editorDraft);
              },
            }),
          ]),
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
                  syncBuilderPreview();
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
                  syncBuilderPreview();
                  scheduleLivePreview(editorDraft);
                },
              }),
            ]),
          ]),
        ]),
      ])
    );

    // Collapsible Custom CSS disclosure
    const hasCustomCss = Boolean((editorDraft.customCss || '').trim());
    const cssDetails = el(
      'details',
      {
        className: 'wm-advanced-details',
        ...(hasCustomCss ? { open: 'open' } : {}),
      },
      [
        el('summary', { className: 'wm-advanced-summary' }, [
          el('span', { textContent: 'Custom CSS (Advanced)' }),
          el('span', { className: 'wm-advanced-caret' }, [createChevronRightSvg()]),
        ]),
        el('div', { className: 'wm-advanced-body' }, [
          el('div', { className: 'wm-card-pad' }, [
            el('textarea', {
              className: 'wm-textarea',
              value: editorDraft.customCss || '',
              placeholder: '/* Add any custom YouTube Music CSS overrides here */',
              onInput: (e) => {
                editorDraft.customCss = e.target.value;
                scheduleLivePreview(editorDraft);
              },
            }),
          ]),
        ]),
      ]
    );
    container.appendChild(cssDetails);

    return container;
  }

  // --- Timed & Syllable-Synced Lyrics State & Controller (YTMDesktop2 parity) ---
  const USER_SCROLL_PAUSE_MS = 2500;
  let lyricsConfig = {
    enabled: true,
    autoOpenTab: true,
    preferWordSync: true,
    allowApproximate: true,
    showTimeCodes: false,
    activeLineBg: true,
    highlightStyle: 'fill',
    betterLyricsApiKey: '',
    providers: [
      { id: 'better-lyrics', name: 'Better Lyrics', enabled: true },
      { id: 'unison', name: 'Unison', enabled: true },
      { id: 'lrclib', name: 'LRCLib', enabled: true },
      { id: 'youtube-captions', name: 'YouTube Captions', enabled: true },
    ],
  };
  let lyricsApiKeyDraft = null;
  let lyricsByVideoId = new Map();
  let lyricsFetchingVideoId = '';
  let lyricsPrefetchedIds = new Set();
  let currentLyricsVideoId = '';
  let currentLyricsSkipReason = '';
  let autoOpenedLyricsVideoId = '';
  let userScrollPauseUntil = 0;
  let lyricsIgnoreScrollUntil = 0;
  let lyricsCatchUpTimer = null;
  let lyricsRafId = null;
  let lyricsResizeObserver = null;
  let lyricsHeaderObserver = null;
  let observedLyricsHeader = null;
  let lastCenteredLineIdx = -1;
  let draggingProviderIdx = -1;

  function formatLyricsTimeCode(ms) {
    const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function lyricsWordProgress(word, timeMs) {
    if (!Number.isFinite(timeMs) || !Number.isFinite(word.timeMs) || timeMs < word.timeMs) return 0;
    if (word.durationMs == null || !Number.isFinite(word.durationMs)) return 0;
    if (word.durationMs <= 0) return 1;
    return Math.min(1, (timeMs - word.timeMs) / word.durationMs);
  }

  function lyricsIsLineActiveAt(line, timeMs) {
    if (!line || timeMs < line.timeMs) return false;
    if (line.durationMs != null && Number.isFinite(line.durationMs) && line.durationMs >= 0) {
      return timeMs < line.timeMs + line.durationMs;
    }
    return true;
  }

  function lyricsActiveWordIndex(words, timeMs) {
    if (!words || !words.length || timeMs < words[0].timeMs) return -1;
    let lo = 0;
    let hi = words.length - 1;
    let ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid].timeMs <= timeMs) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  function lyricsPrimaryActiveLineIndex(lines, activeIndices, timeMs) {
    if (activeIndices.length) return activeIndices[activeIndices.length - 1];
    if (!lines.length || timeMs < lines[0].timeMs) return -1;
    let lo = 0;
    let hi = lines.length - 1;
    let ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].timeMs <= timeMs) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  async function updateLyricsConfig(patch) {
    try {
      const next = await ipcRenderer.invoke('lyrics:update-config', patch);
      if (next) {
        lyricsConfig = next;
      }
    } catch (_e) {}
    return lyricsConfig;
  }

  function stopLyricsSyncLoop() {
    if (lyricsRafId !== null) {
      cancelAnimationFrame(lyricsRafId);
      lyricsRafId = null;
    }
  }

  function clearLyricsCatchUpTimer() {
    if (lyricsCatchUpTimer !== null) {
      clearTimeout(lyricsCatchUpTimer);
      lyricsCatchUpTimer = null;
    }
  }

  function disableLyricsHijack() {
    stopLyricsSyncLoop();
    clearLyricsCatchUpTimer();
    if (lyricsResizeObserver) {
      try {
        lyricsResizeObserver.disconnect();
      } catch (_e) {}
      lyricsResizeObserver = null;
    }
    if (lyricsHeaderObserver) {
      try {
        lyricsHeaderObserver.disconnect();
      } catch (_e) {}
      lyricsHeaderObserver = null;
      observedLyricsHeader = null;
    }
    const existingRoot = document.getElementById('wm-lyrics-root');
    if (existingRoot) existingRoot.remove();
    document.querySelectorAll('[data-wm-lyrics]').forEach((n) => {
      n.removeAttribute('data-wm-lyrics');
    });
    lastCenteredLineIdx = -1;
  }

  function findLyricsHeader() {
    const headers = Array.from(
      document.querySelectorAll(
        '#tabsContent > .tab-header, ytmusic-player-page tp-yt-paper-tab'
      )
    );
    const labeled = headers.find((elNode) =>
      /^lyrics$/i.test(((elNode.getAttribute('aria-label') || elNode.textContent) || '').trim())
    );
    if (labeled) return labeled;
    return (
      document.querySelector('#tabsContent > .tab-header:nth-of-type(2)') ||
      headers[1] ||
      null
    );
  }

  function findLyricsBody() {
    return (
      document.querySelector('#tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]') ||
      document.querySelector('ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]')
    );
  }

  function armLyricsHeaderObserver() {
    if (!lyricsConfig.enabled) return;
    const header = findLyricsHeader();
    if (!header) return;
    const forceEnable = () => {
      if (!lyricsConfig.enabled) return;
      if (header.hasAttribute('disabled')) header.removeAttribute('disabled');
      if (header.getAttribute('aria-disabled') === 'true') {
        header.setAttribute('aria-disabled', 'false');
      }
    };
    forceEnable();
    if (observedLyricsHeader === header && lyricsHeaderObserver) return;
    if (lyricsHeaderObserver) {
      try {
        lyricsHeaderObserver.disconnect();
      } catch (_e) {}
    }
    observedLyricsHeader = header;
    lyricsHeaderObserver = new MutationObserver(() => {
      forceEnable();
    });
    lyricsHeaderObserver.observe(header, {
      attributes: true,
      attributeFilter: ['disabled', 'aria-disabled'],
    });
  }

  function ytmHasStockLyrics(body) {
    if (!body) return false;
    const shelf = body.querySelector('ytmusic-description-shelf-renderer');
    if (shelf && (shelf.textContent || '').replace(/\s+/g, ' ').trim().length >= 40) {
      return true;
    }
    for (const child of Array.from(body.children)) {
      if (!child || child.id === 'wm-lyrics-root') continue;
      if ((child.textContent || '').replace(/\s+/g, ' ').trim().length >= 40) {
        return true;
      }
    }
    return false;
  }

  function scrollLineToCenter(list, elNode, smooth) {
    const listRect = list.getBoundingClientRect();
    const elRect = elNode.getBoundingClientRect();
    const delta = elRect.top - listRect.top - listRect.height / 2 + elRect.height / 2;
    const top = Math.max(0, list.scrollTop + delta);
    list.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  }

  function createLyricsSpinner() {
    const blades = [];
    for (let i = 0; i < 12; i += 1) {
      blades.push(el('span', { className: 'wm-lyrics-spinner-blade', style: { '--i': String(i) } }));
    }
    return el('div', { className: 'wm-lyrics-loading', role: 'status', 'aria-label': 'Loading lyrics' }, [
      el('div', { className: 'wm-lyrics-spinner', 'aria-hidden': 'true' }, blades),
      el('div', { className: 'wm-lyrics-loading-label', textContent: 'Loading lyrics…' }),
    ]);
  }

  function seekToLyricsMs(timeMs) {
    lastCenteredLineIdx = -1;
    userScrollPauseUntil = 0;
    clearLyricsCatchUpTimer();
    window.postMessage(
      {
        source: 'wired-music-player-cmd',
        action: 'seek',
        seconds: Math.max(0, (Number(timeMs) || 0) / 1000),
      },
      '*'
    );
  }

  function tickLyricsSync() {
    lyricsRafId = null;
    if (!lyricsConfig.enabled) return;

    const root = document.getElementById('wm-lyrics-root');
    if (!root || !root.isConnected || root.offsetParent === null) {
      return;
    }
    const outcome = currentLyricsVideoId ? lyricsByVideoId.get(currentLyricsVideoId) : null;
    const result = outcome && outcome.result;
    const lines = result && Array.isArray(result.lines) ? result.lines : null;
    if (!outcome || outcome.status !== 'ready' || !lines || !lines.length) {
      return;
    }

    const video = document.querySelector('video');
    const nowMs = video && Number.isFinite(video.currentTime) ? video.currentTime * 1000 : 0;
    const listBox = root.querySelector('.wm-lyrics-list');
    const lineEls = listBox ? listBox.querySelectorAll('.wm-lyrics-line') : [];
    const activeIndices = [];

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const lineEl = lineEls[i];
      if (!lineEl) continue;

      const isActive = lyricsIsLineActiveAt(line, nowMs);
      if (isActive) activeIndices.push(i);

      const words = line.words && line.words.length ? line.words : null;
      const useBar = isActive && !words && lyricsConfig.highlightStyle === 'bar';
      const useFill = isActive && Boolean(words) && lyricsConfig.highlightStyle === 'fill';

      lineEl.classList.toggle('is-active', isActive);
      lineEl.classList.toggle('line-bar', useBar);
      lineEl.classList.toggle('word-fill', useFill);
      if (isActive) {
        lineEl.setAttribute('aria-current', 'true');
      } else {
        lineEl.removeAttribute('aria-current');
      }

      if (useBar && line.durationMs != null && Number.isFinite(line.durationMs) && line.durationMs > 0) {
        const ratio = Math.min(1, Math.max(0, (nowMs - line.timeMs) / line.durationMs));
        lineEl.style.setProperty('--wm-line-progress', String(ratio));
      } else {
        lineEl.style.removeProperty('--wm-line-progress');
      }

      if (words) {
        const activeWord = isActive ? lyricsActiveWordIndex(words, nowMs) : -1;
        const wordEls = lineEl.querySelectorAll('.wm-lyrics-word');
        for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
          const wEl = wordEls[wIdx];
          if (!wEl) continue;
          wEl.classList.toggle('is-sung', isActive && wIdx < activeWord);
          wEl.classList.toggle('is-current', isActive && wIdx === activeWord);
          if (useFill) {
            const pct = lyricsWordProgress(words[wIdx], nowMs) * 100;
            wEl.style.setProperty('--wm-word-progress', `${pct.toFixed(1)}%`);
          } else {
            wEl.style.removeProperty('--wm-word-progress');
          }
        }
      }
    }

    const primaryIdx = lyricsPrimaryActiveLineIndex(lines, activeIndices, nowMs);
    if (
      listBox &&
      primaryIdx >= 0 &&
      primaryIdx !== lastCenteredLineIdx &&
      Date.now() >= userScrollPauseUntil
    ) {
      const targetEl = lineEls[primaryIdx];
      if (targetEl) {
        lastCenteredLineIdx = primaryIdx;
        const reduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const smooth = !reduced;
        lyricsIgnoreScrollUntil = Date.now() + (smooth ? 450 : 50);
        scrollLineToCenter(listBox, targetEl, smooth);
      }
    }

    lyricsRafId = requestAnimationFrame(tickLyricsSync);
  }

  function startLyricsSyncLoop() {
    if (lyricsRafId !== null) return;
    lyricsRafId = requestAnimationFrame(tickLyricsSync);
  }

  function providerMetaLabel(result) {
    const labelMap = {
      'better-lyrics': 'Better Lyrics',
      unison: 'Unison',
      lrclib: 'LRCLib',
      'youtube-captions': 'YouTube Captions',
    };
    const name = result.providerName || labelMap[result.provider] || 'Lyrics';
    const level =
      result.syncLevel === 'syllable'
        ? 'syllable'
        : result.syncLevel === 'word'
          ? 'word'
          : result.syncLevel === 'plain'
            ? 'plain'
            : result.hasWordSync
              ? 'syllable'
              : 'line';
    return `${name} · ${level}`;
  }

  function lyricsEmptyHintText(miss) {
    if (miss === 'uncached') {
      return "Better Lyrics hasn't cached this song yet. Play it once with the Better Lyrics browser extension, or add the lyrics on Unison, then replay.";
    }
    if (miss === 'invalid-key') {
      return 'Better Lyrics rejected the API key set in Settings → Timed Lyrics.';
    }
    if (miss === 'rate-limited') {
      return 'Better Lyrics is rate-limiting requests right now. Try again in a moment.';
    }
    return '';
  }

  function renderLyricsOverlay() {
    if (!lyricsConfig.enabled) {
      disableLyricsHijack();
      return;
    }

    armLyricsHeaderObserver();
    const body = findLyricsBody();
    if (!body) {
      stopLyricsSyncLoop();
      return;
    }

    const videoId = currentLyricsVideoId;
    if (!videoId) {
      body.setAttribute('data-wm-lyrics', 'overlay');
      return;
    }

    const outcome = lyricsByVideoId.get(videoId) || null;
    const isLoading = lyricsFetchingVideoId === videoId && !outcome;
    const result = outcome && outcome.result;
    const hasTimedLines = Boolean(
      outcome && outcome.status === 'ready' && result && Array.isArray(result.lines) && result.lines.length > 0
    );
    const effectiveStatus = isLoading ? 'loading' : outcome ? outcome.status : currentLyricsSkipReason ? 'skipped' : 'empty';
    const hasStock = ytmHasStockLyrics(body);

    const showStock =
      !hasTimedLines &&
      effectiveStatus !== 'loading' &&
      effectiveStatus !== 'idle' &&
      effectiveStatus !== 'skipped' &&
      hasStock;
    body.setAttribute('data-wm-lyrics', showStock ? 'stock' : 'overlay');
    if (showStock) {
      stopLyricsSyncLoop();
      return;
    }

    let root = body.querySelector('#wm-lyrics-root');
    if (!root) {
      const stale = document.getElementById('wm-lyrics-root');
      if (stale) stale.remove();
      root = el('div', { id: 'wm-lyrics-root' });
      body.appendChild(root);
    } else if (body.lastElementChild !== root) {
      body.appendChild(root);
    }

    const renderKey = `${videoId}|${effectiveStatus}|${result ? `${result.provider}:${result.syncLevel}:${result.lines ? result.lines.length : 0}` : 'none'}|${outcome ? outcome.betterLyricsMiss || '' : ''}|${lyricsConfig.showTimeCodes}|${lyricsConfig.activeLineBg}|${lyricsConfig.highlightStyle}`;
    if (root.dataset.renderedKey === renderKey) {
      if (hasTimedLines) startLyricsSyncLoop();
      return;
    }
    root.dataset.renderedKey = renderKey;
    lastCenteredLineIdx = -1;
    userScrollPauseUntil = 0;
    lyricsIgnoreScrollUntil = 0;
    clearLyricsCatchUpTimer();

    suppressShortcutBlur = true;
    try {
      while (root.firstChild) {
        root.removeChild(root.firstChild);
      }
    } finally {
      suppressShortcutBlur = false;
    }

    const bodyBox = el('div', { className: 'wm-lyrics-body' });

    if (isLoading) {
      bodyBox.appendChild(createLyricsSpinner());
      root.appendChild(bodyBox);
      stopLyricsSyncLoop();
      return;
    }

    if (!outcome || outcome.status !== 'ready' || !result) {
      const msgText =
        effectiveStatus === 'skipped'
          ? currentLyricsSkipReason || 'Lyrics unavailable for this track'
          : 'No lyrics found';
      const hint = outcome ? lyricsEmptyHintText(outcome.betterLyricsMiss) : '';
      bodyBox.appendChild(
        el('div', { className: 'wm-lyrics-status', role: 'status' }, [
          msgText,
          hint ? el('div', { className: 'wm-lyrics-status-hint', textContent: hint }) : null,
        ])
      );
      root.appendChild(bodyBox);
      stopLyricsSyncLoop();
      return;
    }

    const metaLeft = [
      el('div', { className: 'wm-lyrics-meta', textContent: providerMetaLabel(result) }),
      result.inexact ? el('div', { className: 'wm-lyrics-meta', textContent: 'Approximate match' }) : null,
      result.attributionUrl
        ? el('button', {
            type: 'button',
            className: 'wm-lyrics-attr-btn',
            textContent: 'Unison',
            onClick: () => {
              ipcRenderer.invoke('lyrics:open-external', result.attributionUrl).catch(() => {});
            },
          })
        : null,
    ];

    bodyBox.appendChild(
      el('div', { className: 'wm-lyrics-meta-row' }, [
        el('div', { className: 'wm-lyrics-meta-left' }, metaLeft),
      ])
    );

    if (hasTimedLines) {
      const lines = result.lines;
      const listEl = el('div', {
        className: lyricsConfig.activeLineBg ? 'wm-lyrics-list' : 'wm-lyrics-list text-only',
        role: 'list',
      });

      listEl.addEventListener('scroll', () => {
        if (Date.now() < lyricsIgnoreScrollUntil) return;
        userScrollPauseUntil = Date.now() + USER_SCROLL_PAUSE_MS;
        clearLyricsCatchUpTimer();
        lyricsCatchUpTimer = setTimeout(() => {
          lyricsCatchUpTimer = null;
          lastCenteredLineIdx = -1;
          userScrollPauseUntil = 0;
          tickLyricsSync();
        }, USER_SCROLL_PAUSE_MS + 16);
      });

      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const words = line.words && line.words.length ? line.words : null;
        const parts = Array.isArray(line.parts) ? line.parts.filter((p) => p.length > 0) : null;

        let textBodyNode;
        if (words) {
          textBodyNode = el(
            'span',
            { className: 'wm-lyrics-words' },
            words.map((word) =>
              el('span', {
                className: 'wm-lyrics-word',
                textContent: word.text,
                onClick: (ev) => {
                  ev.stopPropagation();
                  seekToLyricsMs(word.timeMs);
                },
              })
            )
          );
        } else if (parts && parts.length > 1) {
          textBodyNode = el(
            'span',
            { className: 'wm-lyrics-parts' },
            parts.map((part, pIdx) =>
              el('span', {
                className: pIdx === 0 ? 'wm-lyrics-part' : 'wm-lyrics-part is-secondary',
                textContent: part,
              })
            )
          );
        } else {
          textBodyNode = line.text || '♪';
        }

        const contentNode = el(
          'span',
          {
            className: lyricsConfig.showTimeCodes
              ? 'wm-lyrics-line-content has-timecode'
              : 'wm-lyrics-line-content',
          },
          [
            lyricsConfig.showTimeCodes
              ? el('span', { className: 'wm-lyrics-time', textContent: formatLyricsTimeCode(line.timeMs) })
              : null,
            el('span', { className: 'wm-lyrics-text' }, [textBodyNode]),
          ]
        );

        const rowNode = el(
          'div',
          {
            className: 'wm-lyrics-line',
            'data-index': String(i),
            role: 'listitem',
            tabindex: '0',
            onClick: () => seekToLyricsMs(line.timeMs),
            onKeydown: (ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                seekToLyricsMs(line.timeMs);
              }
            },
          },
          [contentNode]
        );
        listEl.appendChild(rowNode);
      }

      bodyBox.appendChild(listEl);
      root.appendChild(bodyBox);

      if (lyricsResizeObserver) {
        try {
          lyricsResizeObserver.disconnect();
        } catch (_e) {}
      }
      const applyListPad = () => {
        const bottomPad = Math.max(48, Math.round(listEl.clientHeight * 0.4));
        listEl.style.paddingTop = '8px';
        listEl.style.paddingBottom = `${bottomPad}px`;
        lastCenteredLineIdx = -1;
        tickLyricsSync();
      };
      applyListPad();
      if (typeof ResizeObserver === 'function') {
        lyricsResizeObserver = new ResizeObserver(applyListPad);
        lyricsResizeObserver.observe(listEl);
      }

      stopLyricsSyncLoop();
      tickLyricsSync();
      return;
    }

    if (result.plain) {
      bodyBox.appendChild(el('div', { className: 'wm-lyrics-plain', textContent: result.plain }));
      root.appendChild(bodyBox);
      stopLyricsSyncLoop();
      return;
    }

    bodyBox.appendChild(el('div', { className: 'wm-lyrics-status', role: 'status', textContent: 'No lyrics found' }));
    root.appendChild(bodyBox);
    stopLyricsSyncLoop();
  }

  function prefetchNextQueueLyrics(currentVideoId) {
    const queueRoot =
      document.querySelector('ytmusic-player-queue #contents') ||
      document.querySelector('ytmusic-player-queue');
    if (!queueRoot) return;
    const rows = Array.from(queueRoot.querySelectorAll('ytmusic-player-queue-item'));
    const curIdx = rows.findIndex((r) => r.hasAttribute('selected'));
    if (curIdx < 0 || curIdx + 1 >= rows.length) return;
    const nextRow = rows[curIdx + 1];
    const link = nextRow.querySelector('a[href*="watch?v="]');
    const m = link && link.href ? link.href.match(/[?&]v=([a-zA-Z0-9_-]{11})/) : null;
    const nextVid = m ? m[1] : '';
    if (!nextVid || nextVid === currentVideoId || lyricsByVideoId.has(nextVid) || lyricsPrefetchedIds.has(nextVid)) {
      return;
    }
    const title = (nextRow.querySelector('.song-title, yt-formatted-string.song-title')?.textContent || '').trim();
    const artist = (nextRow.querySelector('.byline, yt-formatted-string.byline')?.textContent || '').split('•')[0].trim();
    const durText = (nextRow.querySelector('.duration, yt-formatted-string.duration')?.textContent || '').trim();
    const parts = durText.split(':').map((p) => Number(p));
    const durationSec =
      parts.length === 3
        ? parts[0] * 3600 + parts[1] * 60 + parts[2]
        : parts.length === 2
          ? parts[0] * 60 + parts[1]
          : 0;
    if (!title || !artist || !Number.isFinite(durationSec) || durationSec < 5) return;

    lyricsPrefetchedIds.add(nextVid);
    ipcRenderer
      .invoke('lyrics:fetch', { videoId: nextVid, title, artist, durationSec }, { prefetch: true })
      .then((res) => {
        if (res && res.status === 'ready') {
          lyricsByVideoId.set(nextVid, res);
        }
      })
      .catch(() => {});
  }

  function handleLyricsOutcome(targetId, outcome) {
    if (!outcome) return;
    lyricsByVideoId.set(targetId, outcome);
    while (lyricsByVideoId.size > 40) {
      const oldestKey = lyricsByVideoId.keys().next().value;
      if (!oldestKey) break;
      lyricsByVideoId.delete(oldestKey);
    }
    if (currentLyricsVideoId !== targetId || !lyricsConfig.enabled) return;

    if (outcome.status === 'ready' && outcome.result && Array.isArray(outcome.result.lines) && outcome.result.lines.length > 0) {
      armLyricsHeaderObserver();
      const header = findLyricsHeader();
      if (
        header &&
        lyricsConfig.autoOpenTab &&
        autoOpenedLyricsVideoId !== targetId &&
        isElementVisible(header) &&
        header.getAttribute('aria-selected') !== 'true'
      ) {
        autoOpenedLyricsVideoId = targetId;
        header.click();
      }
    }
    renderLyricsOverlay();
    prefetchNextQueueLyrics(targetId);
  }

  function syncLyricsForTrack(track) {
    if (!lyricsConfig.enabled) {
      disableLyricsHijack();
      return;
    }
    armLyricsHeaderObserver();

    if (!track || !track.videoId || track.isAd || track.isLive) {
      currentLyricsSkipReason = track && track.isLive ? 'Live content' : '';
      renderLyricsOverlay();
      return;
    }
    const dur = Number(track.duration) || 0;
    if (dur > 0 && dur < 5) {
      currentLyricsSkipReason = 'Track too short';
      renderLyricsOverlay();
      return;
    }
    currentLyricsSkipReason = '';
    currentLyricsVideoId = track.videoId;

    const cached = lyricsByVideoId.get(track.videoId);
    if (cached && !cached.partial) {
      handleLyricsOutcome(track.videoId, cached);
      return;
    }

    if (lyricsFetchingVideoId !== track.videoId) {
      const targetId = track.videoId;
      lyricsFetchingVideoId = targetId;
      renderLyricsOverlay();
      ipcRenderer
        .invoke('lyrics:fetch', {
          videoId: track.videoId,
          title: track.title,
          artist: track.artist,
          album: track.album,
          duration: track.duration,
          captionTracks: Array.isArray(track.captionTracks) ? track.captionTracks : [],
          musicVideoType: track.musicVideoType || '',
          isAd: Boolean(track.isAd),
          isLive: Boolean(track.isLive),
        })
        .then((res) => {
          if (lyricsFetchingVideoId === targetId) {
            lyricsFetchingVideoId = '';
          }
          handleLyricsOutcome(targetId, res);
        })
        .catch(() => {
          if (lyricsFetchingVideoId === targetId) {
            lyricsFetchingVideoId = '';
          }
          renderLyricsOverlay();
        });
    } else {
      renderLyricsOverlay();
    }
  }

  function buildLyricsBody() {
    const container = el('div');

    const makeSwitchOption = (labelText, descText, key) =>
      buildSwitchRow({
        title: labelText,
        description: descText,
        checked: Boolean(lyricsConfig[key]),
        onChange: async (nextVal) => {
          await updateLyricsConfig({ [key]: nextVal });
          if (key === 'enabled' && !nextVal) {
            disableLyricsHijack();
          } else {
            const track = extractTrackInfo();
            if (track) syncLyricsForTrack(track);
            else renderLyricsOverlay();
          }
          renderStudio();
        },
      });

    const styleSelect = buildThemedSelect({
      value: lyricsConfig.highlightStyle || 'fill',
      ariaLabel: 'Highlight style',
      maxWidth: '240px',
      options: [
        { value: 'fill', label: 'Text fill (word sweep)' },
        { value: 'highlight', label: 'Highlight only' },
        { value: 'bar', label: 'Progress bar (line sweep)' },
      ],
      onChange: async (nextStyle) => {
        await updateLyricsConfig({ highlightStyle: nextStyle });
        renderLyricsOverlay();
      },
    });

    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Timed Lyrics',
          description: 'Synced word and line lyrics displayed directly inside the Lyrics tab',
        },
        [
          makeSwitchOption(
            'Enable timed lyrics',
            'Replaces the YouTube Music Lyrics tab with synced lines (no restart needed)',
            'enabled'
          ),
          makeSwitchOption(
            'Auto-open Lyrics tab',
            'Switches the player panel to Lyrics when timed lyrics are found for a new song',
            'autoOpenTab'
          ),
          makeSwitchOption(
            'Show time codes',
            'Display a left-aligned timestamp beside each timed lyric line',
            'showTimeCodes'
          ),
          makeSwitchOption(
            'Active line background',
            'Highlight the active lyric row with a tinted background accent',
            'activeLineBg'
          ),
          el('div', { className: 'wm-setting-row' }, [
            el('div', { className: 'wm-toggle-text' }, [
              el('strong', { textContent: 'Highlight style' }),
              el('span', { textContent: 'How the current lyric line animates as the song plays' }),
            ]),
            styleSelect,
          ]),
        ]
      )
    );

    const providers = Array.isArray(lyricsConfig.providers) ? lyricsConfig.providers : [];
    const reorderProviders = async (fromIdx, toIdx) => {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || toIdx >= providers.length) return;
      const copy = providers.map((p) => ({ ...p }));
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      lyricsByVideoId.clear();
      await updateLyricsConfig({ providers: copy });
      const track = extractTrackInfo();
      if (track) syncLyricsForTrack(track);
      renderStudio();
    };

    const providerRows = providers.map((prov, idx) =>
      el(
        'div',
        {
          className: 'wm-lyrics-provider-row',
          draggable: 'true',
          onDragstart: (e) => {
            draggingProviderIdx = idx;
            e.currentTarget.classList.add('wm-dragging');
          },
          onDragend: (e) => {
            draggingProviderIdx = -1;
            e.currentTarget.classList.remove('wm-dragging');
          },
          onDragover: (e) => {
            e.preventDefault();
          },
          onDrop: async (e) => {
            e.preventDefault();
            if (draggingProviderIdx >= 0 && draggingProviderIdx !== idx) {
              await reorderProviders(draggingProviderIdx, idx);
            }
          },
        },
        [
          el('div', { className: 'wm-lyrics-provider-left' }, [
            el('span', { className: 'wm-lyrics-provider-handle', textContent: '⋮⋮' }),
            el('div', {}, [
              el('div', { className: 'wm-rpc-track-title', style: { fontSize: '13px' }, textContent: `${idx + 1}. ${prov.name}` }),
              el('div', {
                className: 'wm-rpc-track-meta',
                style: { fontSize: '11px' },
                textContent:
                  prov.id === 'better-lyrics'
                    ? 'Syllable & line (TTML, cache-first)'
                    : prov.id === 'unison'
                      ? 'Syllable, line & plain'
                      : prov.id === 'lrclib'
                        ? 'Word, line & plain'
                        : 'Human-made video captions (line)',
              }),
            ]),
          ]),
          el('div', { className: 'wm-lyrics-provider-actions' }, [
            el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-sm',
              textContent: '↑',
              disabled: idx === 0,
              onClick: () => reorderProviders(idx, idx - 1),
            }),
            el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-sm',
              textContent: '↓',
              disabled: idx === providers.length - 1,
              onClick: () => reorderProviders(idx, idx + 1),
            }),
            buildSwitch(
              Boolean(prov.enabled),
              async (checked) => {
                const copy = providers.map((p, i) =>
                  i === idx ? { ...p, enabled: checked } : { ...p }
                );
                lyricsByVideoId.clear();
                await updateLyricsConfig({ providers: copy });
                const track = extractTrackInfo();
                if (track) syncLyricsForTrack(track);
                renderStudio();
              },
              { small: true, ariaLabel: `Enable ${prov.name}` }
            ),
          ]),
        ]
      )
    );

    if (lyricsApiKeyDraft === null) {
      lyricsApiKeyDraft = lyricsConfig.betterLyricsApiKey || '';
    }

    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Providers',
          description: 'Drag rows or use arrows to change provider priority order',
        },
        [el('div', { className: 'wm-card-pad' }, [el('div', { className: 'wm-lyrics-provider-list' }, providerRows)])]
      )
    );

    container.appendChild(
      el('details', { className: 'wm-advanced-details' }, [
        el('summary', { className: 'wm-advanced-summary' }, [
          el('span', { textContent: 'Advanced matching & API key' }),
          el('span', { className: 'wm-advanced-caret' }, [createChevronRightSvg()]),
        ]),
        el('div', { className: 'wm-advanced-body' }, [
          makeSwitchOption(
            'Prefer word-synced sources',
            'Try remaining providers for word/syllable timing before accepting line-only lyrics',
            'preferWordSync'
          ),
          makeSwitchOption(
            'Allow approximate matches',
            'For LRCLib, accept close title & artist matches when exact lookup misses',
            'allowApproximate'
          ),
          el('div', { className: 'wm-card-pad' }, [
            el('div', { className: 'wm-field' }, [
              el('label', {
                className: 'wm-field-label',
                textContent: 'Better Lyrics API key (optional — only needed for uncached songs)',
              }),
              el('div', { className: 'wm-rpc-row', style: { gap: '8px' } }, [
                el('input', {
                  type: 'password',
                  className: 'wm-input',
                  style: { flex: '1', minWidth: '0' },
                  value: lyricsApiKeyDraft,
                  placeholder: 'Optional X-API-Key...',
                  onInput: (e) => {
                    lyricsApiKeyDraft = e.target.value;
                  },
                }),
                el('button', {
                  type: 'button',
                  className: 'wm-btn wm-btn-primary',
                  textContent: 'Save Key',
                  onClick: async () => {
                    const nextKey = String(lyricsApiKeyDraft || '').trim();
                    lyricsByVideoId.clear();
                    await updateLyricsConfig({ betterLyricsApiKey: nextKey });
                    lyricsApiKeyDraft = nextKey;
                    showToast(nextKey ? 'Better Lyrics API key saved' : 'Better Lyrics API key cleared');
                    const track = extractTrackInfo();
                    if (track) syncLyricsForTrack(track);
                    renderStudio();
                  },
                }),
              ]),
            ]),
          ]),
        ]),
      ])
    );

    return container;
  }

  function syncShareConfigToMainWorld() {
    try {
      window.postMessage(
        {
          source: 'wired-music-share-config',
          replaceShareLinks: sharedLinksConfig.replaceShareLinks !== false,
        },
        '*'
      );
    } catch (_e) {}
  }

  function execSharedLinkInMainWorld(action, link) {
    return new Promise((resolve) => {
      const requestId = `sl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const onReply = (event) => {
        if (!event || !event.data || event.data.source !== 'wired-music-deeplink-result') return;
        if (event.data.requestId !== requestId) return;
        window.removeEventListener('message', onReply);
        clearTimeout(timer);
        resolve(event.data);
      };
      const timer = setTimeout(() => {
        window.removeEventListener('message', onReply);
        resolve({ ok: false, error: 'YouTube Music took too long to respond.' });
      }, 12000);
      window.addEventListener('message', onReply);
      window.postMessage({ source: 'wired-music-deeplink-exec', requestId, action, link }, '*');
    });
  }

  function closeSharedLinkModal(choice = 'close') {
    const existing = document.getElementById('wm-shared-link-backdrop');
    if (existing) existing.remove();
    sharedLinkModalOpen = false;
    if (typeof sharedLinkPendingResolve === 'function') {
      const fn = sharedLinkPendingResolve;
      sharedLinkPendingResolve = null;
      fn(choice);
    }
  }

  async function applySharedLinkAction(action, link) {
    try {
      if (action === 'close') {
        showToast('Shared link cancelled');
        return;
      }
      if (!link || !link.type) {
        showToast('Unsupported shared link');
        return;
      }

      const res = await execSharedLinkInMainWorld(action, link);
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Shared link action failed');
        return;
      }

      if (link.type === 'watch') {
        if (action === 'play') {
          ipcRenderer.invoke('shared-links:kickstart-play', link.videoId).catch(() => {});
          showToast('Playing shared track');
        } else if (action === 'queue') {
          showToast('Added to queue');
        }
        return;
      }

      if (link.type === 'playlist') {
        if (action === 'play') {
          showToast('Playing playlist');
        } else if (action === 'queue') {
          showToast('Added playlist to queue');
        } else {
          showToast('Opened playlist');
        }
        return;
      }

      if (link.type === 'channel') {
        showToast('Opened channel');
      }
    } finally {
      ipcRenderer.send('shared-links:settled');
    }
  }

  function openSharedLinkDialog(link, formattedUrl) {
    closeSharedLinkModal('close');
    if (!link || !link.type) {
      ipcRenderer.send('shared-links:settled');
      return;
    }

    const titleText =
      link.type === 'playlist'
        ? 'Open playlist?'
        : link.type === 'channel'
          ? 'Open channel?'
          : 'Open shared link?';
    const blurbText =
      link.type === 'playlist'
        ? 'Play now, add the playlist to your queue, or open the playlist page.'
        : link.type === 'channel'
          ? 'Open this artist or channel page in Wired Music.'
          : 'Choose how to open this YouTube Music link in Wired Music.';

    let buttons = [];
    const pick = (action) => {
      closeSharedLinkModal(action);
      void applySharedLinkAction(action, link);
    };

    if (link.type === 'watch') {
      buttons = [
        el('button', { type: 'button', className: 'wm-sl-btn wm-sl-btn-primary', textContent: 'Play now', onClick: () => pick('play') }),
        el('button', { type: 'button', className: 'wm-sl-btn wm-sl-btn-secondary', textContent: 'Add to queue', onClick: () => pick('queue') }),
      ];
    } else if (link.type === 'playlist') {
      buttons = [
        el('button', { type: 'button', className: 'wm-sl-btn wm-sl-btn-primary', textContent: 'Play playlist', onClick: () => pick('play') }),
        el('button', { type: 'button', className: 'wm-sl-btn wm-sl-btn-secondary', textContent: 'Add to queue', onClick: () => pick('queue') }),
        el('button', { type: 'button', className: 'wm-sl-btn wm-sl-btn-secondary', textContent: 'Open playlist', onClick: () => pick('open') }),
      ];
    } else if (link.type === 'channel') {
      buttons = [
        el('button', { type: 'button', className: 'wm-sl-btn wm-sl-btn-primary', textContent: 'Open channel', onClick: () => pick('open') }),
      ];
    }
    buttons.push(
      el('button', {
        type: 'button',
        className: 'wm-sl-btn wm-sl-btn-ghost',
        textContent: 'Cancel',
        onClick: () => pick('close'),
      })
    );

    const modal = el(
      'div',
      {
        id: 'wm-shared-link-modal',
        role: 'dialog',
        'aria-modal': 'true',
        onClick: (e) => e.stopPropagation(),
      },
      [
        el('div', { className: 'wm-sl-header' }, [
          el('div', { className: 'wm-sl-title-wrap' }, [
            el('span', { className: 'wm-sl-icon' }, [createLinkSvg()]),
            el('h2', { className: 'wm-sl-title', textContent: titleText }),
          ]),
          el('button', {
            type: 'button',
            className: 'wm-sl-close',
            'aria-label': 'Close',
            textContent: '×',
            onClick: () => pick('close'),
          }),
        ]),
        el('p', { className: 'wm-sl-blurb', textContent: blurbText }),
        el('code', { className: 'wm-sl-code', textContent: formattedUrl || 'wiredmusic://' }),
        link.type === 'watch' && link.playlistId
          ? el('p', { className: 'wm-sl-note', textContent: 'Includes playlist context' })
          : null,
        link.type === 'channel' && link.handle
          ? el('p', { className: 'wm-sl-note', textContent: `@${link.handle}` })
          : null,
        el('div', { className: 'wm-sl-actions' }, buttons),
      ]
    );

    const backdrop = el(
      'div',
      {
        id: 'wm-shared-link-backdrop',
        onClick: () => pick('close'),
      },
      [modal]
    );

    sharedLinkPendingResolve = () => {};
    sharedLinkModalOpen = true;
    document.documentElement.appendChild(backdrop);
  }

  function buildSharedLinksBody() {
    const container = el('div');

    const updateSharedConfig = async (patch, toastMsg) => {
      try {
        const next = await ipcRenderer.invoke('shared-links:update-config', patch);
        if (next) sharedLinksConfig = next;
        syncShareConfigToMainWorld();
        if (toastMsg) showToast(toastMsg);
        renderStudio();
      } catch (_e) {
        showToast('Failed to save Shared Links settings');
      }
    };

    const behaviorGroup = buildSettingsGroup(
      {
        title: 'Link Behavior',
        description: 'Control how wiredmusic:// links open and copy inside YouTube Music',
      },
      [
        el('div', { className: 'wm-setting-row' }, [
          el('div', { className: 'wm-toggle-text' }, [
            el('strong', { textContent: 'When opening a shared link' }),
            el('span', { textContent: 'Ask what to do (play, queue, open) or jump straight into playback' }),
          ]),
          el('div', { className: 'wm-sl-segmented' }, [
            el('button', {
              type: 'button',
              className: `wm-sl-seg-btn${sharedLinksConfig.openMode !== 'play' ? ' wm-active' : ''}`,
              textContent: 'Ask first',
              onClick: () => updateSharedConfig({ openMode: 'ask' }, 'Shared links set to Ask first'),
            }),
            el('button', {
              type: 'button',
              className: `wm-sl-seg-btn${sharedLinksConfig.openMode === 'play' ? ' wm-active' : ''}`,
              textContent: 'Play immediately',
              onClick: () => updateSharedConfig({ openMode: 'play' }, 'Shared links set to Play immediately'),
            }),
          ]),
        ]),
        buildSwitchRow({
          title: 'Replace share links with wiredmusic://',
          description: 'Rewrites YouTube Music Share dialog & copied track links into wiredmusic:// app links',
          checked: sharedLinksConfig.replaceShareLinks !== false,
          onChange: (checked) =>
            updateSharedConfig(
              { replaceShareLinks: checked },
              checked
                ? 'Share links now copy as wiredmusic://'
                : 'Share links restored to https://music.youtube.com'
            ),
        }),
      ]
    );

    const openInput = el('input', {
      type: 'text',
      className: 'wm-input',
      value: sharedLinksDraftUrl,
      placeholder: 'wiredmusic://watch/... or https://music.youtube.com/watch?v=...',
      onInput: (e) => {
        sharedLinksDraftUrl = e.target.value;
      },
      onKeydown: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          openBtn.click();
        }
      },
    });

    const openBtn = el('button', {
      type: 'button',
      className: 'wm-btn wm-btn-primary',
      textContent: 'Open Link',
      onClick: async () => {
        const raw = (openInput.value || '').trim();
        if (!raw) {
          showToast('Paste a wiredmusic:// or YouTube Music link first');
          return;
        }
        const res = await ipcRenderer.invoke('shared-links:open-url', raw);
        if (!res || !res.ok) {
          showToast((res && res.error) || 'Unsupported or invalid link');
          return;
        }
        sharedLinksDraftUrl = '';
        closeStudio(false);
      },
    });

    const quickOpenGroup = buildSettingsGroup(
      {
        title: 'Open a Shared Link Now',
        description: 'Paste a wiredmusic:// or YouTube Music URL to open or queue immediately',
      },
      [
        el('div', { className: 'wm-card-pad' }, [
          el('div', { className: 'wm-sl-open-row' }, [openInput, openBtn]),
          el('div', {
            style: { fontSize: '11.5px', color: 'var(--wm-text-muted, #9e96b8)' },
            textContent: 'Tip: Replace https:// with wiredmusic:// on any music.youtube.com, youtube.com, or youtu.be link in your browser.',
          }),
        ]),
      ]
    );

    const formats = [
      ['Track', 'wiredmusic://watch/<videoId>'],
      ['Track + playlist', 'wiredmusic://watch/<videoId>/<playlistId>'],
      ['Playlist page', 'wiredmusic://playlist/<playlistId>'],
      ['Play playlist now', 'wiredmusic://playlist/<playlistId>/play'],
      ['Channel / artist', 'wiredmusic://channel/@Handle'],
      ['URL swap', 'wiredmusic://music.youtube.com/watch?v=...'],
    ];

    const formatsDetails = el('details', { className: 'wm-advanced-details' }, [
      el('summary', { className: 'wm-advanced-summary' }, [
        el('span', { textContent: 'Supported Link Formats' }),
        el('span', { className: 'wm-advanced-caret' }, [createChevronRightSvg()]),
      ]),
      el('div', { className: 'wm-advanced-body' }, [
        el('div', { className: 'wm-card-pad' }, [
          el(
            'div',
            { className: 'wm-sl-formats-grid' },
            formats.map(([kind, fmt]) =>
              el('div', { className: 'wm-sl-format-item' }, [
                el('span', { className: 'wm-sl-format-kind', textContent: kind }),
                el('code', { className: 'wm-sl-format-code', textContent: fmt }),
              ])
            )
          ),
        ]),
      ]),
    ]);

    container.appendChild(behaviorGroup);
    container.appendChild(quickOpenGroup);
    container.appendChild(formatsDetails);
    return container;
  }

  function buildShortcutsBody() {
    const container = el('div');
    const enabled = shortcutsState && shortcutsState.enabled !== false;
    const rows = Array.isArray(shortcutsState && shortcutsState.rows) ? shortcutsState.rows : [];

    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Global Shortcuts',
          description: 'OS-wide media keybinds work even when another app is focused. Rejected if the OS or another action already uses them.',
        },
        [
          buildSwitchRow({
            title: 'Enable global shortcuts',
            description: 'When off, every registered shortcut is unregistered until re-enabled',
            checked: enabled,
            onChange: async (nextVal) => {
              setShortcutCapturing(null);
              const next = await ipcRenderer.invoke('shortcuts:set-enabled', nextVal).catch(() => null);
              if (next) shortcutsState = next;
              showToast(nextVal ? 'Global shortcuts enabled' : 'Global shortcuts disabled');
              renderStudio();
            },
          }),
        ]
      )
    );

    const applyBind = async (id, accelerator) => {
      const res = await ipcRenderer.invoke('shortcuts:set-bind', { id, accelerator }).catch(() => null);
      if (!res || !res.ok) {
        shortcutErrorById[id] = (res && res.reason) || 'Failed to save shortcut.';
        if (res && res.state) shortcutsState = res.state;
        renderStudio();
        return;
      }
      delete shortcutErrorById[id];
      if (res.state) shortcutsState = res.state;
      setShortcutCapturing(null);
      renderStudio();
    };

    const keybindsBody = [];

    if (shortcutResetConfirmOpen) {
      keybindsBody.push(
        el('div', { className: 'wm-shortcut-confirm-bar' }, [
          el('div', { className: 'wm-shortcut-confirm-copy' }, [
            el('strong', { textContent: 'Reset all shortcuts?' }),
            el('span', { textContent: 'Restore default binds for playback, Mini Player, and Settings. Extra actions become unbound.' }),
          ]),
          el('div', { style: { display: 'flex', gap: '8px' } }, [
            el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-sm',
              textContent: 'Cancel',
              onClick: () => {
                shortcutResetConfirmOpen = false;
                renderStudio();
              },
            }),
            el('button', {
              type: 'button',
              className: 'wm-btn wm-btn-sm wm-btn-primary',
              textContent: 'Confirm Reset',
              onClick: async () => {
                setShortcutCapturing(null);
                shortcutResetConfirmOpen = false;
                shortcutErrorById = {};
                const res = await ipcRenderer.invoke('shortcuts:reset').catch(() => null);
                if (res && res.state) shortcutsState = res.state;
                showToast('Restored default global shortcuts');
                renderStudio();
              },
            }),
          ]),
        ])
      );
    }

    const rowNodes = rows.map((row) => {
      const errMsg = shortcutErrorById[row.id] || '';
      const isCapturing = shortcutCapturingId === row.id;
      const parts = row.accelerator ? shortcutDisplayParts(row.accelerator) : [];
      const atDefault = (row.accelerator || null) === (row.defaultAccelerator || null);

      let captureContent;
      if (isCapturing) {
        captureContent = el('span', { className: 'wm-shortcut-unbound', textContent: 'Press keys...' });
      } else if (parts.length) {
        const groupChildren = [];
        parts.forEach((part, idx) => {
          if (idx > 0) groupChildren.push(el('span', { className: 'wm-kbd-plus', textContent: '+' }));
          groupChildren.push(el('kbd', { className: 'wm-kbd', textContent: part }));
        });
        captureContent = el('span', { className: 'wm-kbd-group' }, groupChildren);
      } else {
        captureContent = el('span', { className: 'wm-shortcut-unbound', textContent: 'Unbound' });
      }

      const captureBtn = el(
        'button',
        {
          type: 'button',
          className: `wm-shortcut-capture-btn${isCapturing ? ' wm-capturing' : ''}`,
          disabled: !enabled,
          'data-shortcut-id': row.id,
          'aria-label': `${row.label} shortcut${parts.length ? `: ${parts.join(' + ')}` : ''}`,
          onBlur: () => {
            if (suppressShortcutBlur) return;
            if (shortcutCapturingId === row.id) {
              setShortcutCapturing(null);
              renderStudio();
            }
          },
          onClick: () => {
            if (!enabled) return;
            delete shortcutErrorById[row.id];
            setShortcutCapturing(row.id);
            renderStudio();
            setTimeout(() => {
              const liveBtn = document.querySelector(`.wm-shortcut-capture-btn[data-shortcut-id="${row.id}"]`);
              if (liveBtn) liveBtn.focus();
            }, 0);
          },
          onKeydown: (e) => {
            if (shortcutCapturingId !== row.id) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape') {
              setShortcutCapturing(null);
              renderStudio();
              return;
            }
            if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey && !e.metaKey) {
              void applyBind(row.id, null);
              return;
            }
            const acc = shortcutFromKeyEvent(e);
            if (acc) {
              void applyBind(row.id, acc);
            }
          },
        },
        [captureContent]
      );

      return el('div', { className: `wm-shortcut-row${errMsg ? ' wm-has-error' : ''}`, 'data-shortcut-row': row.id }, [
        el('div', { className: 'wm-shortcut-label-wrap' }, [
          el('span', { className: 'wm-shortcut-label', textContent: row.label }),
          errMsg ? el('span', { className: 'wm-shortcut-error', textContent: errMsg }) : null,
        ]),
        el('div', { className: 'wm-shortcut-controls' }, [
          captureBtn,
          el('button', {
            type: 'button',
            className: 'wm-btn wm-btn-sm',
            disabled: !enabled || atDefault,
            textContent: 'Reset',
            onClick: async () => {
              delete shortcutErrorById[row.id];
              setShortcutCapturing(null);
              const res = await ipcRenderer.invoke('shortcuts:reset', row.id).catch(() => null);
              if (res && res.state) shortcutsState = res.state;
              renderStudio();
            },
          }),
        ]),
      ]);
    });

    keybindsBody.push(el('div', { className: 'wm-shortcuts-list' }, rowNodes));
    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Keybinds',
          description: 'Click a bind, then press a combo. Escape cancels. Backspace or Delete clears.',
          headerRight: el('button', {
            type: 'button',
            className: 'wm-btn wm-btn-sm',
            disabled: !enabled,
            textContent: 'Reset all',
            onClick: () => {
              shortcutResetConfirmOpen = true;
              renderStudio();
            },
          }),
        },
        [el('div', { className: 'wm-card-pad' }, keybindsBody)]
      )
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

    container.appendChild(
      buildSettingsGroup(
        {
          title: 'Discord Rich Presence',
          description: 'Share live track info, album cover, and playback progress on Discord',
        },
        [
          buildSwitchRow({
            title: 'Enable Discord RPC',
            description: 'Broadcast active tracks to your running Discord desktop client',
            checked: Boolean(rpcState.enabled),
            onChange: async (nextEnabled) => {
              rpcState = (await ipcRenderer.invoke('rpc:update-config', {
                enabled: nextEnabled,
              })) || rpcState;
              showToast(nextEnabled ? 'Discord RPC enabled' : 'Discord RPC disabled');
              renderStudio();
            },
          }),
          el('div', { className: 'wm-setting-row' }, [
            el('div', { className: 'wm-toggle-text' }, [
              el('strong', { textContent: 'Connection status' }),
              el('span', { className: `wm-rpc-status-badge ${badgeClass}`, style: { marginTop: '4px', alignSelf: 'flex-start' } }, [
                el('span', { className: 'wm-rpc-status-dot' }),
                badgeText,
              ]),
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
          rpcState.lastError
            ? el('div', { className: 'wm-card-pad' }, [
                el('div', { className: 'wm-rpc-error-text', textContent: rpcState.lastError }),
              ])
            : null,
        ]
      )
    );

    const track = rpcState.currentTrack;
    container.appendChild(
      buildSettingsGroup({ title: 'Currently Detected Track' }, [
        el('div', { className: 'wm-card-pad' }, [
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
        ]),
      ])
    );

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

    container.appendChild(
      buildSettingsGroup({ title: `Wired Music v${updaterState.currentVersion || '4.1.0'}` }, [
        el('div', { className: 'wm-setting-row' }, [
          el('div', { className: 'wm-toggle-text' }, [
            el('strong', { textContent: 'App version & release status' }),
            el('span', { className: `wm-rpc-status-badge ${badgeClass}`, style: { marginTop: '4px', alignSelf: 'flex-start' } }, [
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
          ? el('div', { className: 'wm-card-pad' }, [
              el('div', { className: 'wm-rpc-error-text', textContent: updaterState.error }),
            ])
          : null,
      ])
    );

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
              textContent: isDarwinPlatform() ? 'Open .dmg Installer' : 'Install & Restart',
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
    openSelectCloseFn = null;
    let root = document.getElementById('wm-theme-root');
    if (!studioOpen) {
      if (root) root.remove();
      return;
    }

    if (!root) {
      root = el('div', { id: 'wm-theme-root' });
      document.documentElement.appendChild(root);
    }

    suppressShortcutBlur = true;
    try {
      while (root.firstChild) {
        root.removeChild(root.firstChild);
      }
    } finally {
      suppressShortcutBlur = false;
    }

    const navItem = (tabId, iconNode, labelText, badgeNode, onSelect) =>
      el(
        'button',
        {
          type: 'button',
          className: `wm-sidebar-item wm-tab-btn${activeTab === tabId ? ' wm-active' : ''}`,
          'data-tab': tabId,
          onClick: onSelect,
        },
        [iconNode, el('span', { textContent: labelText }), badgeNode]
      );

    const rpcDotClass =
      !rpcState.enabled || rpcState.state === 'disabled'
        ? ''
        : rpcState.state === 'connected'
          ? 'wm-connected'
          : rpcState.state === 'error'
            ? 'wm-error'
            : '';

    const hasUpdateBadge =
      updaterState.status === 'available' || updaterState.status === 'ready';

    const sidebarHeader = el('div', { className: 'wm-sidebar-header' }, [
      branding.logoDataUrl
        ? el('img', { src: branding.logoDataUrl, alt: 'Wired Music' })
        : null,
      el('div', { className: 'wm-sidebar-brand-copy' }, [
        el('span', { className: 'wm-sidebar-brand-name', textContent: 'Wired Music' }),
        el('span', { className: 'wm-sidebar-brand-sub', textContent: 'Desktop Settings' }),
      ]),
    ]);

    const sidebarNav = el('div', { className: 'wm-sidebar-nav' }, [
      el('div', { className: 'wm-sidebar-group' }, [
        el('div', { className: 'wm-sidebar-group-label', textContent: 'Player' }),
        navItem('lyrics', createLyricsSvg(), 'Lyrics', null, async () => {
          setShortcutCapturing(null);
          if (activeTab === 'editor') revertPreviewIfNeeded();
          activeTab = 'lyrics';
          lyricsApiKeyDraft = null;
          try {
            const latest = await ipcRenderer.invoke('lyrics:get-config');
            if (latest) lyricsConfig = latest;
          } catch (_e) {}
          renderStudio();
        }),
        navItem('shared-links', createLinkSvg(), 'Shared Links', null, async () => {
          setShortcutCapturing(null);
          if (activeTab === 'editor') revertPreviewIfNeeded();
          activeTab = 'shared-links';
          try {
            const latest = await ipcRenderer.invoke('shared-links:get-config');
            if (latest) sharedLinksConfig = latest;
          } catch (_e) {}
          renderStudio();
        }),
        navItem('shortcuts', createKeyboardSvg(), 'Shortcuts', null, async () => {
          setShortcutCapturing(null);
          shortcutResetConfirmOpen = false;
          if (activeTab === 'editor') revertPreviewIfNeeded();
          activeTab = 'shortcuts';
          try {
            const latest = await ipcRenderer.invoke('shortcuts:get-state');
            if (latest) shortcutsState = latest;
          } catch (_e) {}
          renderStudio();
        }),
      ]),
      el('div', { className: 'wm-sidebar-group' }, [
        el('div', { className: 'wm-sidebar-group-label', textContent: 'Appearance' }),
        navItem('browse', createPaletteSvg(), 'Themes', null, () => {
          if (activeTab === 'editor') revertPreviewIfNeeded();
          activeTab = 'browse';
          renderStudio();
        }),
        navItem(
          'editor',
          createSlidersSvg(),
          editorIsEditingExisting ? 'Edit Theme' : 'Custom Builder',
          null,
          () => {
            if (!editorDraft) {
              startEditorFromTheme(getActiveThemeObj(), false);
            } else {
              activeTab = 'editor';
              renderStudio();
              scheduleLivePreview(editorDraft);
            }
          }
        ),
      ]),
      el('div', { className: 'wm-sidebar-group' }, [
        el('div', { className: 'wm-sidebar-group-label', textContent: 'Integrations' }),
        navItem(
          'rpc',
          createDiscordSvg(),
          'Discord RPC',
          rpcState.enabled ? el('span', { className: `wm-sidebar-dot ${rpcDotClass}`.trim() }) : null,
          async () => {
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
          }
        ),
      ]),
      el('div', { className: 'wm-sidebar-group' }, [
        el('div', { className: 'wm-sidebar-group-label', textContent: 'System' }),
        navItem(
          'updates',
          createUpdateSvg(),
          'Updates',
          hasUpdateBadge ? el('span', { className: 'wm-sidebar-dot wm-update' }) : null,
          async () => {
            if (activeTab === 'editor') revertPreviewIfNeeded();
            activeTab = 'updates';
            try {
              const latest = await ipcRenderer.invoke('updater:get-status');
              if (latest) updaterState = latest;
            } catch (_e) {}
            renderStudio();
          }
        ),
      ]),
    ]);

    const verLabel =
      windowState.version || branding.version || updaterState.currentVersion || '4.1.0';
    const sidebarFooter = el('div', { className: 'wm-sidebar-footer' }, [
      el('div', { className: 'wm-sidebar-meta' }, [
        el('strong', { textContent: `v${verLabel}` }),
        el('span', { textContent: isDarwinPlatform() ? 'macOS Desktop' : 'Windows Desktop' }),
      ]),
      el('div', { className: 'wm-sidebar-footer-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'wm-sidebar-footer-btn',
            title: "What's New",
            'aria-label': "Open What's New Changelog",
            onClick: async () => {
              try {
                const payload = await ipcRenderer.invoke('changelog:get-latest');
                if (payload && payload.entry) {
                  closeStudio(false);
                  openWhatsNewModal(payload, false);
                }
              } catch (_e) {}
            },
          },
          [createSparklesSvg()]
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'wm-sidebar-footer-btn',
            title: 'Wired Music on GitHub',
            'aria-label': 'Open Wired Music GitHub',
            onClick: () => {
              ipcRenderer
                .invoke('updater:open-release', 'https://github.com/Wired-Lain/Wired-Music')
                .catch(() => {});
            },
          },
          [createGithubSvg()]
        ),
      ]),
    ]);

    const sidebar = el('aside', { className: 'wm-settings-sidebar', 'aria-label': 'Settings sections' }, [
      sidebarHeader,
      sidebarNav,
      sidebarFooter,
    ]);

    const pageMeta = {
      browse: {
        title: 'Themes',
        subtitle: 'Switch between built-in, light, dark, and custom community presets',
      },
      editor: {
        title: editorIsEditingExisting ? 'Edit Theme' : 'Custom Builder',
        subtitle: 'Personalize palette colors, wallpapers, and custom CSS',
      },
      lyrics: {
        title: 'Lyrics',
        subtitle: 'Configure timed & syllable-synced lyrics, highlight style, and providers',
      },
      'shared-links': {
        title: 'Shared Links',
        subtitle: 'Control wiredmusic:// protocol prompts, playback, and copy link rewriting',
      },
      shortcuts: {
        title: 'Shortcuts',
        subtitle: 'OS-wide global media keybinds that work even when Wired Music is in the background',
      },
      rpc: {
        title: 'Discord RPC',
        subtitle: 'Show what you are listening to on your Discord profile',
      },
      updates: {
        title: 'Updates',
        subtitle: 'Check GitHub Releases and install new Wired Music versions',
      },
    }[activeTab] || {
      title: 'Wired Music Settings',
      subtitle: 'Customize themes, player features, Discord RPC, and updates',
    };

    const showThemeActions = activeTab === 'browse' || activeTab === 'editor';
    const pageHeader = el('div', { className: 'wm-settings-page-header' }, [
      el('div', { className: 'wm-studio-title-wrap' }, [
        el('h2', { className: 'wm-studio-title', textContent: pageMeta.title }),
        el('p', { className: 'wm-studio-subtitle', textContent: pageMeta.subtitle }),
      ]),
      el('div', { className: 'wm-studio-header-right' }, [
        showThemeActions
          ? el('div', { className: 'wm-header-actions' }, [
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
            ])
          : null,
        el('button', {
          type: 'button',
          className: 'wm-studio-close',
          textContent: '×',
          title: 'Close (Esc)',
          onClick: () => closeStudio(true),
        }),
      ]),
    ]);

    const body = el('div', { className: 'wm-studio-body' }, [
      activeTab === 'browse'
        ? buildBrowseBody()
        : activeTab === 'editor'
          ? buildEditorBody()
          : activeTab === 'lyrics'
            ? buildLyricsBody()
            : activeTab === 'shared-links'
              ? buildSharedLinksBody()
              : activeTab === 'shortcuts'
                ? buildShortcutsBody()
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
        textContent: isDarwinPlatform()
          ? 'Shortcut: Cmd + Shift + T  •  Esc to close'
          : 'Shortcut: Ctrl + Shift + T  •  Esc to close',
      }),
      el('div', { className: 'wm-footer-actions' }, footerRight),
    ]);

    const mainPane = el('div', { className: 'wm-settings-main' }, [
      pageHeader,
      body,
      footer,
    ]);

    const modal = el('div', { className: 'wm-studio-modal' }, [
      sidebar,
      mainPane,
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
    if (activeTab === 'shortcuts' && shortcutCapturingId) {
      const activeCaptureBtn = root.querySelector(
        `.wm-shortcut-capture-btn[data-shortcut-id="${shortcutCapturingId}"]`
      );
      if (activeCaptureBtn) activeCaptureBtn.focus();
    }
  }

  async function openStudio() {
    window.dispatchEvent(new Event('wm-request-track-sync'));
    reportTrack(true);
    const [nextThemes, nextRpc, nextUpdater, nextLyrics, nextShortcuts] = await Promise.all([
      ipcRenderer.invoke('themes:get-state'),
      ipcRenderer.invoke('rpc:get-status').catch(() => null),
      ipcRenderer.invoke('updater:get-status').catch(() => null),
      ipcRenderer.invoke('lyrics:get-config').catch(() => null),
      ipcRenderer.invoke('shortcuts:get-state').catch(() => null),
    ]);
    if (nextThemes) themeState = nextThemes;
    if (nextRpc) {
      rpcState = nextRpc;
      prevRpcConnected = nextRpc.state === 'connected';
    }
    if (nextUpdater) {
      updaterState = nextUpdater;
    }
    if (nextLyrics) {
      lyricsConfig = nextLyrics;
    }
    if (nextShortcuts) {
      shortcutsState = nextShortcuts;
    }
    rpcDraftClientId = null;
    lyricsApiKeyDraft = null;
    shortcutResetConfirmOpen = false;
    studioOpen = true;
    renderUpdatePopup();
    renderStudio();
  }

  function closeStudio(revertDraft) {
    if (openSelectCloseFn) openSelectCloseFn();
    setShortcutCapturing(null);
    shortcutResetConfirmOpen = false;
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
    suppressShortcutBlur = true;
    try {
      while (root.firstChild) {
        root.removeChild(root.firstChild);
      }
    } finally {
      suppressShortcutBlur = false;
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
    suppressShortcutBlur = true;
    try {
      while (root.firstChild) {
        root.removeChild(root.firstChild);
      }
    } finally {
      suppressShortcutBlur = false;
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
    if (
      tabName === 'browse' ||
      tabName === 'editor' ||
      tabName === 'lyrics' ||
      tabName === 'shared-links' ||
      tabName === 'shortcuts' ||
      tabName === 'rpc' ||
      tabName === 'updates'
    ) {
      activeTab = tabName;
    }
    openStudio();
  });

  ipcRenderer.on('lyrics:config-updated', (_event, nextCfg) => {
    if (!nextCfg) return;
    const prevKey = `${JSON.stringify(lyricsConfig.providers)}|${lyricsConfig.betterLyricsApiKey}|${lyricsConfig.preferWordSync}|${lyricsConfig.allowApproximate}`;
    const nextKey = `${JSON.stringify(nextCfg.providers)}|${nextCfg.betterLyricsApiKey}|${nextCfg.preferWordSync}|${nextCfg.allowApproximate}`;
    lyricsConfig = nextCfg;
    if (prevKey !== nextKey) {
      lyricsByVideoId.clear();
    }
    if (!lyricsConfig.enabled) {
      disableLyricsHijack();
    } else {
      const track = extractTrackInfo();
      if (track) syncLyricsForTrack(track);
      else renderLyricsOverlay();
    }
    if (studioOpen && activeTab === 'lyrics') {
      renderStudio();
    }
  });

  ipcRenderer.on('updater:status-updated', (_event, nextUpdater) => {
    if (!nextUpdater) return;
    const prevStatus = updaterState && updaterState.status;
    updaterState = nextUpdater;
    if (prevStatus !== 'ready' && nextUpdater.status === 'ready') {
      popupHiddenForDownload = false;
    }
    renderUpdatePopup();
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

  function executePlayerCommand(payload) {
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
    } else if (payload.action === 'seek-delta') {
      const delta = Number(payload.value) || 0;
      const vid = document.querySelector('video');
      const cur = (vid && Number.isFinite(vid.currentTime) ? vid.currentTime : latestMainTrack && Number.isFinite(latestMainTrack.currentTime) ? latestMainTrack.currentTime : 0);
      const dur = vid && Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 1e9;
      const targetSec = Math.max(0, Math.min(dur, cur + delta));
      window.postMessage(
        {
          source: 'wired-music-player-cmd',
          action: 'seek',
          seconds: targetSec,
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
    } else if (payload.action === 'volume-delta') {
      const delta = Number(payload.value) || 0;
      const vid = document.querySelector('video');
      const curVol =
        latestMainTrack && Number.isFinite(latestMainTrack.volume)
          ? latestMainTrack.volume
          : vid && Number.isFinite(vid.volume)
            ? Math.round(vid.volume * 100)
            : 50;
      const nextVol = Math.max(0, Math.min(100, curVol + delta));
      window.postMessage(
        {
          source: 'wired-music-player-cmd',
          action: 'volume',
          volume: nextVol,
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
    } else if (payload.action === 'toggle-dislike') {
      const likeRenderer = bar ? bar.querySelector('ytmusic-like-button-renderer') : null;
      const dislikeBtn =
        (likeRenderer &&
          (likeRenderer.querySelector('button[aria-label*="Dislike" i]') ||
            likeRenderer.querySelector('#button-shape-dislike button') ||
            likeRenderer.querySelector('.dislike button'))) ||
        findBarControl(bar, [
          'ytmusic-like-button-renderer button[aria-label*="Dislike" i]',
          'ytmusic-like-button-renderer #button-shape-dislike button',
          '.dislike button',
        ]);
      if (dislikeBtn) dislikeBtn.click();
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
  }

  ipcRenderer.on('player:control', (_event, payload) => {
    executePlayerCommand(payload);
  });

  ipcRenderer.on('shortcuts:action', (_event, actionId) => {
    const actionMap = {
      prev: { action: 'prev' },
      next: { action: 'next' },
      togglePlay: { action: 'play-pause' },
      play: { action: 'play-local' },
      pause: { action: 'pause-local' },
      seekForward: { action: 'seek-delta', value: 10 },
      seekBackward: { action: 'seek-delta', value: -10 },
      volumeUp: { action: 'volume-delta', value: 10 },
      volumeDown: { action: 'volume-delta', value: -10 },
      like: { action: 'toggle-like' },
      dislike: { action: 'toggle-dislike' },
      shuffle: { action: 'shuffle' },
      repeat: { action: 'repeat' },
    };
    const cmd = actionMap[actionId];
    if (cmd) executePlayerCommand(cmd);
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
    syncCustomTitleBar();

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
      if (openSelectCloseFn) {
        e.preventDefault();
        e.stopPropagation();
        openSelectCloseFn();
        return;
      }
      if (sharedLinkModalOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeSharedLinkModal('close');
        void applySharedLinkAction('close', null);
        return;
      }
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
      if (shortcutCapturingId) {
        e.preventDefault();
        e.stopPropagation();
        setShortcutCapturing(null);
        renderStudio();
        return;
      }
      if (studioOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeStudio(true);
      }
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
      captionTracks:
        hintsMatchVideo && Array.isArray(latestMainTrack.captionTracks)
          ? latestMainTrack.captionTracks
          : [],
      musicVideoType:
        hintsMatchVideo && typeof latestMainTrack.musicVideoType === 'string'
          ? latestMainTrack.musicVideoType
          : '',
      isLive: Boolean(hintsMatchVideo && latestMainTrack.isLive),
    };
  }

  function reportTrack(force = false) {
    const track = extractTrackInfo();
    if (!track) return;

    latestTitleBarTrack = track;
    syncCustomTitleBar();
    syncLyricsForTrack(track);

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

  ipcRenderer.on('window:state-updated', (_event, nextWinState) => {
    if (nextWinState) {
      windowState = { ...windowState, ...nextWinState };
      syncCustomTitleBar();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    syncCustomTitleBar();
  });

  ipcRenderer.on('shared-links:config-updated', (_event, nextCfg) => {
    if (nextCfg) {
      sharedLinksConfig = nextCfg;
      syncShareConfigToMainWorld();
      if (studioOpen && activeTab === 'shared-links') {
        const activeEl = document.activeElement;
        const isTyping = activeEl && activeEl.tagName === 'INPUT' && activeEl.type === 'text';
        if (!isTyping) renderStudio();
      }
    }
  });

  ipcRenderer.on('shared-links:prompt', (_event, payload) => {
    if (!payload || !payload.link) {
      ipcRenderer.send('shared-links:settled');
      return;
    }
    openSharedLinkDialog(payload.link, payload.formattedUrl);
  });

  ipcRenderer.on('shared-links:execute', (_event, payload) => {
    if (!payload || !payload.link) {
      ipcRenderer.send('shared-links:settled');
      return;
    }
    void applySharedLinkAction(payload.action || 'play', payload.link);
  });

  // --- Bootstrap Branding & Theme UI ---
  async function initWiredUI() {
    try {
      branding = await ipcRenderer.invoke('branding:get');
      themeState = await ipcRenderer.invoke('themes:get-state');
      const [nextUpdater, nextCast, nextLyrics, nextSharedLinks, nextWinState, nextRpc] = await Promise.all([
        ipcRenderer.invoke('updater:get-status').catch(() => null),
        ipcRenderer.invoke('cast:get-state').catch(() => null),
        ipcRenderer.invoke('lyrics:get-config').catch(() => null),
        ipcRenderer.invoke('shared-links:get-config').catch(() => null),
        ipcRenderer.invoke('window:get-state').catch(() => null),
        ipcRenderer.invoke('rpc:get-status').catch(() => null),
      ]);
      if (nextUpdater) updaterState = nextUpdater;
      if (nextCast) castState = nextCast;
      if (nextLyrics) lyricsConfig = nextLyrics;
      if (nextSharedLinks) sharedLinksConfig = nextSharedLinks;
      if (nextWinState) windowState = { ...windowState, ...nextWinState };
      if (nextRpc) rpcState = nextRpc;
      syncShareConfigToMainWorld();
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
      syncCastButtonState();
      attachAdWatchers();
      renderUpdatePopup();
      renderLyricsOverlay();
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
        syncCastButtonState();
        renderLyricsOverlay();
      }, 220);
    };

    const observer = new MutationObserver(() => {
      scheduleDomSync();
    });

    const target = document.body || document.documentElement;
    if (target) {
      observer.observe(target, { childList: true, subtree: true });
    }

    ipcRenderer.send('shared-links:renderer-ready');
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initWiredUI, { once: true });
  } else {
    initWiredUI();
  }
}
