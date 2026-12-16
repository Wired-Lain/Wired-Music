const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_GLOBAL_EFFECTS = {
  accentGlow: true,
};

function normalizeGlobalEffects(raw) {
  return {
    accentGlow:
      raw && typeof raw.accentGlow === 'boolean'
        ? raw.accentGlow
        : DEFAULT_GLOBAL_EFFECTS.accentGlow,
  };
}

const BUILTIN_THEMES = [
  {
    id: 'wired-neon',
    name: 'Wired Neon',
    description: 'Signature pink-to-orange theme matching the Wired Music logo',
    builtin: true,
    colors: {
      bg: '#0b0812',
      surface: '#151022',
      surfaceHover: '#221a36',
      playerBar: '#100c1c',
      accent: '#ff477e',
      accentSecondary: '#ff9248',
      text: '#f8f4ff',
      textMuted: '#a698c2',
    },
    effects: {
      glassmorphism: true,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.24,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'wired-lain',
    name: 'The Wired (Lain)',
    description: 'Cyber terminal black with crimson-neon and phosphor cyan highlights',
    builtin: true,
    colors: {
      bg: '#05070a',
      surface: '#0c1017',
      surfaceHover: '#161e2b',
      playerBar: '#080b10',
      accent: '#ff2a6d',
      accentSecondary: '#05d9e8',
      text: '#e6f1ff',
      textMuted: '#7f93ad',
    },
    effects: {
      glassmorphism: true,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.2,
      wallpaperBlur: 6,
    },
    customCss: `/* Subtle Wired CRT scanline sheen */
body::after {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 9999;
  background: repeating-linear-gradient(
    0deg,
    rgba(5, 217, 232, 0.018) 0px,
    rgba(5, 217, 232, 0.018) 1px,
    transparent 1px,
    transparent 3px
  );
}`,
  },
  {
    id: 'default',
    name: 'Default Dark',
    description: 'Original YouTube Music dark palette with Wired Music branding',
    builtin: true,
    isNativeDefault: true,
    colors: {
      bg: '#030303',
      surface: '#121212',
      surfaceHover: '#212121',
      playerBar: '#212121',
      accent: '#ff0033',
      accentSecondary: '#ff4e45',
      text: '#ffffff',
      textMuted: '#aaaaaa',
    },
    effects: {
      glassmorphism: false,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.2,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'oled-black',
    name: 'OLED Pitch Black',
    description: 'True #000000 black background built for OLED panels',
    builtin: true,
    colors: {
      bg: '#000000',
      surface: '#0a0a0a',
      surfaceHover: '#171717',
      playerBar: '#050505',
      accent: '#ff3b5c',
      accentSecondary: '#ff7b54',
      text: '#ffffff',
      textMuted: '#8f8f8f',
    },
    effects: {
      glassmorphism: false,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.2,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'midnight-indigo',
    name: 'Midnight Indigo',
    description: 'Deep twilight indigo with electric violet accents',
    builtin: true,
    colors: {
      bg: '#0b0f1e',
      surface: '#131a30',
      surfaceHover: '#1e2847',
      playerBar: '#0e1426',
      accent: '#6366f1',
      accentSecondary: '#a855f7',
      text: '#eef2ff',
      textMuted: '#94a3c8',
    },
    effects: {
      glassmorphism: true,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.24,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'sakura-rose',
    name: 'Sakura Rosé',
    description: 'Warm plum dark tones paired with soft cherry blossom pink',
    builtin: true,
    colors: {
      bg: '#140d17',
      surface: '#1f1524',
      surfaceHover: '#2d1f35',
      playerBar: '#19101e',
      accent: '#f472b6',
      accentSecondary: '#fda4af',
      text: '#fdf2f8',
      textMuted: '#b89ab0',
    },
    effects: {
      glassmorphism: true,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.24,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'nord-frost',
    name: 'Nordic Frost',
    description: 'Arctic slate blue-grey with crisp frost cyan highlights',
    builtin: true,
    colors: {
      bg: '#242933',
      surface: '#2e3440',
      surfaceHover: '#3b4252',
      playerBar: '#272c36',
      accent: '#88c0d0',
      accentSecondary: '#81a1c1',
      text: '#eceff4',
      textMuted: '#a5b1c2',
    },
    effects: {
      glassmorphism: true,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.22,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'matcha-forest',
    name: 'Matcha Forest',
    description: 'Deep pine shadows with calm emerald and mint highlights',
    builtin: true,
    colors: {
      bg: '#09120e',
      surface: '#112019',
      surfaceHover: '#1a3026',
      playerBar: '#0d1914',
      accent: '#34d399',
      accentSecondary: '#6ee7b7',
      text: '#ecfdf5',
      textMuted: '#8bb5a3',
    },
    effects: {
      glassmorphism: true,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.22,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'coffee-espresso',
    name: 'Espresso Mocha',
    description: 'Rich roasted dark brown with warm amber and gold highlights',
    builtin: true,
    mode: 'dark',
    colors: {
      bg: '#120e0b',
      surface: '#1c1612',
      surfaceHover: '#2b221c',
      playerBar: '#17120e',
      accent: '#d97706',
      accentSecondary: '#f59e0b',
      text: '#f8f1e7',
      textMuted: '#a89684',
    },
    effects: {
      glassmorphism: true,
      accentGlow: true,
      wallpaperUrl: '',
      wallpaperOpacity: 0.22,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'wired-daylight',
    name: 'Wired Daylight',
    description: 'Crisp porcelain white with the signature Wired pink-to-orange accent',
    builtin: true,
    mode: 'light',
    colors: {
      bg: '#f7f6fb',
      surface: '#ffffff',
      surfaceHover: '#efeaf8',
      playerBar: '#ffffff',
      accent: '#ec2c69',
      accentSecondary: '#f97316',
      text: '#181326',
      textMuted: '#64597a',
    },
    effects: {
      glassmorphism: true,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.16,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'cloud-minimal',
    name: 'Cloud Light',
    description: 'Clean bright minimal daylight mode with vivid ruby highlights',
    builtin: true,
    mode: 'light',
    colors: {
      bg: '#f8f9fb',
      surface: '#ffffff',
      surfaceHover: '#eef0f5',
      playerBar: '#ffffff',
      accent: '#e11d48',
      accentSecondary: '#fb7185',
      text: '#111827',
      textMuted: '#6b7280',
    },
    effects: {
      glassmorphism: false,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.16,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'sakura-blossom',
    name: 'Sakura Blossom',
    description: 'Soft blush-white aesthetic with cherry blossom rose accents',
    builtin: true,
    mode: 'light',
    colors: {
      bg: '#fdf6f9',
      surface: '#ffffff',
      surfaceHover: '#f9e6ef',
      playerBar: '#fff9fb',
      accent: '#db2777',
      accentSecondary: '#f472b6',
      text: '#2b1423',
      textMuted: '#7d566d',
    },
    effects: {
      glassmorphism: true,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.16,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'warm-latte',
    name: 'Warm Latte',
    description: 'Cozy cream-paper light palette with terracotta & caramel accents',
    builtin: true,
    mode: 'light',
    colors: {
      bg: '#f7f2ea',
      surface: '#fdfaf5',
      surfaceHover: '#efe5d8',
      playerBar: '#fbf6ee',
      accent: '#c2410c',
      accentSecondary: '#ea580c',
      text: '#29211a',
      textMuted: '#786858',
    },
    effects: {
      glassmorphism: false,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.16,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'glacier-mint',
    name: 'Glacier Mint',
    description: 'Airy ice-blue and seafoam light theme with crisp teal accents',
    builtin: true,
    mode: 'light',
    colors: {
      bg: '#f2f9f9',
      surface: '#ffffff',
      surfaceHover: '#e0f2f1',
      playerBar: '#f8fcfc',
      accent: '#0d9488',
      accentSecondary: '#0ea5e9',
      text: '#102a2e',
      textMuted: '#54747a',
    },
    effects: {
      glassmorphism: true,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.16,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    description: 'Soft periwinkle daylight palette with vivid violet-indigo accents',
    builtin: true,
    mode: 'light',
    colors: {
      bg: '#f5f3ff',
      surface: '#ffffff',
      surfaceHover: '#eae4ff',
      playerBar: '#faf8ff',
      accent: '#7c3aed',
      accentSecondary: '#6366f1',
      text: '#1e1633',
      textMuted: '#695d87',
    },
    effects: {
      glassmorphism: true,
      accentGlow: false,
      wallpaperUrl: '',
      wallpaperOpacity: 0.16,
      wallpaperBlur: 8,
    },
    customCss: '',
  },
];

function isLightHex(hex) {
  if (typeof hex !== 'string') return false;
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58;
}

function hexToRgba(hex, alpha) {
  if (typeof hex !== 'string') return `rgba(255, 71, 126, ${alpha})`;
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(255, 71, 126, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function sanitizeHex(val, fallback) {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed) || /^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function sanitizeWallpaperUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed.replace(/["'()\\\r\n]/g, '');
  }
  return '';
}

function normalizeTheme(raw, forceCustom = false) {
  const base = BUILTIN_THEMES[0];
  const colors = raw && raw.colors ? raw.colors : {};
  const effects = raw && raw.effects ? raw.effects : {};
  const bgHex = sanitizeHex(colors.bg, base.colors.bg);

  return {
    id:
      typeof raw?.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `custom-${Date.now()}`,
    name:
      typeof raw?.name === 'string' && raw.name.trim()
        ? raw.name.trim().slice(0, 48)
        : 'Untitled Theme',
    description:
      typeof raw?.description === 'string'
        ? raw.description.trim().slice(0, 120)
        : 'Custom Wired Music theme',
    mode: isLightHex(bgHex) ? 'light' : 'dark',
    builtin: forceCustom ? false : Boolean(raw?.builtin),
    isNativeDefault: forceCustom ? false : Boolean(raw?.isNativeDefault),
    colors: {
      bg: bgHex,
      surface: sanitizeHex(colors.surface, base.colors.surface),
      surfaceHover: sanitizeHex(colors.surfaceHover, base.colors.surfaceHover),
      playerBar: sanitizeHex(colors.playerBar, base.colors.playerBar),
      accent: sanitizeHex(colors.accent, base.colors.accent),
      accentSecondary: sanitizeHex(
        colors.accentSecondary,
        base.colors.accentSecondary
      ),
      text: sanitizeHex(colors.text, base.colors.text),
      textMuted: sanitizeHex(colors.textMuted, base.colors.textMuted),
    },
    effects: {
      glassmorphism: Boolean(effects.glassmorphism),
      accentGlow: Boolean(effects.accentGlow),
      wallpaperUrl: sanitizeWallpaperUrl(effects.wallpaperUrl),
      wallpaperOpacity: Math.min(
        0.9,
        Math.max(0.05, Number(effects.wallpaperOpacity ?? 0.24) || 0.24)
      ),
      wallpaperBlur: Math.min(
        30,
        Math.max(0, Number(effects.wallpaperBlur ?? 8) || 0)
      ),
    },
    customCss: typeof raw?.customCss === 'string' ? raw.customCss : '',
  };
}

function generateThemeCSS(themeInput, globalEffects) {
  const theme = normalizeTheme(themeInput);
  const fx = theme.effects;
  const hasGlobal = globalEffects && typeof globalEffects === 'object';
  const effectiveGlass = false;
  const effectiveGlow = hasGlobal
    ? Boolean(globalEffects.accentGlow)
    : Boolean(fx.accentGlow);

  if (theme.isNativeDefault && !theme.effects.wallpaperUrl && !theme.customCss.trim()) {
    const defaultGlassCSS = '';
    const defaultGlowCSS = effectiveGlow
      ? `
        #progress-bar.ytmusic-player-bar #primaryProgress.tp-yt-paper-progress,
        #progress-bar.ytmusic-player-bar .slider-knob-inner.tp-yt-paper-slider {
          box-shadow: 0 0 14px ${hexToRgba(theme.colors.accent, 0.55)} !important;
        }
        #wm-titlebar::before {
          box-shadow: 0 1px 10px ${hexToRgba(theme.colors.accent, 0.45)};
        }
      `
      : `
        #progress-bar.ytmusic-player-bar #primaryProgress.tp-yt-paper-progress,
        #progress-bar.ytmusic-player-bar .slider-knob-inner.tp-yt-paper-slider,
        #wm-titlebar::before {
          box-shadow: none !important;
        }
        .wm-studio-modal {
          box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65) !important;
        }
      `;
    return `
      :root,
      html,
      body,
      * {
        scrollbar-color: rgba(255, 255, 255, 0.3) transparent !important;
        scrollbar-width: thin !important;
      }
      :root,
      html,
      body {
        --wm-bg: ${theme.colors.bg};
        --wm-surface: ${theme.colors.surface};
        --wm-surface-hover: ${theme.colors.surfaceHover};
        --wm-player-bar: ${theme.colors.playerBar};
        --wm-accent: ${theme.colors.accent};
        --wm-accent-2: ${theme.colors.accentSecondary};
        --wm-accent-glow: ${effectiveGlow ? hexToRgba(theme.colors.accent, 0.45) : 'transparent'};
        --wm-accent-glow-strong: ${effectiveGlow ? hexToRgba(theme.colors.accentSecondary, 0.72) : 'transparent'};
        --wm-text: ${theme.colors.text};
        --wm-text-muted: ${theme.colors.textMuted};
        color-scheme: dark;
      }
      ytmusic-chip-cloud-renderer #chips {
        padding-bottom: 6px !important;
      }
      ytmusic-carousel #items,
      #items.ytmusic-carousel {
        padding-bottom: 8px !important;
      }
      ::-webkit-scrollbar {
        width: 8px !important;
        height: 6px !important;
      }
      ::-webkit-scrollbar-track {
        background: transparent !important;
      }
      ::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.3) !important;
        border-radius: 999px !important;
        border: none !important;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: rgba(255, 255, 255, 0.5) !important;
      }
      ${defaultGlassCSS}
      ${defaultGlowCSS}
    `;
  }

  const c = theme.colors;
  const isLight = isLightHex(c.bg);
  const hasWallpaper = Boolean(fx.wallpaperUrl);

  const bgMain = hasWallpaper ? hexToRgba(c.bg, isLight ? 0.84 : 0.72) : c.bg;
  const surfaceBg = effectiveGlass
    ? hexToRgba(c.surface, isLight ? 0.86 : 0.82)
    : c.surface;
  const playerBg = effectiveGlass
    ? hexToRgba(c.playerBar, isLight ? 0.88 : 0.84)
    : c.playerBar;
  const navBg = effectiveGlass
    ? hexToRgba(c.playerBar, isLight ? 0.88 : 0.84)
    : c.playerBar;
  const borderSubtle = hexToRgba(c.accent, isLight ? 0.20 : 0.22);
  const borderHairline = hexToRgba(c.text, isLight ? 0.10 : 0.09);
  const accentSoft = hexToRgba(c.accent, isLight ? 0.12 : 0.18);
  const accentGlowShadow = effectiveGlow
    ? `0 0 14px ${hexToRgba(c.accent, 0.55)}`
    : 'none';
  const isPureOled = c.bg.toLowerCase() === '#000000' && theme.id === 'oled-black';
  const smoothPageGradient = isPureOled
    ? `linear-gradient(160deg, ${hexToRgba(c.accent, 0.08)} 0%, #000000 45%, #000000 100%)`
    : isLight
      ? `radial-gradient(ellipse 85% 65% at 18% 0%, ${hexToRgba(c.accent, 0.11)} 0%, transparent 65%),
         radial-gradient(ellipse 75% 60% at 88% 100%, ${hexToRgba(c.accentSecondary, 0.08)} 0%, transparent 65%),
         linear-gradient(165deg, ${c.surface} 0%, ${c.bg} 55%, ${c.bg} 100%)`
      : `radial-gradient(ellipse 85% 65% at 18% 0%, ${hexToRgba(c.accent, 0.20)} 0%, transparent 65%),
         radial-gradient(ellipse 75% 60% at 88% 100%, ${hexToRgba(c.accentSecondary, 0.13)} 0%, transparent 65%),
         linear-gradient(165deg, ${c.surface} 0%, ${c.bg} 55%, ${c.bg} 100%)`;

  const wallpaperCSS = hasWallpaper
    ? `
      body::before {
        content: "";
        position: fixed;
        inset: -24px;
        z-index: 0;
        pointer-events: none;
        background-image: url("${fx.wallpaperUrl}");
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
        opacity: ${fx.wallpaperOpacity};
        filter: blur(${fx.wallpaperBlur}px);
        transform: scale(1.04);
      }
      ytmusic-app {
        position: relative;
        z-index: 1;
        background: transparent !important;
      }
    `
    : '';

  const glassCSS = '';

  const glowCSS = effectiveGlow
    ? `
      #wm-titlebar::before {
        box-shadow: 0 1px 10px ${hexToRgba(c.accent, 0.45)};
      }
      .wm-studio-modal {
        box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65), 0 0 24px ${hexToRgba(c.accent, 0.22)};
      }
    `
    : `
      #progress-bar.ytmusic-player-bar #primaryProgress.tp-yt-paper-progress,
      #progress-bar.ytmusic-player-bar .slider-knob-inner.tp-yt-paper-slider,
      #wm-titlebar::before {
        box-shadow: none !important;
      }
      .wm-studio-modal {
        box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65) !important;
      }
    `;

  const lightModeCSS = isLight
    ? `
      /* === Light Mode Surface, Text & Icon Contrast Overrides === */
      ytmusic-nav-bar,
      ytmusic-nav-bar yt-icon:not(ytmusic-cast-button yt-icon),
      ytmusic-nav-bar tp-yt-paper-icon-button:not(ytmusic-cast-button tp-yt-paper-icon-button),
      ytmusic-guide-renderer yt-icon,
      ytmusic-guide-entry-renderer .title,
      ytmusic-mini-guide-renderer,
      ytmusic-mini-guide-entry-renderer,
      ytmusic-mini-guide-entry-renderer yt-icon,
      ytmusic-player-bar,
      ytmusic-player-bar .left-controls,
      ytmusic-player-bar .middle-controls,
      ytmusic-player-bar .right-controls,
      ytmusic-player-bar yt-icon,
      ytmusic-player-bar tp-yt-paper-icon-button,
      ytmusic-player-bar button:not([aria-label*="Pause" i]):not([aria-label*="Play" i]),
      ytmusic-search-box yt-icon,
      ytmusic-menu-popup-renderer yt-icon,
      ytmusic-multi-page-menu-renderer yt-icon,
      ytmusic-player-queue-item .song-title,
      ytmusic-description-shelf-renderer,
      ytmusic-description-shelf-renderer yt-formatted-string {
        color: ${c.text} !important;
      }

      ytmusic-player-bar #play-pause-button,
      ytmusic-player-bar #play-pause-button yt-icon,
      ytmusic-player-bar #play-pause-button svg,
      ytmusic-player-bar .previous-button,
      ytmusic-player-bar .previous-button yt-icon,
      ytmusic-player-bar .next-button,
      ytmusic-player-bar .next-button yt-icon {
        color: ${c.text} !important;
        fill: currentColor !important;
      }

      ytmusic-search-box .search-box,
      ytmusic-search-box[opened] .search-box {
        background: ${c.surface} !important;
        box-shadow: 0 2px 10px ${hexToRgba(c.text, 0.06)} !important;
      }

      ytmusic-nav-bar,
      #nav-bar-background.ytmusic-app-layout {
        box-shadow: 0 2px 12px ${hexToRgba(c.text, 0.06)} !important;
      }

      ytmusic-player-bar,
      #player-bar-background.ytmusic-app-layout {
        box-shadow: 0 -2px 14px ${hexToRgba(c.text, 0.07)} !important;
      }

      ytmusic-menu-popup-renderer,
      ytmusic-multi-page-menu-renderer,
      ytd-multi-page-menu-renderer,
      tp-yt-paper-dialog,
      ytmusic-search-box #suggestion-list {
        box-shadow: 0 12px 34px ${hexToRgba(c.text, 0.14)} !important;
      }

      tp-yt-paper-tab:not(.iron-selected) {
        color: ${c.textMuted} !important;
      }

      ytmusic-responsive-list-item-renderer,
      ytmusic-two-row-item-renderer {
        color: ${c.text} !important;
      }

      ytmusic-carousel-shelf-basic-header-renderer yt-button-renderer button,
      ytmusic-carousel-shelf-basic-header-renderer .yt-spec-button-shape-next--outline,
      ytmusic-header-renderer yt-button-shape button {
        color: ${c.text} !important;
        border-color: ${hexToRgba(c.text, 0.22)} !important;
      }

      ytmusic-carousel-shelf-basic-header-renderer yt-button-renderer button:hover,
      ytmusic-carousel-shelf-basic-header-renderer .yt-spec-button-shape-next--outline:hover {
        background-color: ${c.surfaceHover} !important;
      }

      /* Keep white controls on dark artwork/video overlays */
      ytmusic-play-button-renderer,
      ytmusic-play-button-renderer yt-icon,
      .thumbnail-overlay,
      .thumbnail-overlay yt-icon,
      .ytp-chrome-bottom,
      .ytp-chrome-bottom *,
      .ytp-caption-window-container *,
      ytmusic-chip-cloud-chip-renderer[is-selected] a.yt-simple-endpoint,
      ytmusic-chip-cloud-chip-renderer[is-selected] yt-formatted-string {
        color: #ffffff !important;
      }
    `
    : '';

  return `
    /* === Wired Music Custom Theme: ${theme.name.replace(/\*\//g, '')} === */
    :root,
    html,
    body,
    ytmusic-app {
      --wm-bg: ${c.bg};
      --wm-surface: ${c.surface};
      --wm-surface-hover: ${c.surfaceHover};
      --wm-player-bar: ${c.playerBar};
      --wm-accent: ${c.accent};
      --wm-accent-2: ${c.accentSecondary};
      --wm-accent-glow: ${effectiveGlow ? hexToRgba(c.accent, 0.45) : 'transparent'};
      --wm-accent-glow-strong: ${effectiveGlow ? hexToRgba(c.accentSecondary, 0.72) : 'transparent'};
      --wm-text: ${c.text};
      --wm-text-muted: ${c.textMuted};

      --ytmusic-background: ${bgMain} !important;
      --ytmusic-color-black4: ${c.bg} !important;
      --ytmusic-color-black3: ${c.bg} !important;
      --ytmusic-color-black2: ${c.surface} !important;
      --ytmusic-color-black1: ${c.surfaceHover} !important;
      --ytmusic-color-grey5: ${c.surface} !important;
      --ytmusic-color-grey4: ${c.surfaceHover} !important;
      --ytmusic-color-grey3: ${c.textMuted} !important;
      --ytmusic-color-grey2: ${c.textMuted} !important;
      --ytmusic-color-white1: ${c.text} !important;
      --ytmusic-color-white1-alpha70: ${hexToRgba(c.text, 0.72)} !important;
      --ytmusic-color-white1-alpha50: ${hexToRgba(c.text, 0.52)} !important;
      --ytmusic-color-white1-alpha30: ${hexToRgba(c.text, 0.30)} !important;
      --ytmusic-color-white1-alpha20: ${hexToRgba(c.text, 0.18)} !important;
      --ytmusic-color-white1-alpha10: ${hexToRgba(c.text, 0.10)} !important;

      --yt-spec-base-background: ${bgMain} !important;
      --yt-spec-raised-background: ${c.surface} !important;
      --yt-spec-menu-background: ${c.surface} !important;
      --yt-spec-general-background-a: ${bgMain} !important;
      --yt-spec-general-background-b: ${c.surface} !important;
      --yt-spec-general-background-c: ${c.surfaceHover} !important;
      --yt-spec-text-primary: ${c.text} !important;
      --yt-spec-text-secondary: ${c.textMuted} !important;
      --yt-spec-text-disabled: ${hexToRgba(c.textMuted, 0.55)} !important;
      --yt-spec-brand-button-background: ${c.accent} !important;
      --yt-spec-call-to-action: ${c.accent} !important;
      --yt-spec-static-brand-red: ${c.accent} !important;
      --yt-spec-10-percent-layer: ${hexToRgba(c.text, 0.08)} !important;
      --yt-spec-badge-chip-background: ${c.surfaceHover} !important;
      --yt-spec-icon-active-other: ${c.text} !important;
      --yt-spec-icon-inactive: ${c.textMuted} !important;
      --yt-spec-icon-disabled: ${hexToRgba(c.textMuted, 0.45)} !important;
      --yt-spec-outline: ${hexToRgba(c.text, 0.14)} !important;
      --yt-spec-additive-background: ${hexToRgba(c.text, 0.06)} !important;
      --yt-spec-button-chip-background-hover: ${c.surfaceHover} !important;

      --ytmusic-nav-bar-background: ${navBg} !important;
      --ytmusic-player-bar-background: ${playerBg} !important;
      --ytmusic-guide-background: ${surfaceBg} !important;
      --ytmusic-setting-item-toggle-active: ${c.accent} !important;

      --paper-slider-active-color: ${c.accent} !important;
      --paper-slider-knob-color: ${c.accentSecondary} !important;
      --paper-slider-knob-start-color: ${c.accent} !important;
      --paper-slider-knob-start-border-color: ${c.accent} !important;
      --paper-slider-container-color: ${hexToRgba(c.text, 0.18)} !important;
      --paper-tabs-selection-bar-color: ${c.accent} !important;
    }

    html {
      color-scheme: ${isLight ? 'light' : 'dark'} !important;
      background-color: ${c.bg} !important;
      background-image: ${smoothPageGradient} !important;
      background-attachment: fixed !important;
      background-repeat: no-repeat !important;
      background-size: 100% 100% !important;
      color: ${c.text} !important;
      scrollbar-color: ${hexToRgba(c.accent, 0.45)} ${c.bg} !important;
      scrollbar-width: thin !important;
      min-height: 100% !important;
    }

    body {
      color-scheme: ${isLight ? 'light' : 'dark'} !important;
      background: transparent !important;
      background-color: transparent !important;
      color: ${c.text} !important;
      scrollbar-color: ${hexToRgba(c.accent, 0.45)} ${c.bg} !important;
      scrollbar-width: thin !important;
    }

    ytmusic-app,
    ytmusic-app-layout,
    #browse-page,
    ytmusic-browse-response,
    ytmusic-two-column-browse-results-renderer,
    #primary.ytmusic-two-column-browse-results-renderer,
    #secondary.ytmusic-two-column-browse-results-renderer,
    ytmusic-section-list-renderer,
    ytmusic-playlist-shelf-renderer,
    ytmusic-shelf-renderer,
    ytmusic-carousel-shelf-renderer,
    ytmusic-item-section-renderer,
    ytmusic-search-page,
    ytmusic-tabbed-search-results-renderer,
    ytmusic-detail-header-renderer,
    ytmusic-responsive-header-renderer,
    ytmusic-editable-playlist-detail-header-renderer,
    ytmusic-header-renderer,
    ytmusic-visual-header-renderer {
      background: transparent !important;
      background-color: transparent !important;
      color: ${c.text} !important;
    }

    /* Hide YouTube Music's blurred cover-art backdrop images */
    ytmusic-browse-response ytmusic-fullbleed-thumbnail-renderer,
    ytmusic-browse-response .background-image-container,
    ytmusic-browse-response ytmusic-background-overlay-renderer {
      display: none !important;
    }

    /* Clear YouTube Music's repeating background-gradient wrapper WITHOUT hiding its child content */
    .background-gradient.ytmusic-browse-response,
    ytmusic-browse-response[has-background_] .background-gradient,
    #background-gradient {
      background: transparent !important;
      background-color: transparent !important;
      background-image: none !important;
    }

    /* Keep artist hero banners visible while blending smoothly into theme background */
    ytmusic-immersive-header-renderer ytmusic-fullbleed-thumbnail-renderer {
      display: block !important;
    }

    ytmusic-immersive-header-renderer .gradient-container,
    ytmusic-immersive-header-renderer .image-gradient {
      background: linear-gradient(
        180deg,
        ${hexToRgba(c.bg, 0.2)} 0%,
        ${hexToRgba(c.bg, 0.72)} 68%,
        ${c.bg} 100%
      ) !important;
    }

    /* Sleek thin horizontal scrollbars on mood, queue chip bars & carousels */
    ytmusic-chip-cloud-renderer #chips {
      padding-bottom: 6px !important;
    }
    ytmusic-carousel #items,
    #items.ytmusic-carousel {
      padding-bottom: 8px !important;
    }

    /* Top Nav Bar */
    #nav-bar-background.ytmusic-app-layout,
    ytmusic-nav-bar {
      background: ${navBg} !important;
      border-bottom: 1px solid ${borderSubtle} !important;
    }

    #nav-bar-divider.ytmusic-app-layout {
      border-top-color: ${borderSubtle} !important;
    }

    /* Left Sidebar / Guide (Expanded, Mini & Drawer) */
    ytmusic-guide-renderer,
    ytmusic-guide-section-renderer,
    #guide-wrapper.ytmusic-app,
    #guide.ytmusic-app,
    #mini-guide.ytmusic-app,
    #mini-guide-background.ytmusic-app-layout,
    ytmusic-app-layout > #mini-guide-background,
    tp-yt-app-drawer #contentContainer,
    #guide-content.ytmusic-app {
      background: ${surfaceBg} !important;
      border-right: 1px solid ${borderHairline} !important;
    }

    ytmusic-guide-entry-renderer[active] tp-yt-paper-item,
    ytmusic-guide-entry-renderer:hover tp-yt-paper-item {
      background-color: ${accentSoft} !important;
      border-radius: 10px !important;
    }

    ytmusic-guide-entry-renderer[active] .title,
    ytmusic-guide-entry-renderer[active] yt-icon {
      color: ${c.accent} !important;
      fill: ${c.accent} !important;
    }

    /* Search Box */
    ytmusic-search-box .search-box,
    ytmusic-search-box[opened] .search-box {
      background: ${c.surface} !important;
      border: 1px solid ${borderSubtle} !important;
      border-radius: 10px !important;
    }

    ytmusic-search-box input.ytmusic-search-box {
      color: ${c.text} !important;
    }

    ytmusic-search-box input.ytmusic-search-box::placeholder {
      color: ${c.textMuted} !important;
    }

    ytmusic-search-box #suggestion-list,
    ytmusic-search-suggestions-section,
    ytmusic-search-suggestion {
      background: ${surfaceBg} !important;
      color: ${c.text} !important;
    }

    ytmusic-search-box #suggestion-list,
    ytmusic-search-suggestions-section {
      border: 1px solid ${borderSubtle} !important;
    }

    ytmusic-search-suggestion:hover {
      background: ${c.surfaceHover} !important;
    }

    /* Bottom Player Bar */
    ytmusic-player-bar,
    #player-bar-background.ytmusic-app-layout {
      background: ${playerBg} !important;
      border-top: 1px solid ${borderSubtle} !important;
    }

    /* Progress Bar & Slider */
    #progress-bar.ytmusic-player-bar #primaryProgress.tp-yt-paper-progress,
    #progress-bar.ytmusic-player-bar .slider-knob-inner.tp-yt-paper-slider {
      background: linear-gradient(90deg, ${c.accent}, ${c.accentSecondary}) !important;
      box-shadow: ${accentGlowShadow} !important;
    }

    #volume-slider #primaryProgress.tp-yt-paper-progress,
    #volume-slider .slider-knob-inner.tp-yt-paper-slider {
      background: ${c.accent} !important;
    }

    /* Player Page (Lyrics / Up Next / Related) */
    ytmusic-player-page,
    #player-page {
      background-color: ${hasWallpaper ? hexToRgba(c.bg, 0.90) : c.bg} !important;
      background-image: ${smoothPageGradient} !important;
      background-attachment: fixed !important;
      background-repeat: no-repeat !important;
      background-size: 100% 100% !important;
    }

    ytmusic-tab-renderer,
    ytmusic-player-queue {
      background: transparent !important;
    }

    ytmusic-player-queue-item[selected],
    ytmusic-player-queue-item:hover {
      background-color: ${accentSoft} !important;
      border-radius: 8px !important;
    }

    tp-yt-paper-tab.iron-selected {
      color: ${c.accent} !important;
    }

    #selectionBar.tp-yt-paper-tabs {
      border-color: ${c.accent} !important;
      background-color: ${c.accent} !important;
    }

    /* Chips / Mood Pills & Playlist Filter Chips */
    ytmusic-chip-cloud-chip-renderer a.yt-simple-endpoint,
    ytmusic-chip-cloud-chip-renderer a.ytmusic-chip-cloud-chip-renderer,
    ytmusic-chip-cloud-chip-renderer[chip-style] a.yt-simple-endpoint {
      background-color: ${c.surface} !important;
      color: ${c.text} !important;
      border: 1px solid ${borderSubtle} !important;
      transition: background-color 0.16s ease, border-color 0.16s ease !important;
    }

    ytmusic-chip-cloud-chip-renderer a.yt-simple-endpoint:hover,
    ytmusic-chip-cloud-chip-renderer a.ytmusic-chip-cloud-chip-renderer:hover {
      background-color: ${c.surfaceHover} !important;
      border-color: ${hexToRgba(c.accent, 0.45)} !important;
    }

    ytmusic-chip-cloud-chip-renderer[is-selected] a.yt-simple-endpoint,
    ytmusic-chip-cloud-chip-renderer[is-selected] a.ytmusic-chip-cloud-chip-renderer {
      background: linear-gradient(135deg, ${c.accent}, ${c.accentSecondary}) !important;
      color: #ffffff !important;
      border-color: transparent !important;
    }

    /* Cards, Lists, Explore Buttons, Popups, Dropdowns & Dialogs */
    ytmusic-responsive-list-item-renderer:hover,
    ytmusic-two-row-item-renderer:hover {
      background-color: ${hexToRgba(c.surfaceHover, 0.55)} !important;
      border-radius: 8px !important;
    }

    ytmusic-navigation-button-renderer button.ytmusic-navigation-button-renderer {
      background-color: ${c.surface} !important;
      color: ${c.text} !important;
      border: 1px solid ${borderHairline} !important;
    }

    ytmusic-navigation-button-renderer button.ytmusic-navigation-button-renderer:hover {
      background-color: ${c.surfaceHover} !important;
      border-color: ${borderSubtle} !important;
    }

    tp-yt-paper-listbox,
    ytmusic-menu-popup-renderer,
    ytmusic-multi-page-menu-renderer,
    ytmusic-multi-page-menu-renderer #container,
    ytmusic-multi-page-menu-renderer #header,
    ytd-multi-page-menu-renderer,
    ytd-multi-page-menu-renderer #container,
    ytd-active-account-header-renderer,
    tp-yt-paper-dialog,
    ytmusic-settings-page,
    ytmusic-setting-category-collection-renderer,
    ytmusic-add-to-playlist-renderer,
    ytmusic-playlist-form,
    yt-confirm-dialog-renderer,
    ytmusic-dismissable-dialog-renderer,
    ytmusic-dropdown-renderer #dropdown-content,
    ytmusic-toast-renderer,
    tp-yt-paper-toast {
      background-color: ${surfaceBg} !important;
      color: ${c.text} !important;
      border-color: ${borderSubtle} !important;
    }

    ytmusic-menu-popup-renderer,
    ytmusic-multi-page-menu-renderer,
    ytd-multi-page-menu-renderer,
    tp-yt-paper-dialog,
    ytmusic-add-to-playlist-renderer,
    ytmusic-settings-page,
    ytmusic-dropdown-renderer #dropdown-content {
      border: 1px solid ${borderSubtle} !important;
      border-radius: 12px !important;
    }

    ytmusic-menu-navigation-item-renderer:hover,
    ytmusic-menu-service-item-renderer:hover,
    ytmusic-toggle-menu-service-item-renderer:hover,
    ytmusic-dropdown-item-renderer:hover,
    ytmusic-playlist-add-to-option-renderer:hover,
    ytd-compact-link-renderer:hover {
      background-color: ${c.surfaceHover} !important;
    }

    ytmusic-menu-popup-renderer yt-formatted-string,
    ytmusic-multi-page-menu-renderer yt-formatted-string,
    ytmusic-settings-page yt-formatted-string,
    tp-yt-paper-dialog yt-formatted-string {
      color: ${c.text} !important;
    }

    ytmusic-settings-page .category-menu-item[selected],
    ytmusic-settings-page .category-menu-item:hover {
      background-color: ${accentSoft} !important;
      color: ${c.accent} !important;
    }

    /* Typography */
    .title.ytmusic-player-bar,
    .title.ytmusic-responsive-list-item-renderer,
    .title.ytmusic-two-row-item-renderer,
    .title.ytmusic-carousel-shelf-basic-header-renderer,
    ytmusic-app h1,
    ytmusic-app h2,
    ytmusic-app h3 {
      color: ${c.text} !important;
    }

    .byline.ytmusic-player-bar,
    .subtitle.ytmusic-two-row-item-renderer,
    .secondary-flex-columns.ytmusic-responsive-list-item-renderer,
    .time-info.ytmusic-player-bar,
    .strapline.ytmusic-carousel-shelf-basic-header-renderer {
      color: ${c.textMuted} !important;
    }

    /* Accent Buttons & Active Icons */
    yt-button-renderer.style-primary button,
    .play-button.ytmusic-play-button-renderer {
      --ytmusic-play-button-background-color: ${c.accent} !important;
    }

    ytmusic-like-button-renderer[like-status="LIKE"] #button-shape-like button {
      color: ${c.accent} !important;
    }

    /* Custom Scrollbars (Global Vertical + Horizontal Carousels & Chips) */
    *,
    ytmusic-carousel,
    ytmusic-carousel #items,
    #items.ytmusic-carousel,
    ytmusic-chip-cloud-renderer #chips,
    ytmusic-player-page #contents,
    ytmusic-tab-renderer,
    ytmusic-guide-renderer #sections {
      scrollbar-width: thin !important;
      scrollbar-color: ${hexToRgba(c.accent, 0.5)} transparent !important;
    }

    ::-webkit-scrollbar {
      display: block !important;
      width: 8px !important;
      height: 6px !important;
    }
    ::-webkit-scrollbar-track {
      background: transparent !important;
    }
    ::-webkit-scrollbar-thumb {
      background: ${hexToRgba(c.accent, 0.5)} !important;
      border-radius: 999px !important;
      border: none !important;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: ${hexToRgba(c.accent, 0.78)} !important;
    }

    ${wallpaperCSS}
    ${glassCSS}
    ${glowCSS}
    ${lightModeCSS}
    ${theme.customCss || ''}
  `;
}

function getStorePath(userDataPath) {
  return path.join(userDataPath, 'wired-music-themes.json');
}

function loadThemeStore(userDataPath) {
  const storePath = getStorePath(userDataPath);
  const fallback = {
    activeThemeId: 'wired-neon',
    customThemes: [],
    globalEffects: { ...DEFAULT_GLOBAL_EFFECTS },
  };

  try {
    if (!fs.existsSync(storePath)) {
      return fallback;
    }
    const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    const customThemes = Array.isArray(raw.customThemes)
      ? raw.customThemes.map((t) => normalizeTheme(t, true))
      : [];
    const activeThemeId =
      typeof raw.activeThemeId === 'string' && raw.activeThemeId.trim()
        ? raw.activeThemeId.trim()
        : fallback.activeThemeId;
    const globalEffects = normalizeGlobalEffects(raw.globalEffects);

    return { activeThemeId, customThemes, globalEffects };
  } catch (err) {
    console.error('Failed to load theme store:', err);
    return fallback;
  }
}

function saveThemeStore(userDataPath, store) {
  const storePath = getStorePath(userDataPath);
  const safeStore = {
    activeThemeId: store.activeThemeId || 'wired-neon',
    customThemes: Array.isArray(store.customThemes)
      ? store.customThemes.map((t) => normalizeTheme(t, true))
      : [],
    globalEffects: normalizeGlobalEffects(store.globalEffects),
  };
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(safeStore, null, 2), 'utf8');
  return safeStore;
}

function getAllThemes(store) {
  return [...BUILTIN_THEMES, ...(store.customThemes || [])];
}

function getActiveTheme(store) {
  const all = getAllThemes(store);
  return all.find((t) => t.id === store.activeThemeId) || BUILTIN_THEMES[0];
}

module.exports = {
  BUILTIN_THEMES,
  DEFAULT_GLOBAL_EFFECTS,
  isLightHex,
  normalizeTheme,
  normalizeGlobalEffects,
  generateThemeCSS,
  loadThemeStore,
  saveThemeStore,
  getAllThemes,
  getActiveTheme,
};
