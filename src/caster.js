const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');

const YOUTUBE_CAST_APP_ID = '233637DE';
const YOUTUBE_MUSIC_CAST_APP_ID = '2DB7CC49';
const DEFAULT_MEDIA_RECEIVER_APP_ID = 'CC1AD845';
const NS_CONNECTION = 'urn:x-cast:com.google.cast.tp.connection';
const NS_HEARTBEAT = 'urn:x-cast:com.google.cast.tp.heartbeat';
const NS_RECEIVER = 'urn:x-cast:com.google.cast.receiver';
const NS_MEDIA = 'urn:x-cast:com.google.cast.media';
const NS_YOUTUBE_MDX = 'urn:x-cast:com.google.youtube.mdx';
const LOUNGE_BASE = 'https://www.youtube.com/api/lounge';
const LOUNGE_MUSIC_BASE = 'https://music.youtube.com/api/lounge';

const YOUTUBE_PLAYER_ENDPOINTS = 'https://music.youtube.com/youtubei/v1/player?prettyPrint=false';
const AUDIO_STREAM_ITAGS = new Set(['140', '139', '141', '251', '250', '249', '599', '600']);
const STRIP_PLAYBACK_PARAMS = ['range', 'rn', 'rbuf', 'ump', 'srfvp', 'alr', 'rbu', 'rb', 'sabr'];

function sanitizeCapturedPlaybackUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch (_e) {
    return null;
  }
  const mime = (parsed.searchParams.get('mime') || '').toLowerCase().split(';')[0].trim();
  const itag = (parsed.searchParams.get('itag') || '').trim();
  if (!mime.startsWith('audio/') && !AUDIO_STREAM_ITAGS.has(itag)) {
    return null;
  }
  for (const param of STRIP_PLAYBACK_PARAMS) {
    parsed.searchParams.delete(param);
  }
  const fallbackType =
    itag === '140' || itag === '139' || itag === '141' || itag === '599'
      ? 'audio/mp4'
      : 'audio/webm';
  return {
    url: parsed.toString(),
    googId: (parsed.searchParams.get('id') || '').trim(),
    itag,
    contentType: mime || fallbackType,
    contentLength: Number(parsed.searchParams.get('clen')) || 0,
    durationSec: Number(parsed.searchParams.get('dur')) || 0,
  };
}
const INNERTUBE_CLIENTS = [
  {
    name: 'ANDROID_VR',
    userAgent:
      'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    context: {
      client: {
        clientName: 'ANDROID_VR',
        clientVersion: '1.60.19',
        androidSdkVersion: 32,
        hl: 'en',
        gl: 'US',
      },
    },
  },
  {
    name: 'IOS',
    userAgent:
      'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
    context: {
      client: {
        clientName: 'IOS',
        clientVersion: '20.10.4',
        deviceMake: 'Apple',
        deviceModel: 'iPhone16,2',
        osName: 'iPhone',
        osVersion: '18.3.2.22D82',
        hl: 'en',
        gl: 'US',
      },
    },
  },
];

function httpPostJson(url, bodyObj, extraHeaders = {}, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(bodyObj || {});
    const parsed = new URL(url);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        timeout: timeoutMs,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...extraHeaders,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('YouTube Music API request timed out'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function resolveDirectAudioStream(videoId) {
  const id = typeof videoId === 'string' ? videoId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    throw new Error('Invalid video ID for Cast playback');
  }

  let lastReason = '';
  for (const client of INNERTUBE_CLIENTS) {
    try {
      const res = await httpPostJson(
        YOUTUBE_PLAYER_ENDPOINTS,
        { context: client.context, videoId: id },
        { 'User-Agent': client.userAgent }
      );
      if (res.statusCode < 200 || res.statusCode >= 300) {
        lastReason = `HTTP ${res.statusCode}`;
        continue;
      }
      const data = JSON.parse(res.body || '{}');
      const status = data && data.playabilityStatus && data.playabilityStatus.status;
      if (status && status !== 'OK') {
        lastReason =
          (data.playabilityStatus && data.playabilityStatus.reason) || status;
      }
      const formats = Array.isArray(
        data && data.streamingData && data.streamingData.adaptiveFormats
      )
        ? data.streamingData.adaptiveFormats
        : [];
      const chosen =
        formats.find((f) => f && f.itag === 140 && typeof f.url === 'string' && f.url) ||
        formats.find(
          (f) =>
            f &&
            typeof f.mimeType === 'string' &&
            f.mimeType.startsWith('audio/mp4') &&
            typeof f.url === 'string' &&
            f.url
        ) ||
        formats.find((f) => f && f.itag === 251 && typeof f.url === 'string' && f.url) ||
        formats.find(
          (f) =>
            f &&
            typeof f.mimeType === 'string' &&
            f.mimeType.startsWith('audio/') &&
            typeof f.url === 'string' &&
            f.url
        );
      if (chosen) {
        const videoDetails = (data && data.videoDetails) || {};
        const durationSec =
          (Number(chosen.approxDurationMs) || 0) / 1000 ||
          Number(videoDetails.lengthSeconds) ||
          0;
        return {
          videoId: id,
          url: chosen.url,
          contentType: (chosen.mimeType || 'audio/mp4').split(';')[0].trim(),
          userAgent: client.userAgent,
          contentLength: Number(chosen.contentLength) || 0,
          durationSec,
        };
      }
    } catch (err) {
      lastReason = (err && err.message) || 'stream lookup failed';
    }
  }

  throw new Error(
    `Could not load playable Cast audio stream${lastReason ? ` (${lastReason})` : ''}`
  );
}

function getLocalIpForTarget(targetIp) {
  const prefix =
    typeof targetIp === 'string' && /^\d+\.\d+\.\d+\.\d+$/.test(targetIp)
      ? `${targetIp.split('.').slice(0, 3).join('.')}.`
      : '';
  let fallback = '';
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const info of list || []) {
      if (!info || info.family !== 'IPv4' || info.internal || !info.address) continue;
      if (prefix && info.address.startsWith(prefix)) {
        return info.address;
      }
      if (!fallback) {
        fallback = info.address;
      }
    }
  }
  return fallback;
}

function getLoungeConfigForApp(appId) {
  if (appId === YOUTUBE_MUSIC_CAST_APP_ID) {
    return {
      baseUrl: LOUNGE_MUSIC_BASE,
      fallbackBaseUrl: LOUNGE_BASE,
      app: 'youtube-music',
      fallbackApp: 'youtube-desktop',
      theme: 'm',
      fallbackTheme: 'cl',
      capabilities: 'que,mus',
      fallbackCapabilities: 'que,dsd',
      origin: 'https://music.youtube.com',
      fallbackOrigin: 'https://www.youtube.com',
      audioOnly: true,
    };
  }
  return {
    baseUrl: LOUNGE_BASE,
    fallbackBaseUrl: LOUNGE_MUSIC_BASE,
    app: 'youtube-desktop',
    fallbackApp: 'youtube-music',
    theme: 'cl',
    fallbackTheme: 'm',
    capabilities: 'que,dsd',
    fallbackCapabilities: 'que,mus',
    origin: 'https://www.youtube.com',
    fallbackOrigin: 'https://music.youtube.com',
    audioOnly: false,
  };
}

function redactIpAddresses(msg) {
  if (typeof msg !== 'string') return '';
  return msg.replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, 'device');
}

function parseLoungeBindResponse(rawText) {
  let sid = '';
  let gsessionid = '';
  let disconnectedReason = '';
  let hasLoungeStatus = false;
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { sid, gsessionid, disconnectedReason, hasLoungeStatus };
  }

  const scanArray = (node) => {
    if (!Array.isArray(node)) return;
    if (node.length >= 2 && node[0] === 'c' && typeof node[1] === 'string' && !sid) {
      sid = node[1];
      return;
    }
    if (node.length >= 2 && node[0] === 'S' && typeof node[1] === 'string' && !gsessionid) {
      gsessionid = node[1];
      return;
    }
    if (node[0] === 'loungeScreenDisconnected') {
      const info = node[1] && typeof node[1] === 'object' ? node[1] : null;
      disconnectedReason = (info && typeof info.reason === 'string' && info.reason) || 'disconnected';
      return;
    }
    if (node[0] === 'loungeStatus') {
      hasLoungeStatus = true;
      return;
    }
    for (const item of node) {
      if (Array.isArray(item)) {
        scanArray(item);
      }
    }
  };

  // YouTube Lounge responses consist of length-prefixed JSON array chunks,
  // or a single outer JSON array. Scan every chunk so terminal disconnect
  // events like loungeScreenDisconnected are never missed.
  try {
    const parsed = JSON.parse(rawText);
    scanArray(parsed);
    return { sid, gsessionid, disconnectedReason, hasLoungeStatus };
  } catch (_e) {}

  let idx = 0;
  while (idx < rawText.length) {
    const start = rawText.indexOf('[', idx);
    if (start === -1) break;
    let depth = 0;
    let inStr = false;
    let escaped = false;
    let end = -1;
    for (let i = start; i < rawText.length; i += 1) {
      const ch = rawText[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inStr) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inStr = !inStr;
        continue;
      }
      if (inStr) continue;
      if (ch === '[') depth += 1;
      else if (ch === ']') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break;
    const slice = rawText.slice(start, end + 1);
    try {
      const chunk = JSON.parse(slice);
      scanArray(chunk);
    } catch (_err) {}
    idx = end + 1;
  }

  return { sid, gsessionid, disconnectedReason, hasLoungeStatus };
}

async function computeSapisidAuthHeader(electronSession, origin) {
  try {
    if (
      !electronSession ||
      !electronSession.cookies ||
      typeof electronSession.cookies.get !== 'function'
    ) {
      return '';
    }
    const cookies = await electronSession.cookies.get({ url: origin });
    if (!Array.isArray(cookies) || cookies.length === 0) return '';
    const cookie =
      cookies.find((c) => c && c.name === 'SAPISID' && c.value) ||
      cookies.find((c) => c && c.name === '__Secure-3PAPISID' && c.value);
    if (!cookie || !cookie.value) return '';
    const ts = Math.floor(Date.now() / 1000);
    const digest = crypto
      .createHash('sha1')
      .update(`${ts} ${cookie.value} ${origin}`)
      .digest('hex');
    return `SAPISIDHASH ${ts}_${digest}`;
  } catch (_e) {
    return '';
  }
}

async function httpPostForm(
  url,
  paramsObj = {},
  extraHeaders = {},
  timeoutMs = 10000,
  electronSession = null
) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(paramsObj)) {
    if (v !== undefined && v !== null) {
      body.append(k, String(v));
    }
  }
  const payload = body.toString();
  const parsed = new URL(url);
  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
    'User-Agent': 'WiredMusic/3.1',
    Origin: parsed.origin,
    ...extraHeaders,
  };

  if (electronSession && typeof electronSession.fetch === 'function') {
    const fetchHeaders = { ...headers };
    const authOrigin = fetchHeaders.Origin || parsed.origin;
    const sapisidAuth = await computeSapisidAuthHeader(electronSession, authOrigin);
    if (sapisidAuth) {
      fetchHeaders.Authorization = sapisidAuth;
      fetchHeaders['X-Origin'] = authOrigin;
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;
    try {
      const res = await electronSession.fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: fetchHeaders,
        body: payload,
        signal: controller ? controller.signal : undefined,
      });
      const responseText = await res.text();
      if (res.status >= 200 && res.status < 300) {
        return {
          statusCode: res.status || 0,
          body: responseText,
        };
      }
      if (res.status !== 400 && res.status !== 401 && res.status !== 403) {
        return {
          statusCode: res.status || 0,
          body: responseText,
        };
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('YouTube Lounge request timed out');
      }
      // Fall through to plain https.request when authenticated fetch fails
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        timeout: timeoutMs,
        headers: {
          ...headers,
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('YouTube Lounge request timed out'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

class WiredCastManager {
  constructor({ onStateChange } = {}) {
    this.onStateChange = typeof onStateChange === 'function' ? onStateChange : () => {};
    this.bonjour = null;
    this.browser = null;
    this.scanTimer = null;
    this.devices = new Map();
    this.scanning = false;

    this.state = 'idle'; // 'idle' | 'connecting' | 'connected' | 'error'
    this.activeDevice = null;
    this.currentTrack = null;
    this.isPlaying = false;
    this.volume = 60;
    this.muted = false;
    this.lastError = '';

    this.castClient = null;
    this.heartbeatTimer = null;
    this.receiverChannel = null;
    this.mediaChannel = null;
    this.mediaSessionId = null;
    this.transportId = '';
    this.sessionId = '';
    this.launchedAppId = '';
    this.electronSession = null;
    this.clientId =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `wired-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    this.reqId = 1;
    this.lounge = null;

    this.proxyServer = null;
    this.proxyPort = 0;
    this.proxyToken = '';
    this.proxyHitCount = 0;
    this.lastProxyStatus = 0;
    this.resolvedTracks = new Map();
    this.capturedByGoogId = new Map();
    this.capturedByClen = new Map();
    this.capturedByVideoId = new Map();
    this.trackHintsByVideoId = new Map();
    this.recentCaptures = [];
    this.captureWaiters = new Set();
    this.loadSeq = 0;
    this.lastTrackLoadAt = 0;
    this.isLoadingTrack = false;
    this.desiredPlaying = true;
    this.lastReceiverPlayerState = '';
    this.volumeControlType = 'master';
  }

  setSession(ses) {
    this.electronSession = ses || null;
    if (ses && ses.webRequest && typeof ses.webRequest.onSendHeaders === 'function') {
      ses.__wiredCastManagerRef = this;
      if (!ses.__wiredCastCaptureRegistered) {
        ses.__wiredCastCaptureRegistered = true;
        ses.webRequest.onSendHeaders(
          { urls: ['https://*.googlevideo.com/videoplayback*'] },
          (details) => {
            const mgr = ses.__wiredCastManagerRef;
            if (!mgr || !details || !details.url) return;
            const headers = details.requestHeaders || {};
            const ua = headers['User-Agent'] || headers['user-agent'] || '';
            mgr.recordCapturedAudioUrl(details.url, ua);
          }
        );
      }
    }
  }

  getLoungeConfig() {
    return getLoungeConfigForApp(this.launchedAppId);
  }

  nextReqId() {
    this.reqId += 1;
    return this.reqId;
  }

  getState() {
    return {
      state: this.state,
      scanning: this.scanning,
      devices: Array.from(this.devices.values()).map((d) => ({
        id: d.id,
        name: d.name,
        model: d.model,
      })),
      activeDevice: this.activeDevice
        ? {
            id: this.activeDevice.id,
            name: this.activeDevice.name,
            model: this.activeDevice.model,
            type: this.activeDevice.type,
          }
        : null,
      currentTrack: this.currentTrack ? { ...this.currentTrack } : null,
      isPlaying: this.isPlaying,
      volume: this.volume,
      muted: this.muted,
      lastError: this.lastError,
    };
  }

  emitState() {
    this.onStateChange(this.getState());
  }

  startScan(durationMs = 8000) {
    try {
      this.stopScan();
      if (!this.bonjour) {
        const { Bonjour } = require('bonjour-service');
        this.bonjour = new Bonjour();
      }
      this.scanning = true;
      this.lastError = '';
      this.emitState();

      this.browser = this.bonjour.find({ type: 'googlecast' }, (service) => {
        if (!service) return;
        const txt = service.txt || {};
        const addresses = Array.isArray(service.addresses) ? service.addresses : [];
        const ipv4 =
          addresses.find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a)) ||
          (service.referer && /^\d+\.\d+\.\d+\.\d+$/.test(service.referer.address || '')
            ? service.referer.address
            : '') ||
          service.host;
        if (!ipv4) return;

        const port = Number(service.port) || 8009;
        const id = String(txt.id || `${ipv4}:${port}`);
        const name = String(txt.fn || service.name || 'Cast Device').trim();
        const model = String(txt.md || 'Chromecast').trim();

        this.devices.set(id, {
          id,
          name,
          model,
          host: ipv4,
          port,
        });
        this.emitState();
      });

      this.scanTimer = setTimeout(() => {
        this.scanTimer = null;
        if (this.browser && typeof this.browser.stop === 'function') {
          try {
            this.browser.stop();
          } catch (_e) {}
        }
        this.browser = null;
        this.scanning = false;
        this.emitState();
      }, durationMs);
      if (typeof this.scanTimer.unref === 'function') {
        this.scanTimer.unref();
      }
    } catch (err) {
      this.scanning = false;
      this.lastError = redactIpAddresses(
        (err && err.message) || 'Failed to scan for Cast devices'
      );
      this.emitState();
    }
    return this.getState();
  }

  stopScan() {
    if (this.scanTimer) {
      clearTimeout(this.scanTimer);
      this.scanTimer = null;
    }
    if (this.browser && typeof this.browser.stop === 'function') {
      try {
        this.browser.stop();
      } catch (_e) {}
    }
    this.browser = null;
    this.scanning = false;
  }

  cleanupTransport() {
    this.stopProxyServer();
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.castClient) {
      try {
        this.castClient.removeAllListeners();
        this.castClient.close();
      } catch (_e) {}
    }
    this.castClient = null;
    this.receiverChannel = null;
    this.mediaChannel = null;
    this.mediaSessionId = null;
    this.transportId = '';
    this.sessionId = '';
    this.isLoadingTrack = false;
    this.lastReceiverPlayerState = '';
  }

  notifyCaptureWaiters() {
    if (!this.captureWaiters || this.captureWaiters.size === 0) return;
    for (const cb of Array.from(this.captureWaiters)) {
      try {
        cb();
      } catch (_e) {}
    }
  }

  recordCapturedAudioUrl(rawUrl, userAgent = '') {
    const parsed = sanitizeCapturedPlaybackUrl(rawUrl);
    if (!parsed) return null;
    const entry = {
      ...parsed,
      userAgent: typeof userAgent === 'string' ? userAgent : '',
      capturedAt: Date.now(),
      fromSession: true,
    };

    if (entry.googId) {
      this.capturedByGoogId.set(entry.googId, entry);
      while (this.capturedByGoogId.size > 30) {
        const oldestKey = this.capturedByGoogId.keys().next().value;
        if (!oldestKey) break;
        this.capturedByGoogId.delete(oldestKey);
      }
    }
    if (entry.contentLength > 0) {
      this.capturedByClen.set(entry.contentLength, entry);
      while (this.capturedByClen.size > 40) {
        const oldestKey = this.capturedByClen.keys().next().value;
        if (!oldestKey) break;
        this.capturedByClen.delete(oldestKey);
      }
    }

    if (entry.googId) {
      this.recentCaptures = this.recentCaptures.filter((c) => c && c.googId !== entry.googId);
    }
    this.recentCaptures.unshift(entry);
    if (this.recentCaptures.length > 25) {
      this.recentCaptures.length = 25;
    }

    for (const [vid, hint] of this.trackHintsByVideoId.entries()) {
      if (!hint) continue;
      const matchesGoogId = Boolean(hint.streamGoogId && entry.googId && hint.streamGoogId === entry.googId);
      const matchesClen = Boolean(
        entry.contentLength > 0 &&
          Array.isArray(hint.streamAudioClens) &&
          hint.streamAudioClens.includes(entry.contentLength)
      );
      if (matchesGoogId || matchesClen) {
        this.capturedByVideoId.set(vid, { ...entry, videoId: vid });
        while (this.capturedByVideoId.size > 30) {
          const oldestKey = this.capturedByVideoId.keys().next().value;
          if (!oldestKey) break;
          this.capturedByVideoId.delete(oldestKey);
        }
      }
    }

    this.notifyCaptureWaiters();
    return entry;
  }

  updateTrackStreamHints(track) {
    if (!track || typeof track.videoId !== 'string') return;
    const id = track.videoId.trim();
    if (!id) return;

    const prev = this.trackHintsByVideoId.get(id) || {};
    const streamGoogId =
      typeof track.streamGoogId === 'string' && track.streamGoogId.trim()
        ? track.streamGoogId.trim()
        : prev.streamGoogId || '';
    const rawClens = Array.isArray(track.streamAudioClens)
      ? track.streamAudioClens.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : [];
    const streamAudioClens =
      rawClens.length > 0 ? Array.from(new Set(rawClens)) : prev.streamAudioClens || [];
    const duration =
      Number.isFinite(Number(track.duration)) && Number(track.duration) > 0
        ? Number(track.duration)
        : prev.duration || 0;

    this.trackHintsByVideoId.set(id, {
      streamGoogId,
      streamAudioClens,
      duration,
      updatedAt: Date.now(),
    });
    while (this.trackHintsByVideoId.size > 30) {
      const oldestKey = this.trackHintsByVideoId.keys().next().value;
      if (!oldestKey) break;
      this.trackHintsByVideoId.delete(oldestKey);
    }

    let matched = streamGoogId ? this.capturedByGoogId.get(streamGoogId) : null;
    if (!matched) {
      for (const c of streamAudioClens) {
        const cand = this.capturedByClen.get(c);
        if (cand) {
          matched = cand;
          break;
        }
      }
    }
    if (matched) {
      this.capturedByVideoId.set(id, { ...matched, videoId: id });
      while (this.capturedByVideoId.size > 30) {
        const oldestKey = this.capturedByVideoId.keys().next().value;
        if (!oldestKey) break;
        this.capturedByVideoId.delete(oldestKey);
      }
    }

    this.notifyCaptureWaiters();
  }

  findCapturedStream(videoId, track = null) {
    const id = typeof videoId === 'string' ? videoId.trim() : '';
    if (!id) return null;
    const now = Date.now();
    const maxAgeMs = 30 * 60 * 1000;
    const isFresh = (e) => Boolean(e && now - (e.capturedAt || 0) < maxAgeMs);

    const storedHint = this.trackHintsByVideoId.get(id) || {};
    const streamGoogId =
      (track && typeof track.streamGoogId === 'string' && track.streamGoogId.trim()) ||
      storedHint.streamGoogId ||
      '';
    const trackClens =
      track && Array.isArray(track.streamAudioClens)
        ? track.streamAudioClens.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
        : [];
    const clens = trackClens.length > 0 ? trackClens : storedHint.streamAudioClens || [];

    if (streamGoogId) {
      const hit = this.capturedByGoogId.get(streamGoogId);
      if (isFresh(hit)) {
        return { ...hit, videoId: id };
      }
    }

    for (const clen of clens) {
      const hit = this.capturedByClen.get(clen);
      if (isFresh(hit)) {
        return { ...hit, videoId: id };
      }
    }

    const byVid = this.capturedByVideoId.get(id);
    if (isFresh(byVid)) {
      return { ...byVid, videoId: id };
    }

    if (!streamGoogId && clens.length === 0) {
      const trackDur =
        (track && Number.isFinite(Number(track.duration)) && Number(track.duration) > 0
          ? Number(track.duration)
          : storedHint.duration) || 0;
      if (trackDur > 10) {
        const recentMatch = this.recentCaptures.find(
          (e) =>
            isFresh(e) &&
            now - (e.capturedAt || 0) <= 15000 &&
            e.durationSec > 0 &&
            Math.abs(e.durationSec - trackDur) <= 2.5
        );
        if (recentMatch) {
          return { ...recentMatch, videoId: id };
        }
      }
    }

    return null;
  }

  waitForCapturedStream(videoId, track = null, timeoutMs = 4500) {
    const immediate = this.findCapturedStream(videoId, track);
    if (immediate) return Promise.resolve(immediate);

    return new Promise((resolve) => {
      let settled = false;
      const done = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.captureWaiters.delete(onUpdate);
        resolve(result || null);
      };

      const onUpdate = () => {
        const hit = this.findCapturedStream(videoId, track);
        if (hit) done(hit);
      };

      const timer = setTimeout(() => {
        done(this.findCapturedStream(videoId, track));
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();

      this.captureWaiters.add(onUpdate);
    });
  }

  async getResolvedTrack(videoId, track = null) {
    const id = typeof videoId === 'string' ? videoId.trim() : '';
    const capturedNow = this.findCapturedStream(id, track);
    if (capturedNow) {
      const entry = { ...capturedNow, resolvedAt: Date.now() };
      this.resolvedTracks.set(id, entry);
      while (this.resolvedTracks.size > 10) {
        const oldestKey = this.resolvedTracks.keys().next().value;
        if (!oldestKey) break;
        this.resolvedTracks.delete(oldestKey);
      }
      return entry;
    }

    const cached = this.resolvedTracks.get(id);
    if (
      cached &&
      Date.now() - cached.resolvedAt < 20 * 60 * 1000 &&
      (cached.fromSession || !this.electronSession)
    ) {
      return cached;
    }

    if (this.electronSession) {
      const awaited = await this.waitForCapturedStream(id, track, 4500);
      if (awaited) {
        const entry = { ...awaited, resolvedAt: Date.now() };
        this.resolvedTracks.set(id, entry);
        while (this.resolvedTracks.size > 10) {
          const oldestKey = this.resolvedTracks.keys().next().value;
          if (!oldestKey) break;
          this.resolvedTracks.delete(oldestKey);
        }
        return entry;
      }
    }

    const resolved = await resolveDirectAudioStream(id);
    const entry = { ...resolved, fromSession: false, resolvedAt: Date.now() };
    this.resolvedTracks.set(id, entry);
    while (this.resolvedTracks.size > 10) {
      const oldestKey = this.resolvedTracks.keys().next().value;
      if (!oldestKey) break;
      this.resolvedTracks.delete(oldestKey);
    }
    return entry;
  }

  async startProxyServer() {
    this.stopProxyServer();
    this.proxyToken = crypto.randomBytes(12).toString('hex');
    this.proxyHitCount = 0;
    this.lastProxyStatus = 0;
    const prefix = `/track/${this.proxyToken}/`;

    const server = http.createServer(async (req, res) => {
      if (req.socket && typeof req.socket.setNoDelay === 'function') {
        req.socket.setNoDelay(true);
      }
      const reqPath = String(req.url || '').split('?')[0];
      if ((req.method !== 'GET' && req.method !== 'HEAD') || !reqPath.startsWith(prefix)) {
        res.statusCode = 404;
        res.end();
        return;
      }

      const rawId = decodeURIComponent(reqPath.slice(prefix.length)).replace(/\.(m4a|webm|mp4)$/i, '');
      if (!rawId) {
        res.statusCode = 404;
        res.end();
        return;
      }

      let entry = null;
      try {
        entry = await this.getResolvedTrack(rawId);
      } catch (_err) {
        res.statusCode = 502;
        res.end();
        return;
      }

      this.proxyHitCount += 1;
      let activeUpstreamReq = null;
      let reqClosed = false;

      req.on('close', () => {
        reqClosed = true;
        try {
          if (activeUpstreamReq) activeUpstreamReq.destroy();
        } catch (_e) {}
      });

      const forwardUpstream = (targetUrl, redirectsLeft) => {
        if (reqClosed) return;
        let parsedUpstream;
        try {
          parsedUpstream = new URL(targetUrl);
        } catch (_e) {
          if (!res.headersSent) res.statusCode = 502;
          res.end();
          return;
        }

        const upLib = parsedUpstream.protocol === 'http:' ? http : https;
        const upHeaders = {};
        if (entry.userAgent) upHeaders['User-Agent'] = entry.userAgent;
        if (req.headers.range) upHeaders.Range = req.headers.range;

        const upReq = upLib.request(
          {
            hostname: parsedUpstream.hostname,
            port: parsedUpstream.port || (parsedUpstream.protocol === 'http:' ? 80 : 443),
            path: `${parsedUpstream.pathname}${parsedUpstream.search}`,
            method: req.method,
            headers: upHeaders,
          },
          (uRes) => {
            const status = uRes.statusCode || 0;
            if (
              [301, 302, 303, 307, 308].includes(status) &&
              uRes.headers.location &&
              redirectsLeft > 0
            ) {
              uRes.resume();
              let nextUrl = '';
              try {
                nextUrl = new URL(uRes.headers.location, targetUrl).toString();
              } catch (_e) {
                if (!res.headersSent) res.statusCode = 502;
                res.end();
                return;
              }
              forwardUpstream(nextUrl, redirectsLeft - 1);
              return;
            }

            this.lastProxyStatus = status;
            const respHeaders = {
              'Content-Type': entry.contentType || uRes.headers['content-type'] || 'audio/mp4',
              'Accept-Ranges': 'bytes',
              'Access-Control-Allow-Origin': '*',
              'Cache-Control': 'no-store',
            };
            if (uRes.headers['content-length']) {
              respHeaders['Content-Length'] = uRes.headers['content-length'];
            }
            if (uRes.headers['content-range']) {
              respHeaders['Content-Range'] = uRes.headers['content-range'];
            }
            res.writeHead(status || 200, respHeaders);
            if (req.method === 'HEAD') {
              res.end();
              uRes.resume();
              return;
            }
            uRes.pipe(res);
          }
        );

        activeUpstreamReq = upReq;
        upReq.on('error', () => {
          if (!res.headersSent) {
            res.statusCode = 502;
          }
          res.end();
        });
        upReq.end();
      };

      forwardUpstream(entry.url, 5);
    });

    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '0.0.0.0', () => {
        server.removeListener('error', reject);
        const addr = server.address();
        this.proxyServer = server;
        this.proxyPort = addr && typeof addr.port === 'number' ? addr.port : 0;
        resolve();
      });
    });
  }

  stopProxyServer() {
    if (this.proxyServer) {
      try {
        this.proxyServer.close();
      } catch (_e) {}
      this.proxyServer = null;
    }
    this.proxyPort = 0;
    this.proxyToken = '';
  }

  syncCurrentTrackState(track) {
    if (!track || !this.currentTrack || track.videoId !== this.currentTrack.videoId) {
      return;
    }
    this.currentTrack = { ...this.currentTrack, ...track };
    this.updateTrackStreamHints(track);
    if (track.playerState === 1 || track.isPlaying === true) {
      this.desiredPlaying = true;
    } else if (track.playerState === 2) {
      this.desiredPlaying = false;
    }
  }

  syncPlaybackEvent(evt) {
    if (this.state !== 'connected' || !evt || !evt.type) {
      return;
    }
    const sinceLoad = Date.now() - this.lastTrackLoadAt;
    const isChromecast = Boolean(this.activeDevice && this.activeDevice.type === 'chromecast');

    if (isChromecast) {
      if (evt.type === 'play') {
        this.desiredPlaying = true;
        if (this.isLoadingTrack) return;
        if (
          sinceLoad < 1200 &&
          this.isPlaying &&
          (this.lastReceiverPlayerState === 'PLAYING' || this.lastReceiverPlayerState === 'BUFFERING')
        ) {
          return;
        }
        if (this.mediaChannel && this.mediaSessionId !== null) {
          try {
            this.mediaChannel.send({
              type: 'PLAY',
              mediaSessionId: this.mediaSessionId,
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        }
        this.isPlaying = true;
      } else if (evt.type === 'pause') {
        this.desiredPlaying = false;
        if (this.isLoadingTrack) return;
        if (this.mediaChannel && this.mediaSessionId !== null) {
          try {
            this.mediaChannel.send({
              type: 'PAUSE',
              mediaSessionId: this.mediaSessionId,
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        }
        this.isPlaying = false;
      } else if (evt.type === 'seek') {
        if (this.isLoadingTrack) return;
        const sec = Math.max(0, Number(evt.currentTime) || 0);
        if (sinceLoad < 1200 && sec < 2) return;
        if (this.mediaChannel && this.mediaSessionId !== null) {
          try {
            this.mediaChannel.send({
              type: 'SEEK',
              mediaSessionId: this.mediaSessionId,
              currentTime: sec,
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        }
      } else if (evt.type === 'volume') {
        const v = Math.max(0, Math.min(100, Math.round(Number(evt.volume) || 0)));
        const isMuted = Boolean(evt.muted) || v === 0;
        this.volume = v;
        this.muted = isMuted;
        if (this.volumeControlType !== 'fixed' && this.receiverChannel) {
          try {
            this.receiverChannel.send({
              type: 'SET_VOLUME',
              volume: { level: v / 100, muted: isMuted },
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        } else if (this.mediaChannel && this.mediaSessionId !== null) {
          try {
            this.mediaChannel.send({
              type: 'SET_VOLUME',
              mediaSessionId: this.mediaSessionId,
              volume: { level: v / 100, muted: isMuted },
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        }
      }
      return;
    }

    if (!this.lounge) return;
    if (evt.type === 'play') {
      if (sinceLoad < 1200 && this.isPlaying) return;
      this.sendLoungeCommand('play').catch(() => {});
      this.isPlaying = true;
    } else if (evt.type === 'pause') {
      this.sendLoungeCommand('pause').catch(() => {});
      this.isPlaying = false;
    } else if (evt.type === 'seek') {
      const sec = Math.max(0, Number(evt.currentTime) || 0);
      if (sinceLoad < 1200 && sec < 2) return;
      this.sendLoungeCommand('seekTo', { newTime: String(Math.floor(sec)) }).catch(() => {});
    } else if (evt.type === 'volume') {
      const v = Math.max(0, Math.min(100, Math.round(Number(evt.volume) || 0)));
      const isMuted = Boolean(evt.muted) || v === 0;
      this.volume = v;
      this.muted = isMuted;
      this.sendLoungeCommand('setVolume', { volume: String(isMuted ? 0 : v) }).catch(() => {});
    }
  }

  syncVolumeFromPlayer(volume, muted) {
    this.syncPlaybackEvent({ type: 'volume', volume, muted });
  }

  async connectDevice(deviceId, track = null) {
    const dev = this.devices.get(deviceId);
    if (!dev) {
      this.state = 'error';
      this.lastError = 'Cast device not found. Try rescanning.';
      this.emitState();
      return this.getState();
    }

    await this.disconnect({ silent: true });

    this.state = 'connecting';
    this.lastError = '';
    this.activeDevice = {
      id: dev.id,
      name: dev.name,
      model: dev.model,
      type: 'chromecast',
      host: dev.host,
      port: dev.port,
    };
    this.emitState();

    this.volumeControlType = 'master';
    try {
      const { Client } = require('castv2');
      const client = new Client();
      this.castClient = client;

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Timed out connecting to ${dev.name}`));
        }, 10000);

        client.once('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });

        client.connect({ host: dev.host, port: dev.port }, () => {
          clearTimeout(timer);
          resolve();
        });
      });

      client.on('error', (err) => {
        if (this.castClient !== client) return;
        this.cleanupTransport();
        this.lounge = null;
        this.launchedAppId = '';
        this.state = 'error';
        this.activeDevice = null;
        this.currentTrack = null;
        this.isPlaying = false;
        this.lastError = redactIpAddresses((err && err.message) || 'Cast connection lost');
        this.emitState();
      });

      client.on('close', () => {
        if (this.castClient !== client) return;
        const wasConnected = this.state === 'connected';
        this.cleanupTransport();
        this.lounge = null;
        this.launchedAppId = '';
        this.activeDevice = null;
        this.currentTrack = null;
        this.isPlaying = false;
        if (wasConnected) {
          this.state = 'idle';
          this.emitState();
        }
      });

      const rootConnection = client.createChannel('sender-0', 'receiver-0', NS_CONNECTION, 'JSON');
      rootConnection.send({ type: 'CONNECT' });

      const heartbeat = client.createChannel('sender-0', 'receiver-0', NS_HEARTBEAT, 'JSON');
      this.heartbeatTimer = setInterval(() => {
        try {
          heartbeat.send({ type: 'PING' });
        } catch (_e) {}
      }, 5000);
      if (typeof this.heartbeatTimer.unref === 'function') {
        this.heartbeatTimer.unref();
      }

      const receiver = client.createChannel('sender-0', 'receiver-0', NS_RECEIVER, 'JSON');
      this.receiverChannel = receiver;

      receiver.on('message', (data) => {
        if (data && data.status && data.status.volume) {
          const v = data.status.volume;
          if (typeof v.controlType === 'string') {
            this.volumeControlType = v.controlType;
          }
          if (typeof v.level === 'number') {
            this.volume = Math.max(0, Math.min(100, Math.round(v.level * 100)));
          }
          if (typeof v.muted === 'boolean') {
            this.muted = v.muted;
          }
          if (this.state === 'connected') {
            this.emitState();
          }
        }
      });

      const launchedApp = await new Promise((resolve, reject) => {
        const reqId = this.nextReqId();
        const timer = setTimeout(() => {
          receiver.removeListener('message', onMsg);
          reject(new Error('Timed out launching Default Media Receiver on Cast device'));
        }, 12000);

        const onMsg = (msg) => {
          if (!msg) return;
          if (msg.type === 'LAUNCH_ERROR' && msg.requestId === reqId) {
            clearTimeout(timer);
            receiver.removeListener('message', onMsg);
            reject(new Error(`Cast launch failed (${msg.reason || 'UNAVAILABLE'})`));
            return;
          }
          if (msg.type === 'RECEIVER_STATUS' && msg.status) {
            const apps = Array.isArray(msg.status.applications) ? msg.status.applications : [];
            const matched = apps.find(
              (a) => a && a.appId === DEFAULT_MEDIA_RECEIVER_APP_ID && a.transportId
            );
            if (matched) {
              clearTimeout(timer);
              receiver.removeListener('message', onMsg);
              resolve(matched);
            }
          }
        };

        receiver.on('message', onMsg);
        receiver.send({
          type: 'LAUNCH',
          appId: DEFAULT_MEDIA_RECEIVER_APP_ID,
          requestId: reqId,
        });
      });

      this.transportId = launchedApp.transportId;
      this.sessionId = launchedApp.sessionId || '';
      this.launchedAppId = launchedApp.appId || DEFAULT_MEDIA_RECEIVER_APP_ID;

      const appConn = client.createChannel('sender-0', this.transportId, NS_CONNECTION, 'JSON');
      appConn.send({ type: 'CONNECT' });

      const media = client.createChannel('sender-0', this.transportId, NS_MEDIA, 'JSON');
      this.mediaChannel = media;
      media.on('message', (msg) => {
        if (msg && msg.type === 'MEDIA_STATUS' && Array.isArray(msg.status) && msg.status[0]) {
          const st = msg.status[0];
          if (st.mediaSessionId !== undefined && st.mediaSessionId !== null) {
            this.mediaSessionId = st.mediaSessionId;
          }
          if (typeof st.playerState === 'string') {
            this.lastReceiverPlayerState = st.playerState;
          }
        }
      });

      await this.startProxyServer();

      if (this.volumeControlType !== 'fixed' && (this.muted || this.volume === 0) && this.receiverChannel) {
        const targetVol = this.volume > 0 ? this.volume : 50;
        this.volume = targetVol;
        this.muted = false;
        try {
          this.receiverChannel.send({
            type: 'SET_VOLUME',
            volume: { level: targetVol / 100, muted: false },
            requestId: this.nextReqId(),
          });
        } catch (_e) {}
      }

      this.state = 'connected';
      this.lastError = '';
      this.currentTrack = track ? { ...track } : null;
      this.desiredPlaying = track
        ? track.playerState === 2
          ? false
          : track.isPlaying !== false || track.playerState === 3 || track.playerState === 1
        : true;
      this.isPlaying = Boolean(this.desiredPlaying);
      this.emitState();

      if (track && track.videoId) {
        await this.loadTrack(track);
      }
      return this.getState();
    } catch (err) {
      this.cleanupTransport();
      this.lounge = null;
      this.launchedAppId = '';
      this.state = 'error';
      this.activeDevice = null;
      this.currentTrack = null;
      this.isPlaying = false;
      this.lastError = redactIpAddresses(
        (err && err.message) || 'Failed to connect to Cast device'
      );
      this.emitState();
      return this.getState();
    }
  }

  async pairWithTvCode(pairingCode, track = null) {
    const digits = String(pairingCode || '').replace(/\D+/g, '');
    if (digits.length < 9 || digits.length > 15) {
      this.state = 'error';
      this.lastError = 'Enter the 12-digit TV pairing code shown in YouTube on your TV.';
      this.emitState();
      return this.getState();
    }

    await this.disconnect({ silent: true });

    this.state = 'connecting';
    this.lastError = '';
    this.activeDevice = {
      id: `tv-${digits.slice(-4)}`,
      name: 'YouTube on TV',
      model: 'TV Pairing Code',
      type: 'tv-code',
      host: '',
      port: 0,
    };
    this.emitState();

    try {
      const screenRes = await httpPostForm(
        `${LOUNGE_BASE}/pairing/get_screen`,
        { pairing_code: digits },
        { Origin: 'https://www.youtube.com' },
        10000,
        this.electronSession
      );
      if (screenRes.statusCode < 200 || screenRes.statusCode >= 300) {
        throw new Error('Invalid or expired TV pairing code.');
      }
      const parsed = JSON.parse(screenRes.body || '{}');
      const scr = parsed && parsed.screen;
      if (!scr || !scr.screenId || !scr.loungeToken) {
        throw new Error('Could not find a TV for that pairing code.');
      }

      this.activeDevice = {
        id: `tv-${scr.screenId}`,
        name: scr.name || 'YouTube on TV',
        model: 'TV Pairing Code',
        type: 'tv-code',
        host: '',
        port: 0,
      };
      this.launchedAppId = YOUTUBE_CAST_APP_ID;

      await this.bindLoungeSession(scr.screenId, scr.loungeToken);

      this.state = 'connected';
      this.lastError = '';
      if (!track || !track.videoId) {
        this.currentTrack = null;
        this.isPlaying = false;
      }
      this.emitState();

      if (track && track.videoId) {
        await this.loadTrack(track);
      }
      return this.getState();
    } catch (err) {
      this.lounge = null;
      this.launchedAppId = '';
      this.state = 'error';
      this.activeDevice = null;
      this.currentTrack = null;
      this.isPlaying = false;
      this.lastError = redactIpAddresses((err && err.message) || 'Failed to pair with TV code');
      this.emitState();
      return this.getState();
    }
  }

  async bindLoungeSession(screenId, loungeToken) {
    const cfg = this.getLoungeConfig();
    const rawAttempts = [
      {
        baseUrl: cfg.baseUrl,
        app: cfg.app,
        origin: cfg.origin,
        theme: cfg.theme,
        capabilities: cfg.capabilities,
      },
      {
        baseUrl: cfg.baseUrl,
        app: cfg.app,
        origin: cfg.origin,
        theme: cfg.fallbackTheme,
        capabilities: cfg.fallbackCapabilities,
      },
      {
        baseUrl: cfg.fallbackBaseUrl,
        app: cfg.fallbackApp,
        origin: cfg.fallbackOrigin,
        theme: cfg.theme,
        capabilities: cfg.capabilities,
      },
      {
        baseUrl: cfg.fallbackBaseUrl,
        app: cfg.fallbackApp,
        origin: cfg.fallbackOrigin,
        theme: cfg.fallbackTheme,
        capabilities: cfg.fallbackCapabilities,
      },
    ];
    const seen = new Set();
    const attempts = rawAttempts.filter((a) => {
      const key = `${a.baseUrl}|${a.theme}|${a.app}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const initialRid = 13370;
    let lastErr = null;
    for (const attempt of attempts) {
      const bindUrl =
        `${attempt.baseUrl}/bc/bind?device=REMOTE_CONTROL&id=${encodeURIComponent(this.clientId)}` +
        `&name=Wired+Music&app=${encodeURIComponent(attempt.app)}` +
        `&mdx-version=3&theme=${encodeURIComponent(attempt.theme)}` +
        `&capabilities=${encodeURIComponent(attempt.capabilities)}` +
        `&loungeIdToken=${encodeURIComponent(loungeToken)}` +
        `&VER=8&v=2&RID=${initialRid}&CVER=1&t=1`;

      try {
        const res = await httpPostForm(
          bindUrl,
          { count: '0' },
          { 'X-YouTube-LoungeId-Token': loungeToken, Origin: attempt.origin },
          10000,
          this.electronSession
        );
        if (res.statusCode < 200 || res.statusCode >= 300) {
          lastErr = new Error(`YouTube Lounge bind failed (HTTP ${res.statusCode})`);
          continue;
        }
        const { sid, gsessionid, disconnectedReason } = parseLoungeBindResponse(res.body);
        if (!sid || !gsessionid || disconnectedReason) {
          lastErr = new Error(
            disconnectedReason
              ? `YouTube Lounge disconnected (${disconnectedReason})`
              : 'Could not establish YouTube Lounge session'
          );
          continue;
        }
        this.lounge = {
          screenId,
          loungeToken,
          sid,
          gsessionid,
          rid: initialRid + 1,
          ofs: 0,
          baseUrl: attempt.baseUrl,
          app: attempt.app,
          origin: attempt.origin,
          theme: attempt.theme,
          capabilities: attempt.capabilities,
          audioOnly: cfg.audioOnly,
        };
        return;
      } catch (err) {
        lastErr = err;
      }
    }

    throw lastErr || new Error('Could not establish YouTube Lounge session');
  }

  async sendLoungeCommand(action, params = {}, allowRebind = true) {
    if (!this.lounge) {
      throw new Error('No active Cast Lounge session');
    }
    const session = this.lounge;
    const rid = session.rid;
    const ofs = session.ofs;
    session.rid += 1;
    session.ofs += 1;

    const url =
      `${session.baseUrl || LOUNGE_BASE}/bc/bind?device=REMOTE_CONTROL&id=${encodeURIComponent(this.clientId)}` +
      `&name=Wired+Music&app=${encodeURIComponent(session.app || 'youtube-desktop')}` +
      `&mdx-version=3&theme=${encodeURIComponent(session.theme || 'cl')}` +
      `&capabilities=${encodeURIComponent(session.capabilities || 'que,dsd')}` +
      `&loungeIdToken=${encodeURIComponent(session.loungeToken)}` +
      `&VER=8&v=2&SID=${encodeURIComponent(session.sid)}` +
      `&gsessionid=${encodeURIComponent(session.gsessionid)}` +
      `&RID=${rid}&CVER=1&t=1`;

    const form = {
      count: '1',
      ofs: String(ofs),
      req0__sc: action,
    };
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) {
        form[`req0_${k}`] = String(v);
      }
    }

    const res = await httpPostForm(
      url,
      form,
      {
        'X-YouTube-LoungeId-Token': session.loungeToken,
        Origin: session.origin || 'https://www.youtube.com',
      },
      10000,
      this.electronSession
    );
    const { disconnectedReason } = parseLoungeBindResponse(res.body);
    if ((res.statusCode === 400 || res.statusCode === 410 || disconnectedReason) && allowRebind) {
      await this.bindLoungeSession(session.screenId, session.loungeToken);
      return this.sendLoungeCommand(action, params, false);
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`Lounge command "${action}" failed (HTTP ${res.statusCode})`);
    }
    return res;
  }

  async loadTrack(track) {
    if (this.state !== 'connected' || !track || !track.videoId) {
      return this.getState();
    }
    const seq = ++this.loadSeq;

    if (this.activeDevice && this.activeDevice.type === 'chromecast') {
      if (!this.mediaChannel || !this.proxyPort || !this.proxyToken) {
        return this.getState();
      }
      const prevVideoId =
        this.currentTrack && this.currentTrack.videoId ? this.currentTrack.videoId : '';
      const isTrackSwitch = Boolean(prevVideoId && prevVideoId !== track.videoId);
      this.isLoadingTrack = true;
      if (isTrackSwitch) {
        this.desiredPlaying = track.playerState === 2 ? false : true;
      }

      this.updateTrackStreamHints(track);
      this.currentTrack = { ...track };
      this.lastTrackLoadAt = Date.now();
      this.lastError = '';
      this.emitState();

      try {
        const resolved = await this.getResolvedTrack(track.videoId, track);
        if (seq !== this.loadSeq || this.state !== 'connected' || !this.mediaChannel) {
          return this.getState();
        }
        const lanIp = getLocalIpForTarget(this.activeDevice.host);
        if (!lanIp) {
          throw new Error('Could not determine local network interface for Cast streaming');
        }
        const ext = resolved.contentType && resolved.contentType.includes('webm') ? 'webm' : 'm4a';
        const contentUrl = `http://${lanIp}:${this.proxyPort}/track/${this.proxyToken}/${encodeURIComponent(track.videoId)}.${ext}`;
        const hitsBefore = this.proxyHitCount;
        this.lastProxyStatus = 0;

        const latestTrack =
          this.currentTrack && this.currentTrack.videoId === track.videoId
            ? this.currentTrack
            : track;
        const rawDur = resolved.durationSec || Number(latestTrack.duration) || 0;
        const validDuration = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : undefined;
        let startSec = Math.max(0, Number(latestTrack.currentTime) || 0);
        if (isTrackSwitch && startSec < 3) {
          startSec = 0;
        }
        if (validDuration && startSec >= validDuration - 0.5) {
          startSec = 0;
        }
        const safeThumb =
          typeof latestTrack.thumbnail === 'string' && latestTrack.thumbnail.startsWith('https://')
            ? latestTrack.thumbnail
            : '';

        const isExplicitlyPaused = latestTrack.playerState === 2 && !this.desiredPlaying;
        const autoplay = isTrackSwitch
          ? !isExplicitlyPaused && this.desiredPlaying !== false
          : latestTrack.playerState === 2
            ? false
            : this.desiredPlaying !== false &&
              (latestTrack.isPlaying !== false ||
                latestTrack.playerState === 3 ||
                latestTrack.playerState === 1);
        const loadReqId = this.nextReqId();
        const media = this.mediaChannel;
        const prevMediaSessionId = this.mediaSessionId;
        let loadedPlayerState = '';

        await new Promise((resolve, reject) => {
          const finish = (err) => {
            clearTimeout(timeoutTimer);
            media.removeListener('message', onLoadMsg);
            if (err) reject(err);
            else resolve();
          };

          const timeoutTimer = setTimeout(() => {
            finish(
              new Error(
                this.proxyHitCount === hitsBefore
                  ? `Cast device couldn't reach Wired Music's audio stream. Allow Wired Music through ${process.platform === 'darwin' ? 'macOS Firewall' : 'Windows Firewall'} on your private network and try again.`
                  : 'Timed out loading track on Cast device'
              )
            );
          }, 9000);

          const onLoadMsg = (msg) => {
            if (seq !== this.loadSeq) {
              finish();
              return;
            }
            if (!msg) return;
            if (
              (msg.type === 'LOAD_FAILED' || msg.type === 'INVALID_REQUEST') &&
              (!msg.requestId || msg.requestId === loadReqId)
            ) {
              let errMsg;
              if (this.proxyHitCount === hitsBefore) {
                errMsg =
                  `Cast device couldn't reach Wired Music's audio stream. Allow Wired Music through ${process.platform === 'darwin' ? 'macOS Firewall' : 'Windows Firewall'} on your private network and try again.`;
              } else if (this.lastProxyStatus === 403) {
                this.resolvedTracks.delete(track.videoId);
                errMsg =
                  'Audio stream expired or blocked (HTTP 403). Try replaying the track and casting again.';
              } else if (this.lastProxyStatus >= 400) {
                errMsg = `Cast device could not decode this track (HTTP ${this.lastProxyStatus})`;
              } else {
                errMsg = 'Cast device could not decode this track';
              }
              finish(new Error(errMsg));
              return;
            }
            if (msg.type === 'MEDIA_STATUS' && Array.isArray(msg.status) && msg.status[0]) {
              const st = msg.status[0];
              const matchesNewLoad =
                msg.requestId === loadReqId ||
                (st.mediaSessionId !== undefined &&
                  st.mediaSessionId !== null &&
                  st.mediaSessionId !== prevMediaSessionId) ||
                (st.media && st.media.contentId === contentUrl);
              if (!matchesNewLoad) {
                return;
              }
              if (st.mediaSessionId !== undefined && st.mediaSessionId !== null) {
                this.mediaSessionId = st.mediaSessionId;
              }
              if (typeof st.playerState === 'string') {
                this.lastReceiverPlayerState = st.playerState;
                loadedPlayerState = st.playerState;
              }
              if (
                st.mediaSessionId !== undefined &&
                (st.playerState === 'PLAYING' ||
                  st.playerState === 'PAUSED' ||
                  st.playerState === 'BUFFERING')
              ) {
                finish();
              }
            }
          };

          media.on('message', onLoadMsg);
          media.send({
            type: 'LOAD',
            requestId: loadReqId,
            autoplay,
            currentTime: startSec,
            media: {
              contentId: contentUrl,
              contentType: resolved.contentType || 'audio/mp4',
              streamType: 'BUFFERED',
              duration: validDuration,
              metadata: {
                metadataType: 3,
                title: latestTrack.title || 'Wired Music',
                artist: latestTrack.artist || 'Wired Music',
                albumName: latestTrack.album || '',
                images: safeThumb ? [{ url: safeThumb }] : [],
              },
            },
          });
        });

        if (seq !== this.loadSeq || this.state !== 'connected') {
          return this.getState();
        }
        this.lastTrackLoadAt = Date.now();
        this.lastError = '';
        if (this.desiredPlaying === false && loadedPlayerState !== 'PAUSED' && this.mediaChannel && this.mediaSessionId !== null) {
          try {
            this.mediaChannel.send({
              type: 'PAUSE',
              mediaSessionId: this.mediaSessionId,
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
          this.isPlaying = false;
        } else if (
          autoplay &&
          this.desiredPlaying !== false &&
          loadedPlayerState === 'PAUSED' &&
          this.mediaChannel &&
          this.mediaSessionId !== null
        ) {
          try {
            this.mediaChannel.send({
              type: 'PLAY',
              mediaSessionId: this.mediaSessionId,
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
          this.isPlaying = true;
        } else {
          this.isPlaying = autoplay && this.desiredPlaying !== false;
        }
        if (
          this.volumeControlType === 'fixed' &&
          latestTrack.volume !== undefined &&
          this.mediaSessionId !== null &&
          this.mediaChannel
        ) {
          const v = Math.max(0, Math.min(100, Math.round(Number(latestTrack.volume) || 0)));
          const isMuted = Boolean(latestTrack.muted) || v === 0;
          try {
            this.mediaChannel.send({
              type: 'SET_VOLUME',
              mediaSessionId: this.mediaSessionId,
              volume: { level: v / 100, muted: isMuted },
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        }
        this.emitState();
      } catch (err) {
        if (seq === this.loadSeq) {
          this.lastError = redactIpAddresses(
            (err && err.message) || 'Failed to load track on Cast device'
          );
          this.emitState();
        }
      } finally {
        if (seq === this.loadSeq) {
          this.isLoadingTrack = false;
        }
      }
      return this.getState();
    }

    if (!this.lounge) {
      return this.getState();
    }
    this.currentTrack = { ...track };
    this.lastTrackLoadAt = Date.now();
    try {
      const startSec = Math.max(0, Math.floor(Number(track.currentTime) || 0));
      const playlistParams = {
        videoId: track.videoId,
        videoIds: track.videoId,
        currentTime: String(startSec),
        currentIndex: '0',
        listId: '',
      };
      if (this.lounge.audioOnly) {
        playlistParams.audioOnly = 'true';
      }
      await this.sendLoungeCommand('setPlaylist', playlistParams);

      if ((this.muted || this.volume === 0) && this.receiverChannel) {
        const targetVol = this.volume > 0 ? this.volume : 50;
        this.volume = targetVol;
        this.muted = false;
        try {
          this.receiverChannel.send({
            type: 'SET_VOLUME',
            volume: { level: targetVol / 100, muted: false },
            requestId: this.nextReqId(),
          });
        } catch (_e) {}
      }

      this.isPlaying = true;
      this.lastError = '';
      this.emitState();

      await new Promise((resolve) => setTimeout(resolve, 450));
      if (this.state === 'connected' && this.lounge) {
        await this.sendLoungeCommand('play').catch(() => {});
        if (this.mediaChannel) {
          if (this.mediaSessionId !== null) {
            try {
              this.mediaChannel.send({
                type: 'PLAY',
                mediaSessionId: this.mediaSessionId,
                requestId: this.nextReqId(),
              });
            } catch (_e) {}
          }
          try {
            this.mediaChannel.send({ type: 'GET_STATUS', requestId: this.nextReqId() });
          } catch (_e) {}
        }
      }
    } catch (err) {
      this.lastError = redactIpAddresses(
        (err && err.message) || 'Failed to load track on Cast device'
      );
      this.emitState();
    }
    return this.getState();
  }

  async control(action, value) {
    if (this.state !== 'connected') {
      return this.getState();
    }
    try {
      if (action === 'play') {
        if (this.lounge) await this.sendLoungeCommand('play');
        this.isPlaying = true;
      } else if (action === 'pause') {
        if (this.lounge) await this.sendLoungeCommand('pause');
        this.isPlaying = false;
      } else if (action === 'toggle-play') {
        if (this.isPlaying) {
          if (this.lounge) await this.sendLoungeCommand('pause');
          this.isPlaying = false;
        } else {
          if (this.lounge) await this.sendLoungeCommand('play');
          this.isPlaying = true;
        }
      } else if (action === 'seek') {
        const sec = Math.max(0, Math.floor(Number(value) || 0));
        if (this.lounge) await this.sendLoungeCommand('seekTo', { newTime: String(sec) });
      } else if (action === 'volume') {
        const v = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
        this.volume = v;
        this.muted = v === 0;
        if (this.receiverChannel) {
          try {
            this.receiverChannel.send({
              type: 'SET_VOLUME',
              volume: { level: v / 100, muted: v === 0 },
              requestId: this.nextReqId(),
            });
          } catch (_e) {}
        }
        if (this.lounge) {
          try {
            await this.sendLoungeCommand('setVolume', { volume: String(v) });
          } catch (err) {
            if (!this.receiverChannel) throw err;
          }
        }
      }
      this.lastError = '';
      this.emitState();
    } catch (err) {
      this.lastError = redactIpAddresses((err && err.message) || 'Cast control failed');
      this.emitState();
    }
    return this.getState();
  }

  async disconnect({ silent = false } = {}) {
    if (this.receiverChannel && this.sessionId) {
      try {
        this.receiverChannel.send({
          type: 'STOP',
          sessionId: this.sessionId,
          requestId: this.nextReqId(),
        });
      } catch (_e) {}
    }
    this.cleanupTransport();
    this.lounge = null;
    this.launchedAppId = '';
    this.activeDevice = null;
    this.currentTrack = null;
    this.isPlaying = false;
    this.state = 'idle';
    if (!silent) {
      this.lastError = '';
      this.emitState();
    }
    return this.getState();
  }

  destroy() {
    this.stopScan();
    if (this.bonjour && typeof this.bonjour.destroy === 'function') {
      try {
        this.bonjour.destroy();
      } catch (_e) {}
    }
    this.bonjour = null;
    this.cleanupTransport();
    this.lounge = null;
    this.launchedAppId = '';
    this.activeDevice = null;
    this.currentTrack = null;
    this.isPlaying = false;
    this.state = 'idle';
  }
}

module.exports = {
  WiredCastManager,
  parseLoungeBindResponse,
  getLocalIpForTarget,
  resolveDirectAudioStream,
  sanitizeCapturedPlaybackUrl,
};
