const SHORTCUT_CATALOG = [
  { id: 'prev', label: 'Previous track', defaultAccelerator: 'Shift+Alt+Left' },
  { id: 'next', label: 'Next track', defaultAccelerator: 'Shift+Alt+Right' },
  { id: 'togglePlay', label: 'Play / pause', defaultAccelerator: 'Shift+Alt+Space' },
  { id: 'play', label: 'Play', defaultAccelerator: null },
  { id: 'pause', label: 'Pause', defaultAccelerator: null },
  { id: 'seekForward', label: 'Seek forward 10s', defaultAccelerator: null },
  { id: 'seekBackward', label: 'Seek backward 10s', defaultAccelerator: null },
  { id: 'volumeUp', label: 'Volume up', defaultAccelerator: null },
  { id: 'volumeDown', label: 'Volume down', defaultAccelerator: null },
  { id: 'like', label: 'Like', defaultAccelerator: null },
  { id: 'dislike', label: 'Dislike', defaultAccelerator: null },
  { id: 'shuffle', label: 'Shuffle', defaultAccelerator: null },
  { id: 'repeat', label: 'Repeat', defaultAccelerator: null },
  { id: 'toggleMiniPlayer', label: 'Toggle Mini Player', defaultAccelerator: 'CommandOrControl+Shift+M' },
  { id: 'toggleSettings', label: 'Toggle Settings', defaultAccelerator: 'CommandOrControl+Shift+T' },
];

const DEFAULT_SHORTCUTS_CONFIG = {
  enabled: true,
  binds: {},
};

const MOD_TOKENS = {
  control: 'ctrl',
  ctrl: 'ctrl',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
  super: 'meta',
  meta: 'meta',
  win: 'meta',
  windows: 'meta',
  cmd: 'meta',
  command: 'meta',
  cmdorctrl: 'cmdOrCtrl',
  commandorcontrol: 'cmdOrCtrl',
};

const KEY_ALIASES = {
  esc: 'Escape',
  escape: 'Escape',
  return: 'Enter',
  enter: 'Enter',
  space: 'Space',
  ' ': 'Space',
  arrowleft: 'Left',
  arrowright: 'Right',
  arrowup: 'Up',
  arrowdown: 'Down',
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
  plus: 'Plus',
  add: 'Plus',
  subtract: 'Minus',
  minus: '-',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  del: 'Delete',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  insert: 'Insert',
};

const BLOCKED_KEYS = new Set([
  'mediaplaypause',
  'mediaplay',
  'mediastop',
  'mediapause',
  'medianexttrack',
  'mediaprevioustrack',
  'volumeup',
  'volumedown',
  'volumemute',
]);

const EVENT_KEY_ALIASES = {
  ' ': 'Space',
  Spacebar: 'Space',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  Esc: 'Escape',
};

function isShortcutActionId(value) {
  return SHORTCUT_CATALOG.some((item) => item.id === value);
}

function normalizeShortcutsConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawBinds = src.binds && typeof src.binds === 'object' ? src.binds : {};
  const binds = {};
  for (const item of SHORTCUT_CATALOG) {
    if (Object.prototype.hasOwnProperty.call(rawBinds, item.id)) {
      const val = rawBinds[item.id];
      binds[item.id] = typeof val === 'string' && val.trim() ? val.trim() : null;
    }
  }
  return {
    enabled: src.enabled !== false,
    binds,
  };
}

function resolveShortcutBinds(overrides) {
  const binds = overrides && typeof overrides === 'object' ? overrides : {};
  const resolved = {};
  for (const item of SHORTCUT_CATALOG) {
    if (Object.prototype.hasOwnProperty.call(binds, item.id)) {
      const value = binds[item.id];
      resolved[item.id] = typeof value === 'string' && value.trim() ? value.trim() : null;
      continue;
    }
    resolved[item.id] = item.defaultAccelerator;
  }
  return resolved;
}

function canonicalKey(raw) {
  const token = String(raw || '').trim();
  if (!token) return '';
  const lower = token.toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower];
  if (/^f([1-9]|1[0-9]|2[0-4])$/.test(lower)) return lower.toUpperCase();
  if (token.length === 1) return token.toUpperCase();
  return token[0].toUpperCase() + token.slice(1);
}

function parseAccelerator(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return null;

  const parsed = {
    ctrl: false,
    alt: false,
    shift: false,
    meta: false,
    cmdOrCtrl: false,
    key: '',
  };
  for (const part of parts) {
    const mod = MOD_TOKENS[part.toLowerCase()];
    if (mod) {
      parsed[mod] = true;
      continue;
    }
    if (parsed.key) return null;
    parsed.key = canonicalKey(part);
  }
  if (!parsed.key) return null;
  return parsed;
}

function acceleratorDisplayParts(raw, platform = process.platform) {
  const parsed = parseAccelerator(raw);
  if (!parsed) return String(raw || '').split('+').filter(Boolean);
  const parts = [];
  if (parsed.cmdOrCtrl) parts.push(platform === 'darwin' ? 'Cmd' : 'Ctrl');
  else if (parsed.ctrl) parts.push('Ctrl');
  if (parsed.alt) parts.push(platform === 'darwin' ? 'Option' : 'Alt');
  if (parsed.shift) parts.push('Shift');
  if (parsed.meta && !parsed.cmdOrCtrl) parts.push(platform === 'darwin' ? 'Cmd' : 'Win');
  parts.push(parsed.key);
  return parts;
}

function formatAccelerator(parsed, platform = process.platform) {
  const mods = [];
  if (parsed.cmdOrCtrl) mods.push('CommandOrControl');
  else if (parsed.ctrl) mods.push('Ctrl');
  if (parsed.alt) mods.push('Alt');
  if (parsed.shift) mods.push('Shift');
  if (parsed.meta && !parsed.cmdOrCtrl) mods.push(platform === 'darwin' ? 'Command' : 'Super');
  mods.push(parsed.key);
  return mods.join('+');
}

function acceleratorFingerprint(parsed, platform = process.platform) {
  const ctrl = parsed.ctrl || (parsed.cmdOrCtrl && platform !== 'darwin');
  const meta = parsed.meta || (parsed.cmdOrCtrl && platform === 'darwin');
  return `${ctrl ? 'c' : ''}${parsed.alt ? 'a' : ''}${parsed.shift ? 's' : ''}${meta ? 'm' : ''}+${parsed.key.toLowerCase()}`;
}

function hasNonShiftModifier(parsed) {
  return Boolean(parsed.ctrl || parsed.alt || parsed.meta || parsed.cmdOrCtrl);
}

function reservedAcceleratorReason(parsed, platform = process.platform) {
  if (BLOCKED_KEYS.has(parsed.key.toLowerCase())) {
    return 'Media and volume keys stay with the system media controls.';
  }
  if (!hasNonShiftModifier(parsed)) {
    return 'Use Ctrl, Alt, or Cmd plus a key. Shift alone would steal typing.';
  }

  const fp = acceleratorFingerprint(parsed, platform);
  const denied = new Set(['a+f4', 'a+tab', 'a+escape', 'c+escape', 'ca+delete', 'cas+delete']);
  if (platform === 'win32' || platform === 'linux') {
    for (const key of ['l', 'd', 'tab', 'e', 'r', 'x', 'i', 's']) denied.add(`m+${key}`);
    denied.add('m+escape');
  }
  if (platform === 'darwin') {
    for (const key of ['tab', 'space', 'q', 'w', 'h', 'm']) denied.add(`m+${key}`);
    denied.add('am+escape');
  }
  if (denied.has(fp)) return 'This shortcut is reserved by the operating system.';
  return null;
}

function validateGlobalAccelerator(raw, platform = process.platform) {
  const parsed = parseAccelerator(raw);
  if (!parsed) return { ok: false, reason: 'Not a valid shortcut.' };
  const reserved = reservedAcceleratorReason(parsed, platform);
  if (reserved) return { ok: false, reason: reserved };
  return { ok: true, accelerator: formatAccelerator(parsed, platform), parsed };
}

function duplicateAcceleratorId(candidate, resolved, platform = process.platform, exceptId) {
  const fp = acceleratorFingerprint(candidate, platform);
  for (const [id, accel] of Object.entries(resolved)) {
    if (!accel || id === exceptId) continue;
    const parsed = parseAccelerator(accel);
    if (!parsed) continue;
    if (acceleratorFingerprint(parsed, platform) === fp) return id;
  }
  return null;
}

function acceleratorFromKeyboardEvent(event, platform = process.platform) {
  if (!event || !event.key) return null;
  const lower = String(event.key).toLowerCase();
  if (['control', 'shift', 'alt', 'meta', 'os'].includes(lower)) return null;

  const parsed = {
    ctrl: false,
    alt: Boolean(event.altKey),
    shift: Boolean(event.shiftKey),
    meta: false,
    cmdOrCtrl: false,
    key: canonicalKey(EVENT_KEY_ALIASES[event.key] || event.key),
  };
  if (!parsed.key) return null;

  if (platform === 'darwin') {
    parsed.cmdOrCtrl = Boolean(event.metaKey);
    parsed.ctrl = Boolean(event.ctrlKey);
  } else {
    parsed.cmdOrCtrl = Boolean(event.ctrlKey);
    parsed.meta = Boolean(event.metaKey);
  }
  return formatAccelerator(parsed, platform);
}

class WiredShortcutManager {
  constructor({ initialConfig, globalShortcutApi, platform, onAction, onConfigChange } = {}) {
    this.config = normalizeShortcutsConfig(initialConfig);
    this.globalShortcut = globalShortcutApi || null;
    this.platform =
      platform === 'darwin' || platform === 'win32'
        ? platform
        : process.platform === 'darwin' || process.platform === 'win32'
          ? process.platform
          : 'linux';
    this.onAction = typeof onAction === 'function' ? onAction : () => {};
    this.onConfigChange = typeof onConfigChange === 'function' ? onConfigChange : () => {};
    this.registered = [];
    this.capturing = false;
  }

  getConfig() {
    return {
      enabled: this.config.enabled,
      binds: { ...this.config.binds },
    };
  }

  getState() {
    const resolved = resolveShortcutBinds(this.config.binds);
    const rows = SHORTCUT_CATALOG.map((item) => {
      const accelerator = resolved[item.id];
      const hasOverride = Object.prototype.hasOwnProperty.call(this.config.binds, item.id);
      const source = hasOverride
        ? accelerator
          ? 'custom'
          : 'unbound'
        : accelerator
          ? 'default'
          : 'unbound';
      return {
        id: item.id,
        label: item.label,
        accelerator,
        defaultAccelerator: item.defaultAccelerator,
        source,
      };
    });
    return {
      enabled: this.config.enabled,
      rows,
    };
  }

  _persist() {
    this.onConfigChange(this.getConfig());
  }

  unregisterAll() {
    if (!this.globalShortcut) {
      this.registered = [];
      return;
    }
    for (const acc of this.registered) {
      try {
        this.globalShortcut.unregister(acc);
      } catch (_e) {}
    }
    this.registered = [];
  }

  rebind() {
    this.unregisterAll();
    if (!this.globalShortcut || !this.config.enabled || this.capturing) return;

    const resolved = resolveShortcutBinds(this.config.binds);
    for (const item of SHORTCUT_CATALOG) {
      const accelerator = resolved[item.id];
      if (!accelerator) continue;
      const checked = validateGlobalAccelerator(accelerator, this.platform);
      if (!checked.ok) continue;
      let ok = false;
      try {
        ok = Boolean(
          this.globalShortcut.register(checked.accelerator, () => {
            this.onAction(item.id);
          })
        );
      } catch (_e) {
        ok = false;
      }
      if (ok) {
        this.registered.push(checked.accelerator);
      }
    }
  }

  setEnabled(enabled) {
    this.config.enabled = Boolean(enabled);
    this._persist();
    this.rebind();
    return this.getState();
  }

  setCapturing(active) {
    const next = Boolean(active);
    if (this.capturing === next) return;
    this.capturing = next;
    if (next) {
      this.unregisterAll();
    } else {
      this.rebind();
    }
  }

  setBind(id, accelerator) {
    if (!isShortcutActionId(id)) {
      return { ok: false, reason: 'Unknown shortcut action.', state: this.getState() };
    }
    const nextBinds = { ...this.config.binds };
    if (accelerator === null || accelerator === '') {
      nextBinds[id] = null;
      this.config.binds = nextBinds;
      this._persist();
      this.rebind();
      return { ok: true, state: this.getState() };
    }

    const checked = validateGlobalAccelerator(accelerator, this.platform);
    if (!checked.ok) {
      return { ok: false, reason: checked.reason, state: this.getState() };
    }

    const resolved = resolveShortcutBinds(nextBinds);
    const dupId = duplicateAcceleratorId(checked.parsed, resolved, this.platform, id);
    if (dupId) {
      const dupItem = SHORTCUT_CATALOG.find((item) => item.id === dupId);
      return {
        ok: false,
        reason: `Already used by ${dupItem ? dupItem.label : dupId}.`,
        state: this.getState(),
      };
    }

    if (this.globalShortcut) {
      this.unregisterAll();
      let probeOk = false;
      try {
        probeOk = Boolean(this.globalShortcut.register(checked.accelerator, () => {}));
      } catch (_e) {
        probeOk = false;
      }
      try {
        this.globalShortcut.unregister(checked.accelerator);
      } catch (_e) {}
      if (!probeOk) {
        this.rebind();
        return {
          ok: false,
          reason: 'Already used by the system or another app.',
          state: this.getState(),
        };
      }
    }

    nextBinds[id] = checked.accelerator;
    this.config.binds = nextBinds;
    this._persist();
    this.rebind();
    return { ok: true, state: this.getState() };
  }

  reset(id) {
    if (!id) {
      this.config.binds = {};
      this._persist();
      this.rebind();
      return { ok: true, state: this.getState() };
    }
    if (!isShortcutActionId(id)) {
      return { ok: false, reason: 'Unknown shortcut action.', state: this.getState() };
    }
    const nextBinds = { ...this.config.binds };
    delete nextBinds[id];
    this.config.binds = nextBinds;
    this._persist();
    this.rebind();
    return { ok: true, state: this.getState() };
  }

  destroy() {
    this.unregisterAll();
  }
}

module.exports = {
  SHORTCUT_CATALOG,
  DEFAULT_SHORTCUTS_CONFIG,
  isShortcutActionId,
  normalizeShortcutsConfig,
  resolveShortcutBinds,
  parseAccelerator,
  acceleratorDisplayParts,
  formatAccelerator,
  acceleratorFingerprint,
  reservedAcceleratorReason,
  validateGlobalAccelerator,
  duplicateAcceleratorId,
  acceleratorFromKeyboardEvent,
  WiredShortcutManager,
};
