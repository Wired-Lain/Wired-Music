# Wired Music

A custom-themed, ad-free YouTube Music desktop app for Windows with Discord Rich Presence and an in-app updater.

## Features
- **Custom Theme Studio** (`Ctrl + Shift + T` or click **Themes** in the navbar):
  - 8 built-in presets (`Wired Neon`, `The Wired (Lain)`, `Default Dark`, `OLED Pitch Black`, `Midnight Indigo`, `Sakura Rosé`, `Nordic Frost`, `Matcha Forest`).
  - Live custom color builder, glassmorphism blur, neon glow, custom background wallpapers (URL or local file), custom CSS overrides, and `.json` / `.css` import & export.
- **Seamless 3-Layer Ad-Blocker**:
  - Prunes ad metadata from player/browse API responses, cancels ad network/telemetry requests, and handles fallback skip/mute cleanly for both music and podcasts.
- **Discord Rich Presence** (**Themes → Discord RPC**):
  - Displays **Listening to Wired Music** with live track title, artist, album art, progress bar timestamps, pause state, and a **Listen on YouTube Music** button, plus automatic reconnect.
- **In-App Updates** (**Themes → Updates** or **Wired Music → Check for Updates...**):
  - Automatically checks GitHub Releases for newer versions, notifies you with a navbar pill when an update is available, downloads the new installer with progress, and restarts to install.
- **Anti-Pause ("Still Watching?")**:
  - Automatically dismisses idle pause dialogs so playlists and mixes keep playing.

## Shortcuts
- `Ctrl + Shift + T`: Open / close Wired Music Studio
- `Alt`: Toggle the top application menu (`Wired Music`, `Edit`, `View`, `Themes`)

## Local Development
```bash
npm install
npm start
```

Build the Windows NSIS installer (`dist/wired 3.0.exe`):
```bash
npm run dist
```

## Publishing a New Update
1. Update `"version"` in `package.json` (for example `"3.1.0"`) and optionally `"build.nsis.artifactName"` (or use `"wired-${version}.exe"`).
2. Commit and push a matching version tag:
   ```bash
   git add -A
   git commit -m "Release v3.1.0"
   git tag v3.1.0
   git push origin main --tags
   ```
3. GitHub Actions (`.github/workflows/release.yml`) automatically builds the Windows `.exe` installer and publishes a GitHub Release. Installed Wired Music apps will detect the update automatically and offer a one-click in-app download & install.
