function getBrandingAndStudioCSS() {
  return `
    /* === Wired Music Branding (Replaces YouTube Music Logo Everywhere) === */
    ytmusic-logo a.yt-simple-endpoint > :not(.wm-brand-logo),
    ytmusic-nav-bar .left-content a.yt-simple-endpoint > :not(.wm-brand-logo),
    ytmusic-logo picture,
    ytmusic-logo img.logo,
    ytmusic-nav-bar .left-content picture,
    ytmusic-nav-bar .left-content img.logo {
      display: none !important;
    }

    ytmusic-logo a.yt-simple-endpoint,
    ytmusic-nav-bar .left-content a.yt-simple-endpoint {
      display: inline-flex !important;
      align-items: center !important;
      text-decoration: none !important;
      gap: 0 !important;
    }

    .wm-brand-logo {
      display: inline-flex !important;
      align-items: center !important;
      gap: 9px !important;
      padding: 2px 4px !important;
      user-select: none !important;
      line-height: 1 !important;
    }

    .wm-brand-icon {
      width: 28px !important;
      height: 28px !important;
      object-fit: contain !important;
      display: block !important;
      filter: drop-shadow(0 0 8px var(--wm-accent-glow, rgba(255, 71, 126, 0.45))) !important;
      transition: transform 0.2s ease, filter 0.2s ease !important;
    }

    .wm-brand-logo:hover .wm-brand-icon {
      transform: scale(1.07) rotate(-4deg) !important;
      filter: drop-shadow(0 0 12px var(--wm-accent-glow-strong, rgba(255, 146, 72, 0.7))) !important;
    }

    .wm-brand-text {
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif !important;
      font-size: 17px !important;
      font-weight: 700 !important;
      letter-spacing: -0.02em !important;
      background: linear-gradient(135deg, var(--wm-accent, #ff477e) 0%, var(--wm-accent-2, #ff9248) 100%) !important;
      -webkit-background-clip: text !important;
      background-clip: text !important;
      color: transparent !important;
      white-space: nowrap !important;
    }

    /* === Custom Frameless Title Bar & Layout Offset === */
    :root {
      --wm-titlebar-h: 38px;
    }

    html.wm-fullscreen,
    html:has(:fullscreen),
    html:has(.ytp-fullscreen),
    html:has(ytmusic-app[is-fullscreen]),
    html:has(ytmusic-app-layout[player-fullscreened]),
    html:has(ytmusic-player[player-ui-state="FULLSCREEN"]) {
      --wm-titlebar-h: 0px;
    }

    html.wm-fullscreen #wm-titlebar,
    html:has(:fullscreen) #wm-titlebar,
    html:has(.ytp-fullscreen) #wm-titlebar,
    html:has(ytmusic-app[is-fullscreen]) #wm-titlebar,
    html:has(ytmusic-app-layout[player-fullscreened]) #wm-titlebar,
    html:has(ytmusic-player[player-ui-state="FULLSCREEN"]) #wm-titlebar {
      display: none !important;
    }

    #wm-titlebar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: var(--wm-titlebar-h, 38px);
      z-index: 2147483000;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 2px 6px 0 8px;
      box-sizing: border-box;
      user-select: none;
      -webkit-app-region: drag;
      background: linear-gradient(
        90deg,
        var(--wm-player-bar, #100d18) 0%,
        var(--wm-surface, #161322) 50%,
        var(--wm-player-bar, #100d18) 100%
      );
      border-bottom: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 11%, transparent);
      color: var(--wm-text, #ffffff);
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
    }

    #wm-titlebar::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
      background: linear-gradient(90deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      pointer-events: none;
    }

    html.wm-platform-darwin #wm-titlebar {
      padding-left: 78px;
      padding-right: 10px;
    }

    html.wm-platform-darwin #wm-tb-min,
    html.wm-platform-darwin #wm-tb-max,
    html.wm-platform-darwin #wm-tb-close,
    html.wm-platform-darwin .wm-tb-divider {
      display: none !important;
    }

    #wm-titlebar *,
    #wm-titlebar *::before,
    #wm-titlebar *::after {
      box-sizing: border-box;
    }

    .wm-tb-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      flex: 1 1 auto;
    }

    .wm-tb-right {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
      -webkit-app-region: no-drag;
    }

    .wm-tb-btn {
      appearance: none !important;
      -webkit-appearance: none !important;
      -webkit-app-region: no-drag;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      position: relative;
      width: 32px !important;
      height: 30px !important;
      padding: 0 !important;
      margin: 0 !important;
      border-radius: 7px !important;
      border: 1px solid transparent !important;
      background: transparent !important;
      color: var(--wm-text-muted, #b4adc8) !important;
      cursor: pointer !important;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease !important;
      flex-shrink: 0 !important;
      outline: none !important;
    }

    .wm-tb-btn svg {
      width: 18px !important;
      height: 18px !important;
      stroke: currentColor !important;
      fill: none !important;
      flex-shrink: 0 !important;
    }

    .wm-tb-btn:hover:not(:disabled) {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent) !important;
      color: var(--wm-text, #ffffff) !important;
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent) !important;
    }

    .wm-tb-btn:disabled {
      opacity: 0.32 !important;
      cursor: default !important;
    }

    #wm-titlebar .wm-theme-trigger-btn {
      width: 32px !important;
      height: 30px !important;
      margin: 0 !important;
      border-radius: 7px !important;
      border: 1px solid transparent !important;
      background: transparent !important;
      background-color: transparent !important;
      transform: none !important;
      box-shadow: none !important;
    }

    #wm-titlebar .wm-theme-trigger-btn:hover {
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 18%, transparent) !important;
      border-color: color-mix(in srgb, var(--wm-accent, #ff477e) 42%, transparent) !important;
      color: var(--wm-text, #ffffff) !important;
      transform: none !important;
      box-shadow: none !important;
    }

    #wm-titlebar .wm-theme-trigger-btn svg {
      stroke: var(--wm-accent, #ff477e) !important;
      transition: transform 0.22s ease !important;
    }

    #wm-titlebar .wm-theme-trigger-btn:hover svg {
      transform: rotate(30deg) !important;
    }

    .wm-tb-brand {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 0 4px 0 2px;
      min-width: 0;
      flex-shrink: 0;
    }

    .wm-tb-logo {
      width: 19px;
      height: 19px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .wm-tb-title {
      font-size: 12.5px;
      font-weight: 700;
      letter-spacing: 0.01em;
      color: var(--wm-text, #ffffff);
      white-space: nowrap;
    }

    .wm-tb-version {
      font-size: 11px;
      font-weight: 600;
      color: var(--wm-text-muted, #9e96b8);
      opacity: 0.72;
      white-space: nowrap;
    }

    .wm-tb-now-playing {
      -webkit-app-region: no-drag;
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      max-width: 340px;
      height: 24px;
      padding: 0 10px;
      margin-left: 4px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--wm-accent, #ff477e) 30%, transparent);
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 13%, transparent);
      color: var(--wm-text, #ffffff);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.14s ease, border-color 0.14s ease;
    }

    .wm-tb-now-playing:hover {
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 22%, transparent);
      border-color: var(--wm-accent, #ff477e);
    }

    .wm-tb-now-playing[hidden] {
      display: none !important;
    }

    .wm-tb-np-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
      background: var(--wm-text-muted, #9e96b8);
    }

    .wm-tb-now-playing.wm-playing .wm-tb-np-dot {
      background: var(--wm-accent, #ff477e);
      box-shadow: 0 0 8px var(--wm-accent-glow, rgba(255, 71, 126, 0.65));
      animation: wm-tb-pulse 1.5s ease-in-out infinite;
    }

    @keyframes wm-tb-pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.32); opacity: 0.68; }
    }

    .wm-tb-np-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .wm-tb-rpc-dot {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #6f6787;
      border: 1px solid var(--wm-player-bar, #100d18);
      pointer-events: none;
    }

    .wm-tb-rpc-dot.wm-connected {
      background: #34d399;
      box-shadow: 0 0 6px rgba(52, 211, 153, 0.7);
    }

    .wm-tb-rpc-dot.wm-error {
      background: #ff477e;
    }

    .wm-tb-divider {
      width: 1px;
      height: 16px;
      margin: 0 4px;
      background: color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      flex-shrink: 0;
    }

    .wm-tb-win-btn {
      width: 34px !important;
      height: 30px !important;
      color: var(--wm-text, #ffffff) !important;
    }

    .wm-tb-close:hover {
      background: #e5484d !important;
      border-color: #e5484d !important;
      color: #ffffff !important;
    }

    @media (max-width: 820px) {
      .wm-tb-now-playing {
        display: none !important;
      }
    }

    @media (max-width: 620px) {
      .wm-tb-version {
        display: none !important;
      }
    }

    /* Push YouTube Music shell cleanly below Custom Title Bar (collapses to 0 in fullscreen) */
    html:has(ytmusic-app) ytmusic-app-layout {
      padding-top: var(--wm-titlebar-h, 38px) !important;
    }

    html:has(ytmusic-app) ytmusic-nav-bar,
    html:has(ytmusic-app) #nav-bar-background.ytmusic-app-layout {
      top: var(--wm-titlebar-h, 38px) !important;
    }

    html:has(ytmusic-app) #nav-bar-divider.ytmusic-app-layout {
      top: calc(var(--ytmusic-nav-bar-height, 64px) + var(--wm-titlebar-h, 38px)) !important;
    }

    html:has(ytmusic-app) tp-yt-app-drawer#guide,
    html:has(ytmusic-app) #mini-guide.ytmusic-app,
    html:has(ytmusic-app) #mini-guide-background.ytmusic-app-layout,
    html:has(ytmusic-app) ytmusic-app-layout > #mini-guide-background {
      top: var(--wm-titlebar-h, 38px) !important;
      height: calc(100vh - var(--wm-titlebar-h, 38px)) !important;
    }

    html:has(ytmusic-app) ytmusic-player-page:not([player-fullscreened]) {
      top: calc(var(--ytmusic-nav-bar-height, 64px) + var(--wm-titlebar-h, 38px)) !important;
      height: calc(100vh - var(--ytmusic-nav-bar-height, 64px) - var(--ytmusic-player-bar-height, 72px) - var(--wm-titlebar-h, 38px)) !important;
    }

    html:not(:has(ytmusic-app)) body {
      padding-top: var(--wm-titlebar-h, 38px) !important;
    }

    /* === Keep Fullscreen Video Captions Above Bottom Player Bar === */
    :fullscreen .ytp-caption-window-container,
    .ytp-fullscreen .ytp-caption-window-container,
    ytmusic-app[is-fullscreen] .ytp-caption-window-container,
    ytmusic-app-layout[player-fullscreened] .ytp-caption-window-container,
    ytmusic-player-page[player-fullscreened] .ytp-caption-window-container,
    ytmusic-player[player-ui-state="FULLSCREEN"] .ytp-caption-window-container {
      top: 0 !important;
      bottom: 96px !important;
      height: calc(100% - 96px) !important;
      max-height: calc(100% - 96px) !important;
      box-sizing: border-box !important;
      transition: height 0.2s ease, bottom 0.2s ease !important;
    }

    :fullscreen .caption-window.ytp-caption-window-bottom,
    .ytp-fullscreen .caption-window.ytp-caption-window-bottom,
    ytmusic-app[is-fullscreen] .caption-window.ytp-caption-window-bottom,
    ytmusic-player-page[player-fullscreened] .caption-window.ytp-caption-window-bottom {
      margin-bottom: 12px !important;
    }

    /* === Navbar Layout Guard (Prevents Wired Music Logo Overlapping Search Bar) === */
    ytmusic-nav-bar .left-content {
      width: auto !important;
      min-width: max-content !important;
      flex: 0 0 auto !important;
      padding-right: 16px !important;
    }

    ytmusic-nav-bar:not([guide-collapsed]) .left-content {
      min-width: 240px !important;
    }

    ytmusic-nav-bar .center-content {
      flex: 1 1 auto !important;
      min-width: 0 !important;
    }

    @media (max-width: 640px) {
      .wm-brand-text {
        display: none !important;
      }
    }

    /* === Theme Studio / Settings Window (YTMDesktop2-Inspired Sidebar + Wired Look) === */
    #wm-theme-root {
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      pointer-events: none;
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      color: var(--wm-text, #f3f1fa);
      box-sizing: border-box;
    }

    #wm-theme-root button {
      appearance: none;
      -webkit-appearance: none;
    }

    #wm-theme-root *,
    #wm-theme-root *::before,
    #wm-theme-root *::after {
      box-sizing: border-box;
    }

    .wm-studio-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(6, 5, 12, 0.74);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      pointer-events: auto;
      opacity: 0;
      transition: opacity 0.16s ease;
    }

    .wm-studio-backdrop.wm-open {
      opacity: 1;
    }

    .wm-studio-modal {
      position: relative;
      width: min(920px, 94vw);
      height: min(650px, 86vh);
      max-height: 88vh;
      background: var(--wm-bg, #12101a);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      border-radius: 18px;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65), 0 0 0 1px color-mix(in srgb, var(--wm-accent, #ff477e) 22%, transparent);
      display: flex;
      flex-direction: row;
      overflow: hidden;
      transform: translateY(10px) scale(0.985);
      transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .wm-studio-modal::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
      background: linear-gradient(90deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      z-index: 3;
      pointer-events: none;
    }

    .wm-studio-backdrop.wm-open .wm-studio-modal {
      transform: translateY(0) scale(1);
    }

    .wm-settings-sidebar {
      width: 224px;
      flex: 0 0 224px;
      display: flex;
      flex-direction: column;
      background: color-mix(in srgb, var(--wm-surface, #171422) 92%, var(--wm-bg, #0e0b16));
      border-right: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      overflow: hidden;
      padding-top: 2px;
    }

    .wm-sidebar-header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 15px 14px 13px;
      border-bottom: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      flex-shrink: 0;
    }

    .wm-sidebar-header img {
      width: 24px;
      height: 24px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .wm-sidebar-brand-copy {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .wm-sidebar-brand-name {
      font-size: 13px;
      font-weight: 700;
      color: var(--wm-text, #ffffff);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wm-sidebar-brand-sub {
      font-size: 10.5px;
      color: var(--wm-text-muted, #9e96b8);
      line-height: 1.25;
    }

    .wm-sidebar-nav {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 10px 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--wm-accent, #ff477e) 40%, transparent) transparent;
    }

    .wm-sidebar-group {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .wm-sidebar-group-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--wm-text-muted, #8f87a8);
      padding: 2px 9px 4px;
    }

    .wm-sidebar-item {
      position: relative;
      display: flex;
      align-items: center;
      gap: 9px;
      width: 100%;
      padding: 8px 10px;
      border: 1px solid transparent;
      border-radius: 9px;
      background: transparent;
      color: var(--wm-text-muted, #a9a1c2);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }

    .wm-sidebar-item svg {
      width: 16px;
      height: 16px;
      stroke: currentColor;
      fill: none;
      flex-shrink: 0;
    }

    .wm-sidebar-item:hover {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 7%, transparent);
      color: var(--wm-text, #ffffff);
    }

    .wm-sidebar-item.wm-active {
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 16%, transparent);
      border-color: color-mix(in srgb, var(--wm-accent, #ff477e) 32%, transparent);
      color: var(--wm-text, #ffffff);
      font-weight: 700;
    }

    .wm-sidebar-item.wm-active::before {
      content: "";
      position: absolute;
      left: 0;
      top: 6px;
      bottom: 6px;
      width: 3px;
      border-radius: 0 3px 3px 0;
      background: linear-gradient(180deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
    }

    .wm-sidebar-item.wm-active svg {
      stroke: var(--wm-accent, #ff477e);
    }

    .wm-sidebar-dot {
      margin-left: auto;
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: var(--wm-text-muted, #8f87a8);
      flex-shrink: 0;
    }

    .wm-sidebar-dot.wm-connected {
      background: #34d399;
      box-shadow: 0 0 6px rgba(52, 211, 153, 0.7);
    }

    .wm-sidebar-dot.wm-error {
      background: #ff477e;
    }

    .wm-sidebar-dot.wm-update {
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      box-shadow: 0 0 6px var(--wm-accent-glow, rgba(255, 71, 126, 0.65));
    }

    .wm-sidebar-footer {
      flex-shrink: 0;
      border-top: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      background: color-mix(in srgb, var(--wm-player-bar, #100d18) 72%, var(--wm-surface, #171422));
    }

    .wm-sidebar-meta {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
      font-size: 10.5px;
      color: var(--wm-text-muted, #9e96b8);
      line-height: 1.3;
    }

    .wm-sidebar-meta strong {
      color: var(--wm-text, #f3f1fa);
      font-weight: 700;
    }

    .wm-sidebar-footer-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .wm-sidebar-footer-btn {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--wm-text-muted, #9e96b8);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }

    .wm-sidebar-footer-btn:hover {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      color: var(--wm-text, #ffffff);
    }

    .wm-sidebar-footer-btn svg {
      width: 15px;
      height: 15px;
      stroke: currentColor;
      fill: none;
    }

    .wm-settings-main {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: var(--wm-bg, #12101a);
      padding-top: 2px;
    }

    .wm-settings-page-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 22px 14px;
      border-bottom: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      background: linear-gradient(180deg, color-mix(in srgb, var(--wm-accent, #ff477e) 8%, transparent) 0%, transparent 100%);
      gap: 12px;
      flex-shrink: 0;
    }

    .wm-studio-title-wrap {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .wm-studio-title {
      font-size: 16.5px;
      font-weight: 700;
      color: var(--wm-text, #ffffff) !important;
      margin: 0;
    }

    .wm-studio-subtitle {
      font-size: 12px;
      color: var(--wm-text-muted, #9e96b8);
      margin: 2px 0 0;
    }

    .wm-studio-header-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .wm-studio-close {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      background: color-mix(in srgb, var(--wm-text, #ffffff) 5%, transparent);
      color: var(--wm-text-muted, #d6d0e8);
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    .wm-studio-close:hover {
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 22%, transparent);
      border-color: color-mix(in srgb, var(--wm-accent, #ff477e) 45%, transparent);
      color: var(--wm-text, #ffffff);
    }

    .wm-header-actions {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    @media (max-width: 720px) {
      .wm-settings-sidebar {
        width: 176px;
        flex: 0 0 176px;
      }
      .wm-header-actions {
        display: none;
      }
    }

    .wm-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 12px;
      border-radius: 9px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      background: color-mix(in srgb, var(--wm-text, #ffffff) 6%, transparent);
      color: var(--wm-text, #f3f1fa);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .wm-btn:hover {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 24%, transparent);
    }

    .wm-btn-primary {
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      border-color: transparent;
      color: #ffffff;
    }

    .wm-btn-primary:hover {
      filter: brightness(1.08);
      border-color: transparent;
    }

    .wm-btn-danger {
      color: #ff7b93;
      border-color: rgba(255, 71, 126, 0.28);
      background: rgba(255, 71, 126, 0.08);
    }

    .wm-btn-danger:hover {
      background: rgba(255, 71, 126, 0.22);
      color: #ffffff;
    }

    .wm-btn-sm {
      padding: 4px 8px;
      font-size: 11.5px;
      border-radius: 7px;
    }

    .wm-studio-body {
      padding: 18px 22px 24px;
      overflow-y: auto;
      flex: 1;
      scrollbar-width: thin;
      scrollbar-color: var(--wm-accent-glow, rgba(255, 71, 126, 0.45)) transparent;
    }

    /* Themes Grid & Compact Cards */
    .wm-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin: 0 0 8px;
      flex-wrap: wrap;
    }

    .wm-section-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--wm-text-muted, #8f87a8);
      margin: 0 0 8px;
    }

    .wm-section-head .wm-section-label {
      margin: 0;
    }

    .wm-theme-filter-pills {
      display: inline-flex;
      padding: 2px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--wm-surface, #1a1726) 80%, transparent);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 11%, transparent);
      gap: 2px;
    }

    .wm-theme-filter-btn {
      appearance: none;
      -webkit-appearance: none;
      border: none;
      border-radius: 6px;
      padding: 3px 9px;
      font-size: 11px;
      font-weight: 600;
      background: transparent;
      color: var(--wm-text-muted, #a9a1c2);
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }

    .wm-theme-filter-btn:hover {
      color: var(--wm-text, #ffffff);
    }

    .wm-theme-filter-btn.wm-active {
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      color: #ffffff;
    }

    .wm-section-label + .wm-theme-grid,
    .wm-section-head + .wm-theme-grid {
      margin-bottom: 16px;
    }

    .wm-theme-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(154px, 1fr));
      gap: 8px;
    }

    .wm-theme-card {
      position: relative;
      background: var(--wm-surface, #1a1726);
      border: 1.5px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      border-radius: 10px;
      padding: 8px;
      cursor: pointer;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .wm-theme-card:hover {
      transform: translateY(-1px);
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 26%, transparent);
    }

    .wm-theme-card.wm-selected {
      border-color: var(--wm-accent, #ff477e);
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--wm-accent, #ff477e) 42%, transparent), 0 6px 16px rgba(0, 0, 0, 0.24);
    }

    .wm-card-preview {
      height: 32px;
      border-radius: 7px;
      padding: 5px 6px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid rgba(255, 255, 255, 0.08);
      overflow: hidden;
      position: relative;
    }

    .wm-card-preview-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }

    .wm-swatch-row {
      display: flex;
      gap: 4px;
    }

    .wm-swatch-dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.24);
    }

    .wm-active-pill {
      font-size: 9px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      background: linear-gradient(135deg, #ff477e, #ff9248);
      color: #ffffff;
      line-height: 1.35;
    }

    .wm-mode-pill {
      font-size: 9px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.88);
      color: #181326;
      border: 1px solid rgba(0, 0, 0, 0.14);
      line-height: 1.35;
    }

    .wm-card-preview-bar {
      height: 3px;
      border-radius: 999px;
      width: 68%;
    }

    .wm-card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-height: 22px;
    }

    .wm-card-name {
      font-size: 12px;
      font-weight: 700;
      color: var(--wm-text, #ffffff);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
      min-width: 0;
    }

    .wm-card-icon-actions {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }

    .wm-card-icon-btn {
      width: 22px;
      height: 22px;
      border-radius: 6px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      background: color-mix(in srgb, var(--wm-text, #ffffff) 6%, transparent);
      color: var(--wm-text-muted, #b4accb);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }

    .wm-card-icon-btn:hover {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 26%, transparent);
      color: var(--wm-text, #ffffff);
    }

    .wm-card-icon-btn.wm-danger:hover {
      background: rgba(255, 71, 126, 0.22);
      border-color: rgba(255, 71, 126, 0.45);
      color: #ff7b93;
    }

    .wm-card-icon-btn svg {
      width: 12px;
      height: 12px;
      stroke: currentColor;
      fill: none;
    }

    /* === YTMDesktop2-style SettingsGroups & Collapsible Advanced === */
    .wm-settings-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 18px;
    }

    .wm-group-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      padding: 0 2px;
      flex-wrap: wrap;
    }

    .wm-group-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--wm-text, #ffffff);
      margin: 0;
      letter-spacing: 0.01em;
    }

    .wm-group-desc {
      font-size: 11.5px;
      color: var(--wm-text-muted, #9e96b8);
      margin: 2px 0 0;
      line-height: 1.4;
    }

    .wm-settings-card {
      background: var(--wm-surface, #1a1726);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      border-radius: 12px;
      overflow: visible;
      display: flex;
      flex-direction: column;
    }

    .wm-settings-card > .wm-setting-row {
      padding: 11px 14px;
    }

    .wm-settings-card > .wm-setting-row + .wm-setting-row,
    .wm-settings-card > .wm-card-pad + .wm-card-pad,
    .wm-settings-card > .wm-setting-row + .wm-card-pad,
    .wm-settings-card > .wm-card-pad + .wm-setting-row {
      border-top: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 8%, transparent);
    }

    .wm-card-pad {
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .wm-advanced-details {
      background: var(--wm-surface, #1a1726);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      border-radius: 12px;
      overflow: hidden;
      margin-bottom: 16px;
    }

    .wm-advanced-summary {
      list-style: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 11px 14px;
      font-size: 12.5px;
      font-weight: 700;
      color: var(--wm-text, #ffffff);
      cursor: pointer;
      user-select: none;
      transition: background 0.14s ease;
    }

    .wm-advanced-summary::-webkit-details-marker {
      display: none;
    }

    .wm-advanced-summary:hover {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 5%, transparent);
    }

    .wm-advanced-caret {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--wm-text-muted, #9e96b8);
      transition: transform 0.18s ease;
    }

    .wm-advanced-details[open] > .wm-advanced-summary .wm-advanced-caret {
      transform: rotate(90deg);
      color: var(--wm-accent, #ff477e);
    }

    .wm-advanced-body {
      border-top: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 8%, transparent);
      display: flex;
      flex-direction: column;
    }

    .wm-advanced-body > .wm-setting-row {
      padding: 11px 14px;
    }

    .wm-advanced-body > .wm-setting-row + .wm-setting-row,
    .wm-advanced-body > .wm-setting-row + .wm-card-pad,
    .wm-advanced-body > .wm-card-pad + .wm-setting-row {
      border-top: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 8%, transparent);
    }

    /* === Theme Builder Mini Preview & Compact Palette === */
    .wm-builder-preview {
      position: relative;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      margin-bottom: 16px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.34);
    }

    .wm-bp-wallpaper {
      position: absolute;
      inset: 0;
      z-index: 0;
      background-size: cover;
      background-position: center;
      pointer-events: none;
    }

    .wm-bp-titlebar {
      position: relative;
      z-index: 1;
      height: 24px;
      padding: 0 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .wm-bp-hairline {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
    }

    .wm-bp-brand {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.01em;
    }

    .wm-bp-dots {
      display: flex;
      gap: 5px;
      align-items: center;
    }

    .wm-bp-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      opacity: 0.55;
    }

    .wm-bp-body {
      position: relative;
      z-index: 1;
      display: flex;
      height: 90px;
    }

    .wm-bp-sidebar {
      width: 48px;
      flex-shrink: 0;
      padding: 8px 7px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      border-right: 1px solid rgba(255, 255, 255, 0.07);
    }

    .wm-bp-nav-pill {
      height: 7px;
      border-radius: 4px;
      width: 100%;
    }

    .wm-bp-main {
      flex: 1;
      padding: 8px 12px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-width: 0;
    }

    .wm-bp-search {
      height: 16px;
      width: 58%;
      border-radius: 6px;
      padding: 0 8px;
      display: flex;
      align-items: center;
      font-size: 9px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .wm-bp-cards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .wm-bp-mini-card {
      height: 44px;
      border-radius: 7px;
      padding: 6px 8px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      gap: 3px;
      border: 1px solid rgba(255, 255, 255, 0.07);
    }

    .wm-bp-line-primary {
      height: 5px;
      border-radius: 3px;
      width: 78%;
    }

    .wm-bp-line-muted {
      height: 4px;
      border-radius: 3px;
      width: 54%;
      opacity: 0.72;
    }

    .wm-bp-player {
      position: relative;
      z-index: 1;
      height: 24px;
      padding: 0 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .wm-bp-play {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .wm-bp-progress-track {
      flex: 1;
      height: 4px;
      border-radius: 999px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.14);
    }

    .wm-bp-progress-fill {
      width: 62%;
      height: 100%;
      border-radius: 999px;
    }

    .wm-builder-fx-note {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 12px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 8%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-accent, #ff477e) 22%, transparent);
      font-size: 11.5px;
      color: var(--wm-text-muted, #b4accb);
      margin-bottom: 16px;
    }

    /* Editor Form */
    .wm-editor-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    @media (max-width: 640px) {
      .wm-editor-grid {
        grid-template-columns: 1fr;
      }
    }

    .wm-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-bottom: 0;
    }

    .wm-field-label {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--wm-text-muted, #d6d0e8);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .wm-input,
    .wm-textarea {
      width: 100%;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      background: color-mix(in srgb, var(--wm-bg, #12101a) 72%, var(--wm-surface, #1a1726));
      color: var(--wm-text, #ffffff);
      font-family: inherit;
      font-size: 12.5px;
      outline: none;
      transition: border-color 0.15s ease;
    }

    .wm-input:focus,
    .wm-textarea:focus {
      border-color: var(--wm-accent, #ff477e);
    }

    .wm-textarea {
      min-height: 110px;
      resize: vertical;
      font-family: Consolas, "Cascadia Code", monospace;
      font-size: 12px;
      line-height: 1.45;
    }

    .wm-color-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }

    @media (max-width: 700px) {
      .wm-color-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    .wm-color-item {
      background: color-mix(in srgb, var(--wm-bg, #12101a) 55%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      border-radius: 9px;
      padding: 7px 8px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .wm-color-item label {
      font-size: 11px;
      color: var(--wm-text-muted, #b4accb);
      font-weight: 600;
    }

    .wm-color-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .wm-color-picker {
      width: 24px;
      height: 24px;
      padding: 0;
      flex-shrink: 0;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 20%, transparent);
      border-radius: 6px;
      background: transparent;
      cursor: pointer;
    }

    .wm-color-hex {
      flex: 1;
      min-width: 0;
      padding: 3px 6px;
      border-radius: 6px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      background: var(--wm-bg, #12101a);
      color: var(--wm-text, #f3f1fa);
      font-family: Consolas, monospace;
      font-size: 11px;
    }

    .wm-toggle-row {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      margin-bottom: 16px;
    }

    .wm-toggle-label {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: var(--wm-surface, #1a1726);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      border-radius: 10px;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--wm-text, #e6e1f5);
      cursor: pointer;
    }

    .wm-toggle-label input[type="checkbox"] {
      accent-color: var(--wm-accent, #ff477e);
      width: 15px;
      height: 15px;
      cursor: pointer;
    }

    .wm-wallpaper-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .wm-range {
      width: 100%;
      accent-color: var(--wm-accent, #ff477e);
      cursor: pointer;
    }

    .wm-studio-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 22px;
      border-top: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      background: color-mix(in srgb, var(--wm-player-bar, #0f0d16) 76%, var(--wm-bg, #12101a));
      gap: 10px;
      flex-shrink: 0;
    }

    .wm-footer-hint {
      font-size: 11.5px;
      color: var(--wm-text-muted, #8f87a8);
    }

    .wm-footer-actions {
      display: flex;
      gap: 8px;
    }

    .wm-setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 4px 0;
    }

    .wm-toggle-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .wm-toggle-text strong {
      font-size: 13px;
      font-weight: 600;
      color: var(--wm-text, #ffffff);
    }

    .wm-toggle-text > span:not(.wm-rpc-status-badge) {
      font-size: 11.5px;
      color: var(--wm-text-muted, #9e96b8);
      line-height: 1.4;
    }

    .wm-switch {
      position: relative;
      display: inline-block;
      width: 38px;
      height: 21px;
      flex-shrink: 0;
      cursor: pointer;
    }

    .wm-switch input {
      opacity: 0;
      width: 0;
      height: 0;
      position: absolute;
    }

    .wm-switch-slider {
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: color-mix(in srgb, var(--wm-text, #ffffff) 18%, transparent);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }

    .wm-switch-slider::before {
      content: "";
      position: absolute;
      width: 15px;
      height: 15px;
      left: 2px;
      top: 2px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
      transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .wm-switch input:checked + .wm-switch-slider {
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      border-color: transparent;
      box-shadow: 0 0 10px var(--wm-accent-glow, rgba(255, 71, 126, 0.28));
    }

    .wm-switch input:checked + .wm-switch-slider::before {
      transform: translateX(17px);
    }

    .wm-switch input:focus-visible + .wm-switch-slider {
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--wm-accent, #ff477e) 35%, transparent);
    }

    .wm-switch.wm-switch-sm {
      width: 32px;
      height: 18px;
    }

    .wm-switch.wm-switch-sm .wm-switch-slider::before {
      width: 12px;
      height: 12px;
    }

    .wm-switch.wm-switch-sm input:checked + .wm-switch-slider::before {
      transform: translateX(14px);
    }

    /* === Global Shortcuts Settings === */
    .wm-shortcuts-card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .wm-shortcuts-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .wm-shortcut-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 10px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--wm-bg, #12101a) 55%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 8%, transparent);
    }

    .wm-shortcut-row.wm-has-error {
      border-color: color-mix(in srgb, #ff477e 48%, transparent);
    }

    .wm-shortcut-label-wrap {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1 1 auto;
    }

    .wm-shortcut-label {
      font-size: 13px;
      font-weight: 600;
      color: var(--wm-text, #f3f1fa);
    }

    .wm-shortcut-error {
      font-size: 11.5px;
      color: #ff7b93;
      line-height: 1.35;
    }

    .wm-shortcut-controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .wm-shortcut-capture-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 152px;
      height: 30px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      background: color-mix(in srgb, var(--wm-surface, #1a1726) 80%, transparent);
      color: var(--wm-text, #ffffff);
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
    }

    .wm-shortcut-capture-btn:hover:not(:disabled) {
      background: color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 26%, transparent);
    }

    .wm-shortcut-capture-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .wm-shortcut-capture-btn.wm-capturing {
      border-color: var(--wm-accent, #ff477e);
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 15%, transparent);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--wm-accent, #ff477e) 24%, transparent);
    }

    .wm-kbd-group {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .wm-kbd {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 5px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 16%, transparent);
      background: color-mix(in srgb, var(--wm-bg, #100d18) 84%, transparent);
      color: var(--wm-text, #ffffff);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
    }

    .wm-kbd-plus {
      font-size: 10.5px;
      color: var(--wm-text-muted, #9e96b8);
    }

    .wm-shortcut-unbound {
      font-size: 12px;
      font-weight: 500;
      color: var(--wm-text-muted, #9e96b8);
    }

    .wm-shortcut-confirm-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 10px 12px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 10%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-accent, #ff477e) 38%, transparent);
    }

    .wm-shortcut-confirm-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 12px;
      color: var(--wm-text-muted, #b4adc8);
    }

    .wm-shortcut-confirm-copy strong {
      font-size: 12.5px;
      color: var(--wm-text, #ffffff);
    }

    .wm-toast {
      position: fixed;
      bottom: 84px;
      right: 22px;
      background: var(--wm-surface, #1c1829);
      border: 1px solid color-mix(in srgb, var(--wm-accent, #ff477e) 55%, transparent);
      color: var(--wm-text, #ffffff);
      padding: 9px 14px;
      border-radius: 10px;
      font-size: 12.5px;
      font-weight: 600;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.42), 0 0 14px var(--wm-accent-glow, transparent);
      pointer-events: none;
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 0.18s ease, transform 0.18s ease;
      z-index: 2147483647;
    }

    /* === Custom Themed Select Dropdown === */
    .wm-select-wrap {
      position: relative;
      width: 100%;
      max-width: 230px;
      flex-shrink: 0;
    }

    .wm-select-trigger {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      background: color-mix(in srgb, var(--wm-bg, #14111d) 72%, var(--wm-surface, #1a1726));
      color: var(--wm-text, #f3f1fa);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      outline: none;
      transition: border-color 0.15s ease, background 0.15s ease;
    }

    .wm-select-trigger:hover {
      background: var(--wm-surface-hover, color-mix(in srgb, var(--wm-text, #ffffff) 8%, transparent));
      border-color: color-mix(in srgb, var(--wm-text, #ffffff) 26%, transparent);
    }

    .wm-select-wrap.wm-open .wm-select-trigger,
    .wm-select-trigger:focus-visible {
      border-color: var(--wm-accent, #ff477e);
    }

    .wm-select-label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .wm-select-chevron {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: var(--wm-text-muted, #9e96b8);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.15s ease, color 0.15s ease;
    }

    .wm-select-chevron svg {
      width: 14px;
      height: 14px;
      stroke: currentColor;
      fill: none;
    }

    .wm-select-wrap.wm-open .wm-select-chevron {
      transform: rotate(180deg);
      color: var(--wm-accent, #ff477e);
    }

    .wm-select-menu {
      position: absolute;
      top: calc(100% + 5px);
      right: 0;
      min-width: 100%;
      max-height: 240px;
      overflow-y: auto;
      z-index: 40;
      border-radius: 10px;
      padding: 4px;
      background: var(--wm-surface, #1a1726);
      border: 1px solid color-mix(in srgb, var(--wm-accent, #ff477e) 34%, transparent);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45), 0 0 16px var(--wm-accent-glow, transparent);
      display: none;
      flex-direction: column;
      gap: 2px;
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--wm-accent, #ff477e) 45%, transparent) transparent;
    }

    .wm-select-wrap.wm-open .wm-select-menu {
      display: flex;
    }

    .wm-select-option {
      width: 100%;
      text-align: left;
      padding: 7px 10px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--wm-text, #f3f1fa);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      transition: background 0.12s ease, color 0.12s ease;
    }

    .wm-select-option:hover,
    .wm-select-option:focus-visible {
      background: var(--wm-surface-hover, color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent));
      outline: none;
    }

    .wm-select-option.wm-selected {
      background: color-mix(in srgb, var(--wm-accent, #ff477e) 18%, transparent);
      color: var(--wm-accent, #ff477e);
      font-weight: 700;
    }

    .wm-select-option-check {
      font-size: 11px;
      font-weight: 700;
      opacity: 0;
    }

    .wm-select-option.wm-selected .wm-select-option-check {
      opacity: 1;
    }

    .wm-toast.wm-show {
      opacity: 1;
      transform: translateY(0);
    }

    /* === Discord RPC Settings & Status Tab === */
    .wm-rpc-card {
      background: var(--wm-surface, #1a1726);
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
      border-radius: 13px;
      padding: 16px;
      margin-bottom: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .wm-rpc-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .wm-rpc-status-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid transparent;
    }

    .wm-rpc-status-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: currentColor;
    }

    .wm-status-connected {
      color: #34d399;
      background: rgba(52, 211, 153, 0.12);
      border-color: rgba(52, 211, 153, 0.35);
    }

    .wm-status-error {
      color: #ff7b93;
      background: rgba(255, 71, 126, 0.14);
      border-color: rgba(255, 71, 126, 0.35);
    }

    .wm-status-idle {
      color: #fbbf24;
      background: rgba(251, 191, 36, 0.12);
      border-color: rgba(251, 191, 36, 0.3);
    }

    .wm-status-disabled {
      color: #9e96b8;
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.12);
    }

    .wm-rpc-error-text {
      font-size: 12px;
      color: #ff99ab;
      background: rgba(255, 71, 126, 0.09);
      border: 1px solid rgba(255, 71, 126, 0.24);
      border-radius: 9px;
      padding: 8px 11px;
    }

    .wm-rpc-track-box {
      background: color-mix(in srgb, var(--wm-bg, #14111d) 70%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      border-radius: 10px;
      padding: 11px 13px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .wm-rpc-track-title {
      font-size: 13.5px;
      font-weight: 700;
      color: var(--wm-text, #ffffff);
    }

    .wm-rpc-track-meta {
      font-size: 12px;
      color: var(--wm-text-muted, #9e96b8);
    }

    .wm-update-progress-track {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    }

    .wm-update-progress-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #ff477e, #ff9248);
      transition: width 0.15s ease;
    }

    .wm-update-notes {
      background: color-mix(in srgb, var(--wm-bg, #14111d) 70%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      border-radius: 10px;
      padding: 11px 13px;
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--wm-text, #d6d0e8);
      max-height: 160px;
      overflow-y: auto;
      white-space: pre-wrap;
    }

    /* === Top-Right Corner Update Popup === */
    #wm-update-popup-root {
      color-scheme: dark;
      position: fixed;
      top: calc(var(--wm-titlebar-h, 38px) + 72px);
      right: 18px;
      width: 336px;
      max-width: calc(100vw - 32px);
      z-index: 2147483644;
      pointer-events: none;
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      color: #f3f1fa;
      box-sizing: border-box;
    }

    #wm-update-popup-root *,
    #wm-update-popup-root *::before,
    #wm-update-popup-root *::after {
      box-sizing: border-box;
    }

    .wm-update-popup {
      width: 100%;
      background: #171422;
      border: 1px solid var(--wm-accent-glow, rgba(255, 71, 126, 0.45));
      border-radius: 16px;
      padding: 14px 16px;
      box-shadow: 0 20px 52px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.06);
      pointer-events: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .wm-update-popup-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .wm-update-popup-title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .wm-update-popup-logo {
      width: 22px;
      height: 22px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .wm-update-popup-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #ffffff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wm-update-popup-version {
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      color: #ffffff;
      flex-shrink: 0;
    }

    .wm-update-popup-close {
      appearance: none;
      -webkit-appearance: none;
      width: 24px;
      height: 24px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(255, 255, 255, 0.04);
      color: #b7afc9;
      font-size: 15px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background 0.14s ease, color 0.14s ease;
    }

    .wm-update-popup-close:hover {
      background: rgba(255, 71, 126, 0.22);
      color: #ffffff;
    }

    .wm-update-popup-msg {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.45;
      color: #d6d0e8;
    }

    .wm-update-popup-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    #wm-update-popup-root .wm-update-popup-btn {
      appearance: none;
      -webkit-appearance: none;
      flex: 1;
      height: 32px;
      padding: 0 12px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      color: #f3f1fa;
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s ease, filter 0.15s ease, transform 0.12s ease;
    }

    #wm-update-popup-root .wm-update-popup-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.12);
      transform: translateY(-1px);
    }

    #wm-update-popup-root .wm-update-popup-btn:disabled {
      opacity: 0.6;
      cursor: default;
    }

    #wm-update-popup-root .wm-update-popup-btn-primary {
      border-color: transparent;
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(255, 71, 126, 0.3);
    }

    #wm-update-popup-root .wm-update-popup-btn-primary:hover:not(:disabled) {
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      filter: brightness(1.08);
    }

    /* === Cast Button & Modal === */
    ytmusic-nav-bar ytmusic-cast-button,
    ytmusic-cast-button {
      display: inline-flex !important;
      visibility: visible !important;
      opacity: 1 !important;
      cursor: pointer !important;
      color: var(--wm-accent, #ff477e) !important;
      --iron-icon-fill-color: var(--wm-accent, #ff477e) !important;
      transition: color 0.18s ease, filter 0.18s ease, transform 0.14s ease !important;
    }

    ytmusic-nav-bar ytmusic-cast-button button,
    ytmusic-nav-bar ytmusic-cast-button tp-yt-paper-icon-button,
    ytmusic-nav-bar ytmusic-cast-button yt-icon,
    ytmusic-cast-button button,
    ytmusic-cast-button tp-yt-paper-icon-button,
    ytmusic-cast-button yt-icon {
      color: var(--wm-accent, #ff477e) !important;
      --iron-icon-fill-color: var(--wm-accent, #ff477e) !important;
    }

    ytmusic-cast-button yt-icon svg,
    ytmusic-cast-button yt-icon path {
      fill: currentColor !important;
    }

    ytmusic-nav-bar ytmusic-cast-button:hover,
    ytmusic-nav-bar ytmusic-cast-button:hover button,
    ytmusic-nav-bar ytmusic-cast-button:hover tp-yt-paper-icon-button,
    ytmusic-nav-bar ytmusic-cast-button:hover yt-icon,
    ytmusic-cast-button:hover,
    ytmusic-cast-button:hover button,
    ytmusic-cast-button:hover tp-yt-paper-icon-button,
    ytmusic-cast-button:hover yt-icon {
      color: var(--wm-accent-2, #ff9248) !important;
      --iron-icon-fill-color: var(--wm-accent-2, #ff9248) !important;
      filter: drop-shadow(0 0 6px var(--wm-accent-glow, rgba(255, 71, 126, 0.55))) !important;
    }

    ytmusic-nav-bar ytmusic-cast-button.wm-casting-active,
    ytmusic-nav-bar ytmusic-cast-button.wm-casting-active button,
    ytmusic-nav-bar ytmusic-cast-button.wm-casting-active tp-yt-paper-icon-button,
    ytmusic-nav-bar ytmusic-cast-button.wm-casting-active yt-icon,
    ytmusic-cast-button.wm-casting-active,
    ytmusic-cast-button.wm-casting-active button,
    ytmusic-cast-button.wm-casting-active tp-yt-paper-icon-button,
    ytmusic-cast-button.wm-casting-active yt-icon {
      color: var(--wm-accent-2, #ff9248) !important;
      --iron-icon-fill-color: var(--wm-accent-2, #ff9248) !important;
      filter: drop-shadow(0 0 10px var(--wm-accent-glow-strong, rgba(255, 146, 72, 0.75))) !important;
    }

    #wm-cast-root {
      color-scheme: dark;
      position: fixed;
      inset: 0;
      z-index: 2147483645;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(6, 5, 12, 0.76);
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      color: #f3f1fa;
      box-sizing: border-box;
    }

    #wm-cast-root *,
    #wm-cast-root *::before,
    #wm-cast-root *::after {
      box-sizing: border-box;
    }

    .wm-cast-modal {
      width: min(460px, 92vw);
      max-height: 82vh;
      background: #171422;
      border: 1px solid var(--wm-accent-glow, rgba(255, 71, 126, 0.4));
      border-radius: 18px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.06);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .wm-cast-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 15px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: linear-gradient(180deg, rgba(255, 71, 126, 0.09) 0%, transparent 100%);
      gap: 10px;
    }

    .wm-cast-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .wm-cast-title-icon {
      width: 30px;
      height: 30px;
      border-radius: 9px;
      background: rgba(255, 71, 126, 0.14);
      border: 1px solid rgba(255, 71, 126, 0.35);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .wm-cast-title-icon svg {
      width: 17px;
      height: 17px;
      stroke: var(--wm-accent, #ff477e);
      fill: none;
    }

    .wm-cast-title {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      color: #ffffff;
    }

    .wm-cast-header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .wm-cast-body {
      padding: 16px 18px 18px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
      scrollbar-width: thin;
      scrollbar-color: var(--wm-accent-glow, rgba(255, 71, 126, 0.45)) #171422;
    }

    .wm-cast-active-card {
      background: #1e1a2d;
      border: 1px solid var(--wm-accent, #ff477e);
      border-radius: 13px;
      padding: 13px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }

    .wm-cast-active-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .wm-cast-active-name {
      font-size: 14px;
      font-weight: 700;
      color: #ffffff;
    }

    .wm-cast-active-track {
      font-size: 12px;
      color: #b4accb;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wm-cast-active-controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .wm-cast-vol-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .wm-cast-vol-label {
      font-size: 11px;
      color: #9e96b8;
      width: 34px;
      text-align: right;
      flex-shrink: 0;
    }

    .wm-cast-connecting-card {
      background: rgba(251, 191, 36, 0.1);
      border: 1px solid rgba(251, 191, 36, 0.32);
      color: #fde68a;
      border-radius: 11px;
      padding: 10px 13px;
      font-size: 12.5px;
      font-weight: 600;
    }

    .wm-cast-error {
      background: rgba(255, 71, 126, 0.12);
      border: 1px solid rgba(255, 71, 126, 0.38);
      color: #ff99ab;
      border-radius: 11px;
      padding: 9px 12px;
      font-size: 12px;
      line-height: 1.4;
    }

    .wm-cast-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
    }

    .wm-cast-section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #8f87a8;
      margin: 0;
    }

    .wm-cast-scanning-tag {
      font-size: 11px;
      font-weight: 600;
      color: var(--wm-accent-2, #ff9248);
    }

    .wm-cast-device-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .wm-cast-device-row {
      background: #1f1b2e;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 11px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .wm-cast-device-meta {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .wm-cast-device-name {
      font-size: 13.5px;
      font-weight: 600;
      color: #ffffff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wm-cast-device-sub {
      font-size: 11.5px;
      color: #9e96b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wm-cast-empty {
      background: #14111d;
      border: 1px dashed rgba(255, 255, 255, 0.14);
      border-radius: 11px;
      padding: 14px;
      font-size: 12px;
      line-height: 1.45;
      color: #9e96b8;
      text-align: center;
    }

    .wm-cast-divider {
      height: 1px;
      background: rgba(255, 255, 255, 0.08);
      margin: 2px 0;
    }

    .wm-cast-tv-hint {
      margin: 0 0 8px;
      font-size: 11.5px;
      color: #9e96b8;
      line-height: 1.4;
    }

    .wm-cast-tv-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .wm-cast-tv-row .wm-input {
      flex: 1;
      letter-spacing: 0.06em;
      font-variant-numeric: tabular-nums;
    }

    /* --- What's New Changelog Modal --- */
    #wm-whatsnew-root {
      position: fixed;
      inset: 0;
      z-index: 2147483644;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(6, 5, 12, 0.78);
      backdrop-filter: blur(4px);
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      color: #f3f1fa;
      box-sizing: border-box;
    }

    #wm-whatsnew-root *,
    #wm-whatsnew-root *::before,
    #wm-whatsnew-root *::after {
      box-sizing: border-box;
    }

    @keyframes wmWhatsNewPop {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .wm-whatsnew-modal {
      width: min(500px, 92vw);
      max-height: 82vh;
      background: #171422;
      border: 1px solid var(--wm-accent-glow, rgba(255, 71, 126, 0.36));
      border-radius: 16px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.82), 0 0 0 1px rgba(255, 255, 255, 0.06);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: wmWhatsNewPop 0.18s ease-out;
    }

    .wm-whatsnew-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding: 18px 20px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: linear-gradient(180deg, rgba(255, 71, 126, 0.08) 0%, transparent 100%);
      gap: 12px;
    }

    .wm-whatsnew-title-row {
      display: flex;
      align-items: center;
      gap: 9px;
      flex-wrap: wrap;
    }

    .wm-whatsnew-title {
      margin: 0;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #ffffff;
    }

    .wm-whatsnew-version {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(255, 71, 126, 0.16);
      border: 1px solid var(--wm-accent-glow, rgba(255, 71, 126, 0.4));
      color: var(--wm-accent-2, #ff9248);
    }

    .wm-whatsnew-date {
      margin-top: 3px;
      font-size: 12px;
      color: #9e96b8;
    }

    .wm-whatsnew-body {
      padding: 18px 20px 20px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
      scrollbar-width: thin;
      scrollbar-color: var(--wm-accent-glow, rgba(255, 71, 126, 0.45)) #171422;
    }

    .wm-whatsnew-section-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 0 0 11px;
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    .wm-whatsnew-section-head::after {
      content: '';
      flex: 1;
      height: 1px;
      background: currentColor;
      opacity: 0.35;
    }

    .wm-whatsnew-section.wm-tone-green .wm-whatsnew-section-head {
      color: #3dd68c;
    }

    .wm-whatsnew-section.wm-tone-red .wm-whatsnew-section-head {
      color: #ff5c7c;
    }

    .wm-whatsnew-section.wm-tone-amber .wm-whatsnew-section-head {
      color: #fbbf24;
    }

    .wm-whatsnew-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      list-style: disc;
    }

    .wm-whatsnew-item {
      font-size: 13.5px;
      line-height: 1.52;
      color: #cfc9e0;
    }

    .wm-whatsnew-item::marker {
      color: #7e7699;
    }

    .wm-whatsnew-lead {
      font-weight: 700;
      color: #ffffff;
    }

    .wm-whatsnew-footer {
      padding: 12px 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      background: #120f1b;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 12.5px;
      color: #9e96b8;
    }

    .wm-whatsnew-link {
      background: none;
      border: none;
      padding: 0;
      font: inherit;
      font-weight: 600;
      color: var(--wm-accent-2, #ff9248);
      cursor: pointer;
      text-decoration: none;
    }

    .wm-whatsnew-link:hover {
      text-decoration: underline;
    }

    /* === Timed & Syllable-Synced Lyrics Tab (YTMDesktop2 parity, theme-aware) === */
    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]),
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]),
    ytmusic-player-page .tab-content:has(> #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"])),
    ytmusic-player-page .tab-content:has(> ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"])) {
      overflow: hidden !important;
      scrollbar-width: none !important;
    }

    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"])::-webkit-scrollbar,
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"])::-webkit-scrollbar,
    ytmusic-player-page .tab-content:has(> #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]))::-webkit-scrollbar,
    ytmusic-player-page .tab-content:has(> ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]))::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }
    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]) > *:not(#wm-lyrics-root),
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]) > *:not(#wm-lyrics-root) {
      display: none !important;
    }

    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]) > #wm-lyrics-root,
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]) > #wm-lyrics-root {
      display: flex !important;
      flex-direction: column;
      height: 100%;
      min-height: 200px;
    }

    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]) ytmusic-description-shelf-renderer,
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]:not([data-wm-lyrics="stock"]) ytmusic-description-shelf-renderer {
      display: none !important;
    }

    #tab-renderer:not([page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]) > #wm-lyrics-root,
    ytmusic-tab-renderer:not([page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]) > #wm-lyrics-root,
    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"][data-wm-lyrics="stock"] > #wm-lyrics-root,
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"][data-wm-lyrics="stock"] > #wm-lyrics-root {
      display: none !important;
    }

    #tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"][data-wm-lyrics="stock"] ytmusic-description-shelf-renderer,
    ytmusic-tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"][data-wm-lyrics="stock"] ytmusic-description-shelf-renderer {
      display: block !important;
    }

    #wm-lyrics-root {
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      width: 100%;
      max-width: 100%;
      height: 100%;
      max-height: 100%;
      min-width: 0;
      min-height: 0;
      padding: 12px 16px 16px;
      overflow: hidden;
      color: var(--wm-text, #ffffff);
      font-family: "YouTube Sans", Roboto, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.5;
      letter-spacing: normal;
      word-spacing: normal;
      text-transform: none;
    }

    #wm-lyrics-root *,
    #wm-lyrics-root *::before,
    #wm-lyrics-root *::after {
      box-sizing: border-box;
    }

    #wm-lyrics-root .wm-lyrics-body {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1 1 auto;
      width: 100%;
      min-width: 0;
      min-height: 0;
      max-height: 100%;
      overflow: hidden;
    }

    #wm-lyrics-root .wm-lyrics-status {
      opacity: 0.78;
      font-size: 14px;
      padding: 24px 8px;
      text-align: center;
      color: var(--wm-text, #ffffff);
    }

    #wm-lyrics-root .wm-lyrics-status-hint {
      margin: 8px auto 0;
      max-width: 36em;
      font-size: 12px;
      line-height: 1.5;
      color: var(--wm-text-muted, rgba(255, 255, 255, 0.72));
    }

    #wm-lyrics-root .wm-lyrics-loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      opacity: 1;
      min-height: 180px;
      flex: 1 1 auto;
    }

    #wm-lyrics-root .wm-lyrics-loading-label {
      color: var(--wm-text-muted, rgba(255, 255, 255, 0.7));
      font-size: 14px;
    }

    #wm-lyrics-root .wm-lyrics-spinner {
      position: relative;
      display: block;
      width: 28px;
      height: 28px;
    }

    #wm-lyrics-root .wm-lyrics-spinner-blade {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 24%;
      height: 8%;
      margin-top: -4%;
      margin-left: -12%;
      border-radius: 2px;
      background-color: var(--wm-text, #ffffff);
      opacity: 0.15;
      transform: rotate(calc(var(--i) * 30deg)) translate(146%);
      animation: wm-lyrics-spinner 1.2s linear infinite;
      animation-delay: calc(var(--i) * -0.1s);
    }

    @keyframes wm-lyrics-spinner {
      0% {
        opacity: 1;
      }
      100% {
        opacity: 0.15;
      }
    }

    #wm-lyrics-root .wm-lyrics-meta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      flex: 0 0 auto;
    }

    #wm-lyrics-root .wm-lyrics-meta-left {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      min-width: 0;
    }

    #wm-lyrics-root .wm-lyrics-meta {
      flex: 0 0 auto;
      font-size: 12px;
      color: var(--wm-text-muted, rgba(255, 255, 255, 0.6));
    }

    #wm-lyrics-root .wm-lyrics-attr-btn {
      background: none;
      border: none;
      padding: 0;
      font: inherit;
      font-size: 12px;
      color: var(--wm-accent-2, #ff9248);
      cursor: pointer;
      text-decoration: underline;
    }

    #wm-lyrics-root .wm-lyrics-list {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
      flex: 1 1 auto;
      width: 100%;
      min-width: 0;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      scroll-behavior: smooth;
      padding: 0;
      box-sizing: border-box;
      scrollbar-width: thin;
      scrollbar-color: var(--wm-accent-glow, rgba(255, 71, 126, 0.45)) transparent;
    }

    #wm-lyrics-root .wm-lyrics-line {
      display: block;
      box-sizing: border-box;
      position: relative;
      flex: 0 0 auto;
      align-self: stretch;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      margin: 0;
      padding: 14px 12px;
      border: 0;
      border-radius: 8px;
      background-color: transparent;
      background-image: none;
      color: var(--wm-text, #ffffff) !important;
      -webkit-text-fill-color: var(--wm-text, #ffffff) !important;
      text-align: left;
      text-indent: 0;
      text-transform: none;
      text-decoration: none;
      text-shadow: none;
      letter-spacing: normal !important;
      word-spacing: normal !important;
      white-space: normal !important;
      word-break: normal;
      overflow-wrap: break-word;
      font-family: "YouTube Sans", Roboto, Arial, sans-serif !important;
      font-size: clamp(22px, 1.55vw, 28px) !important;
      font-weight: 600 !important;
      font-style: normal !important;
      line-height: 1.35 !important;
      opacity: 0.34;
      cursor: pointer;
      overflow: hidden;
      user-select: none;
      -webkit-user-select: none;
      transition:
        opacity 420ms cubic-bezier(0.22, 1, 0.36, 1),
        background-color 420ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    #wm-lyrics-root .wm-lyrics-line:hover {
      opacity: 0.74;
      transition-duration: 160ms;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active {
      opacity: 1;
      font-weight: 600 !important;
      background-color: var(--wm-surface-hover, rgba(255, 255, 255, 0.08));
    }

    #wm-lyrics-root .wm-lyrics-list.text-only .wm-lyrics-line.is-active:not(.line-bar) {
      background-color: transparent;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active.line-bar {
      background-color: transparent;
      background-image: linear-gradient(
        to right,
        rgba(255, 71, 126, 0.24) 0%,
        rgba(255, 71, 126, 0.24) calc(var(--wm-line-progress, 0) * 100%),
        rgba(128, 128, 160, 0.1) calc(var(--wm-line-progress, 0) * 100%),
        rgba(128, 128, 160, 0.1) 100%
      );
    }

    #wm-lyrics-root .wm-lyrics-line-content {
      display: block;
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      color: var(--wm-text, #ffffff) !important;
      -webkit-text-fill-color: var(--wm-text, #ffffff) !important;
      font: inherit;
      letter-spacing: inherit;
      white-space: normal;
      overflow-wrap: break-word;
      word-break: normal;
    }

    #wm-lyrics-root .wm-lyrics-line-content.has-timecode {
      display: grid;
      grid-template-columns: minmax(0, 3.25rem) minmax(0, 1fr);
      column-gap: 10px;
      align-items: start;
    }

    #wm-lyrics-root .wm-lyrics-text {
      display: block;
      min-width: 0;
      overflow-wrap: break-word;
      word-break: normal;
    }

    #wm-lyrics-root .wm-lyrics-words {
      display: inline;
      white-space: pre-wrap;
    }

    #wm-lyrics-root .wm-lyrics-word {
      display: inline;
      color: inherit;
      -webkit-text-fill-color: inherit;
      transition: opacity 180ms ease;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active .wm-lyrics-word {
      opacity: 0.45;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active .wm-lyrics-word.is-sung {
      opacity: 0.78;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active .wm-lyrics-word.is-current {
      opacity: 1;
      font-weight: 700 !important;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active.word-fill .wm-lyrics-word {
      opacity: 1;
      font-weight: inherit !important;
      background-image: linear-gradient(
        to right,
        var(--wm-text, #ffffff) var(--wm-word-progress, 0%),
        var(--wm-text-muted, rgba(255, 255, 255, 0.36)) var(--wm-word-progress, 0%)
      );
      background-clip: text;
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent !important;
    }

    #wm-lyrics-root .wm-lyrics-parts {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0.15em;
      width: 100%;
    }

    #wm-lyrics-root .wm-lyrics-part {
      display: block;
      width: 100%;
      color: inherit;
      -webkit-text-fill-color: inherit;
      overflow-wrap: break-word;
    }

    #wm-lyrics-root .wm-lyrics-part.is-secondary {
      opacity: 0.72;
      font-weight: 500 !important;
    }

    #wm-lyrics-root .wm-lyrics-line.is-active .wm-lyrics-part.is-secondary {
      opacity: 0.85;
    }

    #wm-lyrics-root .wm-lyrics-line .wm-lyrics-time {
      display: block;
      box-sizing: border-box;
      width: 100%;
      max-width: 3.25rem;
      padding-top: 0.35em;
      font-size: 11px !important;
      font-weight: 400 !important;
      line-height: 1.2 !important;
      opacity: 0.58;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      text-align: right;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--wm-text-muted, #ffffff) !important;
      -webkit-text-fill-color: var(--wm-text-muted, #ffffff) !important;
    }

    #wm-lyrics-root .wm-lyrics-plain {
      white-space: pre-wrap;
      font-size: 16px;
      line-height: 1.5;
      letter-spacing: normal;
      opacity: 0.88;
      overflow-x: hidden;
      overflow-y: auto;
      padding: 8px;
      flex: 1 1 auto;
      min-height: 0;
      width: 100%;
      overflow-wrap: break-word;
      color: var(--wm-text, #ffffff) !important;
    }

    @media (prefers-reduced-motion: reduce) {
      #wm-lyrics-root .wm-lyrics-list {
        scroll-behavior: auto;
      }

      #wm-lyrics-root .wm-lyrics-line,
      #wm-lyrics-root .wm-lyrics-word {
        transition: none !important;
      }
    }

    /* Settings -> Lyrics Providers & Options */
    .wm-lyrics-select {
      width: 100%;
      max-width: 240px;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 14%, transparent);
      background: color-mix(in srgb, var(--wm-bg, #14111d) 70%, var(--wm-surface, #1a1726));
      color: var(--wm-text, #f3f1fa);
      font-size: 12.5px;
      outline: none;
    }

    .wm-lyrics-select:focus {
      border-color: var(--wm-accent, #ff477e);
    }

    .wm-lyrics-provider-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .wm-lyrics-provider-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 11px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--wm-bg, #14111d) 70%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 10%, transparent);
    }

    .wm-lyrics-provider-row[draggable="true"] {
      cursor: grab;
    }

    .wm-lyrics-provider-row.wm-dragging {
      opacity: 0.5;
      border-color: var(--wm-accent, #ff477e);
    }

    .wm-lyrics-provider-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .wm-lyrics-provider-handle {
      color: #7f7699;
      font-weight: 700;
      letter-spacing: -1px;
      user-select: none;
    }

    .wm-lyrics-provider-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    /* === Shared Links Modal & Settings === */
    #wm-shared-link-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483050;
      background: rgba(7, 6, 12, 0.72);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: "YouTube Sans", Roboto, Arial, sans-serif;
    }

    #wm-shared-link-modal {
      width: 100%;
      max-width: 420px;
      border-radius: 16px;
      padding: 20px;
      background: linear-gradient(160deg, var(--wm-surface, #191526), var(--wm-bg, #100d18));
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px var(--wm-accent-glow, rgba(255, 71, 126, 0.15));
      color: var(--wm-text, #f5f3fa);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .wm-sl-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .wm-sl-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .wm-sl-icon {
      width: 30px;
      height: 30px;
      border-radius: 9px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: var(--wm-accent, #ff477e);
      flex-shrink: 0;
    }

    .wm-sl-icon svg {
      fill: none;
      stroke: currentColor;
    }

    .wm-sl-title {
      font-size: 16px;
      font-weight: 700;
      margin: 0;
      color: var(--wm-text, #ffffff);
    }

    .wm-sl-close {
      appearance: none;
      border: none;
      background: rgba(255, 255, 255, 0.07);
      color: var(--wm-text-muted, #b4adc8);
      width: 28px;
      height: 28px;
      border-radius: 8px;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .wm-sl-close:hover {
      background: rgba(255, 255, 255, 0.14);
      color: var(--wm-text, #ffffff);
    }

    .wm-sl-blurb {
      margin: 0;
      font-size: 13px;
      line-height: 1.45;
      color: var(--wm-text-muted, #b4adc8);
    }

    .wm-sl-code {
      display: block;
      width: 100%;
      box-sizing: border-box;
      padding: 9px 11px;
      border-radius: 9px;
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--wm-text, #ffffff);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      user-select: all;
    }

    .wm-sl-note {
      font-size: 12px;
      color: var(--wm-accent-2, #ff9248);
      margin: -4px 0 0;
    }

    .wm-sl-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 2px;
    }

    .wm-sl-btn {
      appearance: none;
      width: 100%;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: transform 0.1s ease, filter 0.14s ease, background 0.14s ease;
    }

    .wm-sl-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .wm-sl-btn-primary {
      border: none;
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      color: #ffffff;
      box-shadow: 0 6px 18px var(--wm-accent-glow, rgba(255, 71, 126, 0.35));
    }

    .wm-sl-btn-primary:hover:not(:disabled) {
      filter: brightness(1.08);
    }

    .wm-sl-btn-secondary {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06);
      color: var(--wm-text, #ffffff);
    }

    .wm-sl-btn-secondary:hover:not(:disabled) {
      background: var(--wm-surface-hover, rgba(255, 255, 255, 0.12));
      border-color: var(--wm-accent, #ff477e);
    }

    .wm-sl-btn-ghost {
      border: none;
      background: transparent;
      color: var(--wm-text-muted, #b4adc8);
      padding: 8px 14px;
    }

    .wm-sl-btn-ghost:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.06);
      color: var(--wm-text, #ffffff);
    }

    .wm-sl-segmented {
      display: inline-flex;
      padding: 3px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--wm-bg, #14111d) 70%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 12%, transparent);
      gap: 4px;
    }

    .wm-sl-seg-btn {
      appearance: none;
      border: none;
      border-radius: 7px;
      padding: 6px 12px;
      font-size: 12.5px;
      font-weight: 600;
      background: transparent;
      color: var(--wm-text-muted, #a9a1c2);
      cursor: pointer;
    }

    .wm-sl-seg-btn.wm-active {
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      color: #ffffff;
    }

    .wm-sl-open-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .wm-sl-formats-grid {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .wm-sl-format-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 7px 10px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--wm-bg, #14111d) 70%, var(--wm-surface, #1a1726));
      border: 1px solid color-mix(in srgb, var(--wm-text, #ffffff) 9%, transparent);
      font-size: 12px;
    }

    .wm-sl-format-kind {
      color: var(--wm-text-muted, #a9a1c2);
      font-weight: 600;
      flex-shrink: 0;
    }

    .wm-sl-format-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11.5px;
      color: var(--wm-text, #f3f1fa);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `;
}

module.exports = { getBrandingAndStudioCSS };
