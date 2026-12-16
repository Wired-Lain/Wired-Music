const fs = require('node:fs');
const path = require('node:path');
const DiscordRPC = require('discord-rpc');

const DEFAULT_CLIENT_ID = '1581683765342765068';
const LEGACY_INVALID_CLIENT_ID = '1480672875538153472';
const RECONNECT_DELAY_MS = 15000;
const WIRED_MUSIC_LAUNCH_BASE = 'https://wired-lain.github.io/Wired-Music/';
const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

function clampRpcText(str, fallback = 'Wired Music') {
  const cleaned =
    typeof str === 'string'
      ? str.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()
      : '';
  let text = cleaned || fallback;
  if (text.length === 1) {
    text = `${text}\u200B`;
  }
  if (text.length > 128) {
    text = `${text.slice(0, 125)}...`;
  }
  return text;
}

function sanitizeImageUrl(url, videoId) {
  if (typeof url === 'string') {
    const trimmed = url.trim();
    if (trimmed.startsWith('https://') && trimmed.length <= 256) {
      return trimmed;
    }
  }
  if (typeof videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(videoId.trim())) {
    return `https://i.ytimg.com/vi/${videoId.trim()}/hqdefault.jpg`;
  }
  return '';
}

function sanitizeSongUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://music.youtube.com/watch?v=') &&
    trimmed.length <= 512
  ) {
    return trimmed;
  }
  return '';
}

function buildWiredMusicLaunchUrl(videoId, songUrl) {
  const cleanDirect = typeof videoId === 'string' ? videoId.trim() : '';
  if (VIDEO_ID_REGEX.test(cleanDirect)) {
    return `${WIRED_MUSIC_LAUNCH_BASE}?v=${cleanDirect}`;
  }
  const safeSongUrl = sanitizeSongUrl(songUrl);
  if (safeSongUrl) {
    try {
      const parsed = new URL(safeSongUrl);
      const fromUrl = (parsed.searchParams.get('v') || '').trim();
      if (VIDEO_ID_REGEX.test(fromUrl)) {
        return `${WIRED_MUSIC_LAUNCH_BASE}?v=${fromUrl}`;
      }
    } catch (_err) {}
  }
  return WIRED_MUSIC_LAUNCH_BASE;
}

/**
 * Manages Discord Rich Presence IPC lifecycle, persistence, and rich activity payloads.
 */
class DiscordRpcManager {
  constructor(userDataPath, { onStatusChange } = {}) {
    this.userDataPath = userDataPath;
    this.onStatusChange = typeof onStatusChange === 'function' ? onStatusChange : null;
    this.config = this._loadConfig();

    this.client = null;
    this.state = this.config.enabled ? 'disconnected' : 'disabled';
    this.username = '';
    this.lastError = '';
    this.lastTrack = null;
    this._reconnectTimer = null;
    this._connecting = false;
    this._destroyed = false;
    this._closePayload = null;
  }

  _getConfigPath() {
    return path.join(this.userDataPath, 'wired-music-rpc.json');
  }

  _loadConfig() {
    const configPath = this._getConfigPath();
    const fallback = { enabled: true, clientId: DEFAULT_CLIENT_ID };
    try {
      if (!fs.existsSync(configPath)) {
        return fallback;
      }
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      const enabled = raw && typeof raw.enabled === 'boolean' ? raw.enabled : true;
      let clientId =
        raw && typeof raw.clientId === 'string' && raw.clientId.trim()
          ? raw.clientId.trim()
          : DEFAULT_CLIENT_ID;
      if (clientId === LEGACY_INVALID_CLIENT_ID) {
        clientId = DEFAULT_CLIENT_ID;
        const migrated = { enabled, clientId };
        this._saveConfig(migrated);
        return migrated;
      }
      return { enabled, clientId };
    } catch (_err) {
      return fallback;
    }
  }

  _saveConfig(cfg) {
    const configPath = this._getConfigPath();
    const safeCfg = {
      enabled: Boolean(cfg.enabled),
      clientId:
        typeof cfg.clientId === 'string' && cfg.clientId.trim()
          ? cfg.clientId.trim()
          : DEFAULT_CLIENT_ID,
    };
    try {
      fs.mkdirSync(path.dirname(configPath), { recursive: true });
      fs.writeFileSync(configPath, JSON.stringify(safeCfg, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to save Discord RPC config:', err);
    }
    return safeCfg;
  }

  _emitStatus() {
    if (this.onStatusChange) {
      this.onStatusChange(this.getStatus());
    }
  }

  _clearReconnectTimer() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }

  _scheduleReconnect() {
    this._clearReconnectTimer();
    if (this._destroyed || !this.config.enabled) return;
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      this.connect();
    }, RECONNECT_DELAY_MS);
    if (typeof this._reconnectTimer.unref === 'function') {
      this._reconnectTimer.unref();
    }
  }

  _cleanupClient() {
    const existing = this.client;
    this.client = null;
    if (!existing) return;
    try {
      existing.removeAllListeners();
      if (existing.transport) {
        existing.transport.removeAllListeners();
      }
      existing.destroy().catch(() => {});
    } catch (_err) {}
  }

  start() {
    if (this._destroyed) return;
    if (!this.config.enabled) {
      this.state = 'disabled';
      this._emitStatus();
      return;
    }
    this.connect();
  }

  async connect() {
    if (this._destroyed || !this.config.enabled || this._connecting) return;
    if (this.client && this.state === 'connected') return;

    this._clearReconnectTimer();
    this._cleanupClient();
    this._closePayload = null;

    if (!/^\d{17,22}$/.test(this.config.clientId)) {
      this.state = 'error';
      this.username = '';
      this.lastError = 'Invalid Discord Application ID format.';
      this._emitStatus();
      return;
    }

    this._connecting = true;
    this.state = 'connecting';
    this.lastError = '';
    this._emitStatus();

    const client = new DiscordRPC.Client({ transport: 'ipc' });
    this.client = client;

    client.on('error', (err) => {
      if (this.client !== client) return;
      this.lastError = (err && err.message) || 'Discord RPC error';
    });

    if (client.transport && typeof client.transport.on === 'function') {
      client.transport.on('close', (data) => {
        if (this.client !== client) return;
        if (data && typeof data === 'object' && (data.code || data.message)) {
          this._closePayload = data;
        }
      });
    }

    client.on('ready', () => {
      if (this.client !== client || this._destroyed) return;
      this._connecting = false;
      this.state = 'connected';
      this.username = (client.user && client.user.username) || '';
      this.lastError = '';
      this._clearReconnectTimer();
      this._emitStatus();

      if (this.lastTrack) {
        this.setTrackActivity(this.lastTrack).catch(() => {});
      }
    });

    client.on('disconnected', () => {
      if (this.client !== client) return;
      const closeInfo = this._closePayload;
      this._connecting = false;
      this._cleanupClient();
      this.username = '';

      if (this._destroyed || !this.config.enabled) {
        this.state = 'disabled';
        this._emitStatus();
        return;
      }

      if (closeInfo && closeInfo.code === 4000) {
        this.state = 'error';
        this.lastError = `Discord rejected Client ID (4000: ${closeInfo.message || 'Invalid Client ID'})`;
        this._emitStatus();
        return;
      }

      this.state = 'disconnected';
      this.lastError =
        (closeInfo && closeInfo.message) || 'Disconnected from Discord desktop client.';
      this._emitStatus();
      this._scheduleReconnect();
    });

    try {
      await client.login({ clientId: this.config.clientId });
    } catch (err) {
      if (this.client !== client) return;
      const closeInfo = this._closePayload;
      this._connecting = false;
      this._cleanupClient();
      this.username = '';

      if (this._destroyed || !this.config.enabled) {
        this.state = 'disabled';
        this._emitStatus();
        return;
      }

      if (closeInfo && closeInfo.code === 4000) {
        this.state = 'error';
        this.lastError = `Discord rejected Client ID (4000: ${closeInfo.message || 'Invalid Client ID'})`;
        this._emitStatus();
        return;
      }

      this.state = 'disconnected';
      const msg = (err && err.message) || 'Could not connect to Discord';
      this.lastError =
        msg === 'Could not connect'
          ? 'Discord desktop app is not running (will retry automatically).'
          : msg;
      this._emitStatus();
      this._scheduleReconnect();
    }
  }

  async setTrackActivity(track) {
    if (!track || !track.title) return;
    if (!this.config.enabled || this.state !== 'connected' || !this.client) return;

    const isPlaying = track.isPlaying !== false;
    const rawArtist = (track.artist || '').trim() || 'Wired Music';
    const stateText = isPlaying ? rawArtist : `${rawArtist} (Paused)`;
    const thumbnailUrl = sanitizeImageUrl(track.thumbnail, track.videoId);
    const launchUrl = buildWiredMusicLaunchUrl(track.videoId, track.songUrl);

    const activity = {
      type: 2,
      details: clampRpcText(track.title, 'Wired Music'),
      state: clampRpcText(stateText, 'Wired Music'),
      assets: {
        large_image: thumbnailUrl || 'logo',
        large_text: clampRpcText(track.album || track.title || 'Wired Music', 'Wired Music'),
      },
      buttons: [{ label: 'Wired Music', url: launchUrl }],
      instance: false,
    };

    if (thumbnailUrl) {
      activity.assets.small_image = 'logo';
      activity.assets.small_text = isPlaying ? 'Wired Music' : 'Paused';
    } else {
      activity.assets.small_text = isPlaying ? 'Wired Music' : 'Paused';
    }

    if (isPlaying && Number.isFinite(track.duration) && track.duration > 0) {
      const current = Math.max(0, Number(track.currentTime) || 0);
      const start = Math.floor(Date.now() / 1000 - current);
      const end = Math.floor(start + track.duration);
      if (end > start) {
        activity.timestamps = { start, end };
      }
    }

    try {
      await this.client.request('SET_ACTIVITY', {
        pid: process.pid,
        activity,
      });
    } catch (err) {
      console.error('Discord SET_ACTIVITY (rich) failed, falling back:', err?.message || err);
      try {
        const fallbackArgs = {
          details: activity.details,
          state: activity.state,
          largeImageKey: activity.assets.large_image,
          largeImageText: activity.assets.large_text,
          instance: false,
        };
        if (activity.timestamps) {
          fallbackArgs.startTimestamp = activity.timestamps.start;
          fallbackArgs.endTimestamp = activity.timestamps.end;
        }
        await this.client.setActivity(fallbackArgs);
      } catch (fallbackErr) {
        console.error('Discord fallback setActivity failed:', fallbackErr?.message || fallbackErr);
      }
    }
  }

  updateTrack(track) {
    if (!track || !track.title) return;
    this.lastTrack = { ...track };
    this._emitStatus();
    if (this.config.enabled && this.state === 'connected') {
      this.setTrackActivity(this.lastTrack).catch(() => {});
    }
  }

  async clearActivity() {
    if (!this.client || this.state !== 'connected') return;
    try {
      await this.client.clearActivity();
    } catch (_err) {}
  }

  async stop() {
    this._clearReconnectTimer();
    this._connecting = false;
    await this.clearActivity();
    this._cleanupClient();
    this.username = '';
    this.state = this.config.enabled ? 'disconnected' : 'disabled';
    this._emitStatus();
  }

  async updateConfig(nextCfg = {}) {
    const enabled =
      typeof nextCfg.enabled === 'boolean' ? nextCfg.enabled : this.config.enabled;
    const clientId =
      typeof nextCfg.clientId === 'string' && nextCfg.clientId.trim()
        ? nextCfg.clientId.trim()
        : this.config.clientId;

    this.config = this._saveConfig({ enabled, clientId });
    this._clearReconnectTimer();
    this._connecting = false;
    await this.clearActivity();
    this._cleanupClient();
    this.username = '';
    this.lastError = '';

    if (!this.config.enabled) {
      this.state = 'disabled';
      this._emitStatus();
      return this.getStatus();
    }

    await this.connect();
    return this.getStatus();
  }

  async reconnectNow() {
    this._clearReconnectTimer();
    this._connecting = false;
    this._cleanupClient();
    this.username = '';
    this.lastError = '';

    if (!this.config.enabled) {
      this.state = 'disabled';
      this._emitStatus();
      return this.getStatus();
    }

    await this.connect();
    return this.getStatus();
  }

  getStatus() {
    return {
      enabled: this.config.enabled,
      clientId: this.config.clientId,
      state: this.state,
      username: this.username,
      lastError: this.lastError,
      currentTrack: this.lastTrack
        ? {
            title: this.lastTrack.title,
            artist: this.lastTrack.artist || '',
            isPlaying: this.lastTrack.isPlaying !== false,
          }
        : null,
    };
  }

  destroy() {
    this._destroyed = true;
    this._clearReconnectTimer();
    this._connecting = false;
    this._cleanupClient();
  }
}

/**
 * Returns the main-world script injected at document_start to read live track metadata
 * from navigator.mediaSession and #movie_player regardless of YouTube Music's DOM layout.
 */
function getMainWorldTrackBridgeScript() {
  return `(() => {
    if (window.__WIRED_TRACK_BRIDGE_INSTALLED__) return;
    window.__WIRED_TRACK_BRIDGE_INSTALLED__ = true;

    function pickBestArtwork(artworkList) {
      if (!Array.isArray(artworkList) || artworkList.length === 0) return '';
      let bestUrl = '';
      let bestScore = -1;
      for (let i = 0; i < artworkList.length; i++) {
        const item = artworkList[i];
        const src = item && typeof item.src === 'string' ? item.src.trim() : '';
        if (!src.startsWith('https://')) continue;
        let score = 0;
        if (typeof item.sizes === 'string') {
          const m = item.sizes.match(/(\\d+)x(\\d+)/);
          if (m) score = parseInt(m[1], 10) * parseInt(m[2], 10);
        }
        if (score >= bestScore) {
          bestScore = score;
          bestUrl = src;
        }
      }
      return bestUrl ? bestUrl.replace(/w\\d+-h\\d+/g, 'w544-h544') : '';
    }

    function readMetadataSnapshot(overrideMeta) {
      let mediaSession = null;
      try {
        const meta =
          overrideMeta !== undefined
            ? overrideMeta
            : navigator.mediaSession && navigator.mediaSession.metadata;
        if (meta && (meta.title || meta.artist || meta.album)) {
          mediaSession = {
            title: typeof meta.title === 'string' ? meta.title.trim() : '',
            artist: typeof meta.artist === 'string' ? meta.artist.trim() : '',
            album: typeof meta.album === 'string' ? meta.album.trim() : '',
            artwork: pickBestArtwork(meta.artwork),
          };
        }
      } catch (_e) {}

      let videoData = null;
      let playerState = null;
      let currentTime = null;
      let duration = null;
      let volume = null;
      let muted = null;
      let isAd = false;
      let streamGoogId = '';
      let streamAudioClens = [];
      let captionTracks = [];
      let musicVideoType = '';
      let isLive = false;

      try {
        const player =
          document.getElementById('movie_player') ||
          document.querySelector('.html5-video-player');
        if (player) {
          isAd = Boolean(
            player.classList &&
              (player.classList.contains('ad-showing') ||
                player.classList.contains('ad-interrupting'))
          );
          if (typeof player.getVideoData === 'function') {
            const vd = player.getVideoData();
            if (vd && (vd.title || vd.video_id || vd.author)) {
              videoData = {
                title: typeof vd.title === 'string' ? vd.title.trim() : '',
                author: typeof vd.author === 'string' ? vd.author.trim() : '',
                video_id: typeof vd.video_id === 'string' ? vd.video_id.trim() : '',
              };
            }
          }
          if (typeof player.getPlayerState === 'function') {
            const st = player.getPlayerState();
            if (typeof st === 'number') playerState = st;
          }
          if (typeof player.getCurrentTime === 'function') {
            const ct = player.getCurrentTime();
            if (Number.isFinite(ct)) currentTime = ct;
          }
          if (typeof player.getDuration === 'function') {
            const dur = player.getDuration();
            if (Number.isFinite(dur) && dur > 0) duration = dur;
          }
          if (typeof player.getVolume === 'function') {
            const vol = player.getVolume();
            if (Number.isFinite(vol)) volume = Math.max(0, Math.min(100, Math.round(vol)));
          }
          if (typeof player.isMuted === 'function') {
            muted = Boolean(player.isMuted());
          }
          try {
            if (typeof player.getPlayerResponse === 'function') {
              const pr = player.getPlayerResponse();
              const prVid =
                pr && pr.videoDetails && typeof pr.videoDetails.videoId === 'string'
                  ? pr.videoDetails.videoId.trim()
                  : '';
              if (prVid && (!videoData || !videoData.video_id || prVid === videoData.video_id)) {
                const af =
                  (pr && pr.streamingData && pr.streamingData.adaptiveFormats) || [];
                for (let i = 0; i < af.length; i++) {
                  const f = af[i];
                  if (!f) continue;
                  if (
                    typeof f.mimeType === 'string' &&
                    f.mimeType.startsWith('audio/') &&
                    f.contentLength
                  ) {
                    const c = Number(f.contentLength);
                    if (Number.isFinite(c) && c > 0) streamAudioClens.push(c);
                  }
                  if (!streamGoogId) {
                    let rawUrl = typeof f.url === 'string' ? f.url : '';
                    if (!rawUrl && typeof f.signatureCipher === 'string') {
                      rawUrl = new URLSearchParams(f.signatureCipher).get('url') || '';
                    }
                    if (rawUrl) {
                      const m = rawUrl.match(/[?&]id=([^&]+)/);
                      if (m) streamGoogId = decodeURIComponent(m[1]);
                    }
                  }
                }
                isLive = Boolean(pr.videoDetails && pr.videoDetails.isLiveContent);
                musicVideoType = String(
                  (pr.videoDetails && pr.videoDetails.musicVideoType) ||
                    (pr.microformat &&
                      pr.microformat.microformatDataRenderer &&
                      pr.microformat.microformatDataRenderer.musicVideoType) ||
                    ''
                );
                const pushCap = (raw) => {
                  const u = raw && (raw.baseUrl || raw.url);
                  const lang = raw && raw.languageCode;
                  if (typeof u !== 'string' || !u || typeof lang !== 'string') return;
                  captionTracks.push({
                    languageCode: lang,
                    url: u,
                    isAuto:
                      (raw && raw.kind === 'asr') ||
                      String((raw && raw.vssId) || '').startsWith('a.'),
                  });
                };
                const caps =
                  pr &&
                  pr.captions &&
                  pr.captions.playerCaptionsTracklistRenderer &&
                  Array.isArray(pr.captions.playerCaptionsTracklistRenderer.captionTracks)
                    ? pr.captions.playerCaptionsTracklistRenderer.captionTracks
                    : [];
                for (let ci = 0; ci < caps.length; ci++) pushCap(caps[ci]);
                if (!captionTracks.length && typeof player.getAudioTrack === 'function') {
                  try {
                    const aud = player.getAudioTrack();
                    const audCaps = aud && Array.isArray(aud.captionTracks) ? aud.captionTracks : [];
                    for (let ci = 0; ci < audCaps.length; ci++) pushCap(audCaps[ci]);
                  } catch (_e2) {}
                }
              }
            }
          } catch (_e) {}
        }
      } catch (_e) {}

      return {
        mediaSession,
        videoData,
        playerState,
        currentTime,
        duration,
        volume,
        muted,
        isAd,
        streamGoogId,
        streamAudioClens,
        captionTracks,
        musicVideoType,
        isLive,
      };
    }

    let lastPublishedSig = '';

    function publishSnapshot(overrideMeta, force = false) {
      try {
        const payload = readMetadataSnapshot(overrideMeta);
        const title = (payload.mediaSession && payload.mediaSession.title) || (payload.videoData && payload.videoData.title) || '';
        const artist = (payload.mediaSession && payload.mediaSession.artist) || (payload.videoData && payload.videoData.author) || '';
        const vid = (payload.videoData && payload.videoData.video_id) || '';
        const secBucket = Number.isFinite(payload.currentTime) ? Math.floor(payload.currentTime / 2) : -1;
        const sig = title + '|' + artist + '|' + vid + '|' + payload.playerState + '|' + payload.volume + '|' + payload.muted + '|' + payload.isAd + '|' + (payload.streamGoogId || '') + '|' + secBucket;

        if (!force && payload.playerState !== 1 && sig === lastPublishedSig) {
          return;
        }
        lastPublishedSig = sig;
        window.postMessage(
          {
            source: 'wired-music-track-bridge',
            payload,
          },
          '*'
        );
      } catch (_e) {}
    }

    try {
      if (typeof MediaSession !== 'undefined' && MediaSession.prototype) {
        const metaDesc = Object.getOwnPropertyDescriptor(
          MediaSession.prototype,
          'metadata'
        );
        if (metaDesc && typeof metaDesc.set === 'function' && metaDesc.configurable) {
          Object.defineProperty(MediaSession.prototype, 'metadata', {
            configurable: true,
            enumerable: metaDesc.enumerable,
            get: metaDesc.get,
            set(nextMeta) {
              const res = metaDesc.set.call(this, nextMeta);
              publishSnapshot(nextMeta, true);
              return res;
            },
          });
        }
      }
    } catch (_err) {}

    window.addEventListener('wm-request-track-sync', () => {
      publishSnapshot(undefined, true);
    });

    window.addEventListener('message', (event) => {
      if (
        event.source === window &&
        event.data &&
        event.data.source === 'wired-music-player-cmd'
      ) {
        const action = event.data.action;
        const player =
          document.getElementById('movie_player') ||
          document.querySelector('.html5-video-player');
        const video = document.querySelector('video');

        try {
          if (action === 'seek') {
            const sec = Number(event.data.seconds);
            if (!Number.isFinite(sec) || sec < 0) return;
            if (player && typeof player.seekTo === 'function') {
              player.seekTo(sec, true);
            } else if (video) {
              video.currentTime = sec;
            }
            publishSnapshot(undefined, true);
          } else if (action === 'volume') {
            const vol = Math.max(0, Math.min(100, Math.round(Number(event.data.volume))));
            if (!Number.isFinite(vol)) return;
            if (player && typeof player.setVolume === 'function') {
              player.setVolume(vol);
              if (vol > 0 && typeof player.isMuted === 'function' && player.isMuted() && typeof player.unMute === 'function') {
                player.unMute();
              }
            }
            if (video) {
              video.volume = vol / 100;
              if (vol > 0) video.muted = false;
            }
            publishSnapshot(undefined, true);
          } else if (action === 'toggle-mute') {
            if (player && typeof player.isMuted === 'function') {
              if (player.isMuted()) {
                if (typeof player.unMute === 'function') player.unMute();
              } else if (typeof player.mute === 'function') {
                player.mute();
              }
            } else if (video) {
              video.muted = !video.muted;
            }
            publishSnapshot(undefined, true);
          } else if (action === 'pause-local') {
            if (player && typeof player.pauseVideo === 'function') {
              player.pauseVideo();
            }
            if (video && !video.paused && typeof video.pause === 'function') {
              video.pause();
            }
            publishSnapshot(undefined, true);
          } else if (action === 'play-local') {
            if (player && typeof player.playVideo === 'function') {
              player.playVideo();
            }
            if (video && video.paused && typeof video.play === 'function') {
              video.play().catch(() => {});
            }
            publishSnapshot(undefined, true);
          }
        } catch (_e) {}
      } else if (
        event.source === window &&
        event.data &&
        event.data.source === 'wired-music-queue-req'
      ) {
        const items = [];
        try {
          const queueRoot =
            document.querySelector('ytmusic-player-queue #contents') ||
            document.querySelector('ytmusic-player-queue');
          const readRunsText = (obj) => {
            if (!obj) return '';
            if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
            if (Array.isArray(obj.runs)) {
              return obj.runs.map((r) => (r && r.text) || '').join('').trim();
            }
            return '';
          };
          if (queueRoot) {
            const rows = Array.from(queueRoot.querySelectorAll('ytmusic-player-queue-item')).slice(0, 60);
            for (let index = 0; index < rows.length; index++) {
              const row = rows[index];
              let d = row.data || (row.__data && row.__data.data) || null;
              if (d && d.playlistPanelVideoRenderer) d = d.playlistPanelVideoRenderer;
              if (d && d.primaryRenderer && d.primaryRenderer.playlistPanelVideoRenderer) {
                d = d.primaryRenderer.playlistPanelVideoRenderer;
              }
              const titleEl = row.querySelector('.song-title, yt-formatted-string.song-title');
              const bylineEl = row.querySelector('.byline, yt-formatted-string.byline');
              const durEl = row.querySelector('.duration, yt-formatted-string.duration');
              const title =
                (titleEl && titleEl.textContent ? titleEl.textContent.trim() : '') ||
                readRunsText(d && d.title);
              const artist =
                (bylineEl && bylineEl.textContent ? bylineEl.textContent.trim() : '') ||
                readRunsText(d && (d.shortBylineText || d.longBylineText));
              const duration =
                (durEl && durEl.textContent ? durEl.textContent.trim() : '') ||
                readRunsText(d && d.lengthText);

              let thumbnail = '';
              const imgEl = row.querySelector('img');
              const rawImgSrc =
                (imgEl && typeof imgEl.src === 'string' && imgEl.src) ||
                (imgEl && imgEl.getAttribute && imgEl.getAttribute('src')) ||
                '';
              if (rawImgSrc && (rawImgSrc.startsWith('https://') || rawImgSrc.startsWith('//'))) {
                thumbnail = rawImgSrc.startsWith('//') ? 'https:' + rawImgSrc : rawImgSrc;
              }

              if (!thumbnail && d && d.thumbnail && Array.isArray(d.thumbnail.thumbnails) && d.thumbnail.thumbnails.length > 0) {
                for (let ti = d.thumbnail.thumbnails.length - 1; ti >= 0; ti--) {
                  const u = d.thumbnail.thumbnails[ti] && d.thumbnail.thumbnails[ti].url;
                  if (typeof u === 'string' && (u.startsWith('https://') || u.startsWith('//'))) {
                    thumbnail = u.startsWith('//') ? 'https:' + u : u;
                    break;
                  }
                }
              }

              if (!thumbnail) {
                let vid =
                  (d && (d.videoId || (d.navigationEndpoint && d.navigationEndpoint.watchEndpoint && d.navigationEndpoint.watchEndpoint.videoId))) ||
                  '';
                if (!vid) {
                  const link = row.querySelector('a[href*="watch?v="]');
                  if (link && link.href) {
                    const m = link.href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
                    if (m) vid = m[1];
                  }
                }
                if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
                  thumbnail = 'https://i.ytimg.com/vi/' + vid + '/mqdefault.jpg';
                }
              }

              if (thumbnail) {
                thumbnail = thumbnail.replace(/w\\d+-h\\d+/g, 'w120-h120');
              }

              items.push({
                index,
                title,
                artist,
                duration,
                thumbnail,
                selected: row.hasAttribute('selected') || Boolean(d && d.selected),
              });
            }
          }
        } catch (_e) {}
        window.postMessage(
          {
            source: 'wired-music-queue-res',
            reqId: event.data.reqId,
            items,
          },
          '*'
        );
      } else if (
        event.source === window &&
        event.data &&
        event.data.source === 'wired-music-cast-sync-cmd'
      ) {
        setCastPlaybackSyncEnabled(Boolean(event.data.enabled));
      }
    });

    let castSyncEnabled = false;
    let castSyncVideo = null;
    let castSyncAttachTimer = null;
    let castPauseTimer = null;
    let castSeekTimer = null;
    let castVolTimer = null;
    let castHandlers = null;

    function cancelPendingCastPause() {
      if (castPauseTimer) {
        clearTimeout(castPauseTimer);
        castPauseTimer = null;
      }
    }

    function detachCastSync() {
      cancelPendingCastPause();
      if (castSeekTimer) {
        clearTimeout(castSeekTimer);
        castSeekTimer = null;
      }
      if (castVolTimer) {
        clearTimeout(castVolTimer);
        castVolTimer = null;
      }
      if (castSyncVideo && castHandlers) {
        try {
          castSyncVideo.removeEventListener('play', castHandlers.onPlay);
          castSyncVideo.removeEventListener('pause', castHandlers.onPause);
          castSyncVideo.removeEventListener('seeked', castHandlers.onSeeked);
          castSyncVideo.removeEventListener('volumechange', castHandlers.onVolume);
          castSyncVideo.removeEventListener('loadstart', castHandlers.onLoadStart);
          castSyncVideo.removeEventListener('emptied', castHandlers.onEmptied);
        } catch (_e) {}
      }
      castSyncVideo = null;
      castHandlers = null;
    }

    function attachCastSyncVideo() {
      const video = document.querySelector('video');
      if (!video) return false;
      if (castSyncVideo === video && castHandlers) return true;
      if (castSyncVideo && castSyncVideo !== video) {
        detachCastSync();
      }
      const onPlay = () => {
        cancelPendingCastPause();
        if (!castSyncEnabled) return;
        window.postMessage(
          {
            source: 'wired-music-cast-event',
            type: 'play',
            currentTime: Number(video.currentTime) || 0,
          },
          '*'
        );
      };
      const onPause = () => {
        if (!castSyncEnabled || video.ended) return;
        cancelPendingCastPause();
        castPauseTimer = setTimeout(() => {
          castPauseTimer = null;
          if (!castSyncEnabled || !video || !video.paused || video.ended) return;
          if (video.readyState < 2) return;
          try {
            const p =
              document.getElementById('movie_player') ||
              document.querySelector('.html5-video-player');
            if (p && typeof p.getPlayerState === 'function') {
              const st = p.getPlayerState();
              // Only forward a pause when player is genuinely in PAUSED (2) state,
              // not BUFFERING (3), UNSTARTED (-1), CUED (5), or PLAYING (1) during track swaps.
              if (st !== 2) return;
            }
          } catch (_e) {}
          window.postMessage(
            {
              source: 'wired-music-cast-event',
              type: 'pause',
              currentTime: Number(video.currentTime) || 0,
            },
            '*'
          );
        }, 180);
      };
      const onLoadStart = () => {
        cancelPendingCastPause();
      };
      const onEmptied = () => {
        cancelPendingCastPause();
      };
      const onSeeked = () => {
        if (!castSyncEnabled) return;
        if (castSeekTimer) clearTimeout(castSeekTimer);
        castSeekTimer = setTimeout(() => {
          if (!castSyncEnabled) return;
          window.postMessage(
            {
              source: 'wired-music-cast-event',
              type: 'seek',
              currentTime: Number(video.currentTime) || 0,
            },
            '*'
          );
        }, 120);
      };
      const onVolume = () => {
        if (!castSyncEnabled) return;
        if (castVolTimer) clearTimeout(castVolTimer);
        castVolTimer = setTimeout(() => {
          if (!castSyncEnabled) return;
          window.postMessage(
            {
              source: 'wired-music-cast-event',
              type: 'volume',
              volume: Math.round((Number(video.volume) || 0) * 100),
              muted: Boolean(video.muted),
            },
            '*'
          );
        }, 80);
      };

      video.addEventListener('play', onPlay);
      video.addEventListener('pause', onPause);
      video.addEventListener('seeked', onSeeked);
      video.addEventListener('volumechange', onVolume);
      video.addEventListener('loadstart', onLoadStart);
      video.addEventListener('emptied', onEmptied);
      castSyncVideo = video;
      castHandlers = { onPlay, onPause, onSeeked, onVolume, onLoadStart, onEmptied };
      return true;
    }

    function setCastPlaybackSyncEnabled(enabled) {
      if (enabled) {
        castSyncEnabled = true;
        attachCastSyncVideo();
        if (!castSyncAttachTimer) {
          castSyncAttachTimer = setInterval(() => {
            if (castSyncEnabled) attachCastSyncVideo();
          }, 1000);
        }
      } else {
        castSyncEnabled = false;
        if (castSyncAttachTimer) {
          clearInterval(castSyncAttachTimer);
          castSyncAttachTimer = null;
        }
        detachCastSync();
      }
    }

    setInterval(() => {
      publishSnapshot(undefined, false);
    }, 3000);
  })();`;
}

module.exports = {
  DEFAULT_CLIENT_ID,
  WIRED_MUSIC_LAUNCH_BASE,
  DiscordRpcManager,
  clampRpcText,
  buildWiredMusicLaunchUrl,
  getMainWorldTrackBridgeScript,
};
