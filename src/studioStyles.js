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

    /* === Navbar Theme Studio Trigger Button === */
    .wm-theme-trigger-btn {
      appearance: none !important;
      -webkit-appearance: none !important;
      color-scheme: dark !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      box-sizing: border-box !important;
      width: 36px !important;
      height: 36px !important;
      padding: 0 !important;
      margin-left: 10px !important;
      margin-right: 10px !important;
      border-radius: 50% !important;
      border: 1px solid rgba(255, 255, 255, 0.16) !important;
      background-color: rgba(255, 255, 255, 0.08) !important;
      background-image: none !important;
      color: var(--wm-text, #f8f4ff) !important;
      cursor: pointer !important;
      transition: all 0.18s ease !important;
      outline: none !important;
      flex-shrink: 0 !important;
      visibility: visible !important;
      opacity: 1 !important;
      vertical-align: middle !important;
    }

    .wm-theme-trigger-btn:hover {
      background-color: rgba(255, 71, 126, 0.22) !important;
      border-color: var(--wm-accent, #ff477e) !important;
      transform: translateY(-1px) !important;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35) !important;
    }

    .wm-theme-trigger-btn svg {
      width: 18px !important;
      height: 18px !important;
      stroke: var(--wm-accent, #ff477e) !important;
      fill: none !important;
      flex-shrink: 0 !important;
      transition: transform 0.22s ease !important;
    }

    .wm-theme-trigger-btn:hover svg {
      transform: rotate(30deg) !important;
    }

    /* === Theme Studio Modal (Isolated Dark Control Panel) === */
    #wm-theme-root {
      color-scheme: dark;
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      pointer-events: none;
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      color: #f3f1fa;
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
      width: min(760px, 94vw);
      max-height: 86vh;
      background: #12101a;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 18px;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 71, 126, 0.12);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform: translateY(10px) scale(0.985);
      transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .wm-studio-backdrop.wm-open .wm-studio-modal {
      transform: translateY(0) scale(1);
    }

    .wm-studio-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: linear-gradient(180deg, rgba(255, 71, 126, 0.08) 0%, transparent 100%);
      gap: 12px;
    }

    .wm-studio-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .wm-studio-title-wrap img {
      width: 26px;
      height: 26px;
      object-fit: contain;
    }

    .wm-studio-title {
      font-size: 16px;
      font-weight: 700;
      color: #ffffff !important;
      margin: 0;
    }

    .wm-studio-subtitle {
      font-size: 11.5px;
      color: #9e96b8;
      margin: 2px 0 0;
    }

    .wm-studio-close {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: #d6d0e8;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .wm-studio-close:hover {
      background: rgba(255, 71, 126, 0.22);
      color: #ffffff;
    }

    .wm-studio-tabs {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 20px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      gap: 8px;
    }

    .wm-tab-group {
      display: flex;
      gap: 6px;
    }

    .wm-tab-btn {
      padding: 8px 14px 10px;
      border: none;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: #9e96b8;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: color 0.15s ease, border-color 0.15s ease;
    }

    .wm-tab-btn:hover {
      color: #ffffff;
    }

    .wm-tab-btn.wm-active {
      color: #ffffff;
      border-bottom-color: #ff477e;
    }

    .wm-header-actions {
      display: flex;
      gap: 8px;
      padding-bottom: 8px;
    }

    .wm-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 12px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      color: #f3f1fa;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .wm-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.24);
    }

    .wm-btn-primary {
      background: linear-gradient(135deg, #ff477e, #ff9248);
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
      padding: 18px 20px 20px;
      overflow-y: auto;
      flex: 1;
      scrollbar-width: thin;
      scrollbar-color: var(--wm-accent-glow, rgba(255, 71, 126, 0.45)) #12101a;
    }

    /* Themes Grid */
    .wm-section-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #8f87a8;
      margin: 0 0 10px;
    }

    .wm-section-label + .wm-theme-grid {
      margin-bottom: 20px;
    }

    .wm-theme-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 12px;
    }

    .wm-theme-card {
      position: relative;
      background: #1a1726;
      border: 1.5px solid rgba(255, 255, 255, 0.08);
      border-radius: 13px;
      padding: 12px;
      cursor: pointer;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .wm-theme-card:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.22);
    }

    .wm-theme-card.wm-selected {
      border-color: #ff477e;
      box-shadow: 0 0 0 1px rgba(255, 71, 126, 0.45), 0 10px 24px rgba(0, 0, 0, 0.35);
    }

    .wm-card-preview {
      height: 54px;
      border-radius: 9px;
      padding: 8px;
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
    }

    .wm-swatch-row {
      display: flex;
      gap: 5px;
    }

    .wm-swatch-dot {
      width: 12px;
      height: 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
    }

    .wm-active-pill {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: linear-gradient(135deg, #ff477e, #ff9248);
      color: #ffffff;
    }

    .wm-mode-pill {
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.85);
      color: #181326;
      border: 1px solid rgba(0, 0, 0, 0.14);
    }

    .wm-card-preview-bar {
      height: 5px;
      border-radius: 999px;
      width: 72%;
    }

    .wm-card-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .wm-card-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #ffffff;
    }

    .wm-card-desc {
      font-size: 11.5px;
      color: #9e96b8;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .wm-card-actions {
      display: flex;
      gap: 6px;
      margin-top: auto;
      padding-top: 4px;
    }

    /* Editor Form */
    .wm-editor-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    @media (max-width: 640px) {
      .wm-editor-grid {
        grid-template-columns: 1fr;
      }
    }

    .wm-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 14px;
    }

    .wm-field-label {
      font-size: 12px;
      font-weight: 600;
      color: #d6d0e8;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .wm-input,
    .wm-textarea {
      width: 100%;
      padding: 8px 11px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #1a1726;
      color: #ffffff;
      font-family: inherit;
      font-size: 13px;
      outline: none;
      transition: border-color 0.15s ease;
    }

    .wm-input:focus,
    .wm-textarea:focus {
      border-color: #ff477e;
    }

    .wm-textarea {
      min-height: 120px;
      resize: vertical;
      font-family: Consolas, "Cascadia Code", monospace;
      font-size: 12px;
      line-height: 1.45;
    }

    .wm-color-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
      gap: 10px;
      margin-bottom: 16px;
    }

    .wm-color-item {
      background: #1a1726;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .wm-color-item label {
      font-size: 11.5px;
      color: #b4accb;
      font-weight: 600;
    }

    .wm-color-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .wm-color-picker {
      width: 30px;
      height: 26px;
      padding: 0;
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 6px;
      background: transparent;
      cursor: pointer;
    }

    .wm-color-hex {
      flex: 1;
      min-width: 0;
      padding: 4px 7px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: #12101a;
      color: #f3f1fa;
      font-family: Consolas, monospace;
      font-size: 12px;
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
      background: #1a1726;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      font-size: 12.5px;
      font-weight: 600;
      color: #e6e1f5;
      cursor: pointer;
    }

    .wm-toggle-label input[type="checkbox"] {
      accent-color: #ff477e;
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
      accent-color: #ff477e;
      cursor: pointer;
    }

    .wm-studio-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 13px 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      background: #0f0d16;
      gap: 10px;
    }

    .wm-footer-hint {
      font-size: 11.5px;
      color: #8f87a8;
    }

    .wm-footer-actions {
      display: flex;
      gap: 8px;
    }

    .wm-toast {
      position: fixed;
      bottom: 84px;
      right: 22px;
      background: #1c1829;
      border: 1px solid rgba(255, 71, 126, 0.5);
      color: #ffffff;
      padding: 9px 14px;
      border-radius: 10px;
      font-size: 12.5px;
      font-weight: 600;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
      pointer-events: none;
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 0.18s ease, transform 0.18s ease;
      z-index: 2147483647;
    }

    .wm-toast.wm-show {
      opacity: 1;
      transform: translateY(0);
    }

    /* === Discord RPC Settings & Status Tab === */
    .wm-rpc-card {
      background: #1a1726;
      border: 1px solid rgba(255, 255, 255, 0.08);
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
      background: #14111d;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 10px;
      padding: 11px 13px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .wm-rpc-track-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #ffffff;
    }

    .wm-rpc-track-meta {
      font-size: 12px;
      color: #9e96b8;
    }

    /* === Bottom Player Bar Mini Player Button === */
    .wm-mini-player-btn {
      appearance: none !important;
      -webkit-appearance: none !important;
      color-scheme: dark !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 36px !important;
      height: 36px !important;
      margin: 0 2px !important;
      padding: 0 !important;
      border-radius: 50% !important;
      border: 1px solid transparent !important;
      background: transparent !important;
      color: var(--wm-text-muted, #a698c2) !important;
      cursor: pointer !important;
      transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease, transform 0.14s ease !important;
      outline: none !important;
      flex-shrink: 0 !important;
      visibility: visible !important;
      opacity: 1 !important;
      vertical-align: middle !important;
    }

    .wm-mini-player-btn:hover {
      background: rgba(255, 255, 255, 0.08) !important;
      color: var(--wm-accent, #ff477e) !important;
      transform: translateY(-1px) !important;
    }

    .wm-mini-player-btn.wm-active {
      color: var(--wm-accent, #ff477e) !important;
      background: rgba(255, 71, 126, 0.14) !important;
      border-color: var(--wm-accent-glow, rgba(255, 71, 126, 0.4)) !important;
    }

    .wm-mini-player-btn svg {
      width: 20px !important;
      height: 20px !important;
      stroke: currentColor !important;
      fill: none !important;
      flex-shrink: 0 !important;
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
      background: #14111d;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 10px;
      padding: 11px 13px;
      font-size: 12.5px;
      line-height: 1.5;
      color: #d6d0e8;
      max-height: 160px;
      overflow-y: auto;
      white-space: pre-wrap;
    }

    /* === Navbar Settings Dropdown Menu === */
    #wm-settings-menu-root {
      position: fixed;
      inset: 0;
      z-index: 2147483645;
      pointer-events: none;
      font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
      color: #f3f1fa;
      box-sizing: border-box;
    }

    #wm-settings-menu-root *,
    #wm-settings-menu-root *::before,
    #wm-settings-menu-root *::after {
      box-sizing: border-box;
    }

    .wm-settings-dropdown {
      position: fixed;
      z-index: 2147483646;
      width: 288px;
      background: #171422;
      border: 1px solid var(--wm-accent-glow, rgba(255, 71, 126, 0.38));
      border-radius: 14px;
      padding: 6px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.06);
      pointer-events: auto;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .wm-settings-menu-item {
      appearance: none;
      -webkit-appearance: none;
      width: 100%;
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 11px;
      border-radius: 10px;
      border: none;
      background: transparent;
      color: #f3f1fa;
      text-align: left;
      cursor: pointer;
      transition: background 0.14s ease, transform 0.12s ease;
    }

    .wm-settings-menu-item:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    .wm-settings-menu-icon {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .wm-settings-menu-icon svg {
      width: 16px;
      height: 16px;
      stroke: var(--wm-accent, #ff477e);
      fill: none;
    }

    .wm-settings-menu-copy {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .wm-settings-menu-title {
      font-size: 13px;
      font-weight: 600;
      color: #ffffff;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .wm-settings-menu-desc {
      font-size: 11px;
      color: #9e96b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wm-settings-menu-badge {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 999px;
      background: linear-gradient(135deg, var(--wm-accent, #ff477e), var(--wm-accent-2, #ff9248));
      color: #ffffff;
      flex-shrink: 0;
    }

    .wm-settings-status-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      display: inline-block;
      flex-shrink: 0;
    }

    .wm-dot-connected {
      background: #34d399;
      box-shadow: 0 0 6px rgba(52, 211, 153, 0.6);
    }

    .wm-dot-idle {
      background: #fbbf24;
    }

    .wm-dot-error {
      background: #ff7b93;
    }

    /* === Top-Right Corner Update Popup === */
    #wm-update-popup-root {
      color-scheme: dark;
      position: fixed;
      top: 72px;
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
  `;
}

module.exports = { getBrandingAndStudioCSS };
