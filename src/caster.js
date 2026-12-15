const https = require('node:https');

const YOUTUBE_CAST_APP_ID = '233637DE';
const NS_CONNECTION = 'urn:x-cast:com.google.cast.tp.connection';
const NS_HEARTBEAT = 'urn:x-cast:com.google.cast.tp.heartbeat';
const NS_RECEIVER = 'urn:x-cast:com.google.cast.receiver';
const NS_YOUTUBE_MDX = 'urn:x-cast:com.google.youtube.mdx';
const LOUNGE_BASE = 'https://www.youtube.com/api/lounge';

function redactIpAddresses(msg) {
  if (typeof msg !== 'string') return '';
  return msg.replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, 'device');
}

function parseLoungeBindResponse(rawText) {
  let sid = '';
  let gsessionid = '';
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { sid, gsessionid };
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
    for (const item of node) {
      if (Array.isArray(item)) {
        scanArray(item);
      }
    }
  };

  // YouTube Lounge responses consist of length-prefixed JSON array chunks,
  // or a single outer JSON array. Try parsing full body first, then scan brackets.
  try {
    const parsed = JSON.parse(rawText);
    scanArray(parsed);
    if (sid && gsessionid) return { sid, gsessionid };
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
      if (sid && gsessionid) break;
    } catch (_err) {}
    idx = end + 1;
  }

  return { sid, gsessionid };
}

function httpPostForm(url, paramsObj = {}, extraHeaders = {}, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(paramsObj)) {
      if (v !== undefined && v !== null) {
        body.append(k, String(v));
      }
    }
    const payload = body.toString();
    const parsed = new URL(url);

    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        timeout: timeoutMs,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
          'Content-Length': Buffer.byteLength(payload),
          'User-Agent': 'WiredMusic/3.0',
          Origin: 'https://www.youtube.com',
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
    this.transportId = '';
    this.sessionId = '';
    this.reqId = 1;
    this.lounge = null;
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
    this.transportId = '';
    this.sessionId = '';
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
        const timer = setTimeout(() => {
          receiver.removeListener('message', onMsg);
          reject(new Error('Timed out launching YouTube on Cast device'));
        }, 12000);

        const onMsg = (msg) => {
          if (!msg || msg.type !== 'RECEIVER_STATUS' || !msg.status) return;
          const apps = Array.isArray(msg.status.applications) ? msg.status.applications : [];
          const yt = apps.find((a) => a && a.appId === YOUTUBE_CAST_APP_ID && a.transportId);
          if (yt) {
            clearTimeout(timer);
            receiver.removeListener('message', onMsg);
            resolve(yt);
          }
        };

        receiver.on('message', onMsg);
        receiver.send({
          type: 'LAUNCH',
          appId: YOUTUBE_CAST_APP_ID,
          requestId: this.nextReqId(),
        });
      });

      this.transportId = launchedApp.transportId;
      this.sessionId = launchedApp.sessionId || '';

      const appConn = client.createChannel('sender-0', this.transportId, NS_CONNECTION, 'JSON');
      appConn.send({ type: 'CONNECT' });

      const mdx = client.createChannel('sender-0', this.transportId, NS_YOUTUBE_MDX, 'JSON');
      const screenId = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          mdx.removeListener('message', onMdx);
          reject(new Error('Timed out waiting for YouTube MDX screen ID'));
        }, 10000);

        const onMdx = (msg) => {
          if (
            msg &&
            msg.type === 'mdxSessionStatus' &&
            msg.data &&
            typeof msg.data.screenId === 'string' &&
            msg.data.screenId
          ) {
            clearTimeout(timer);
            mdx.removeListener('message', onMdx);
            resolve(msg.data.screenId);
          }
        };

        mdx.on('message', onMdx);
        mdx.send({
          type: 'getMdxSessionStatus',
          requestId: this.nextReqId(),
        });
      });

      const tokenRes = await httpPostForm(`${LOUNGE_BASE}/pairing/get_lounge_token_batch`, {
        screen_ids: screenId,
      });
      if (tokenRes.statusCode < 200 || tokenRes.statusCode >= 300) {
        throw new Error(`Failed to fetch Lounge token (HTTP ${tokenRes.statusCode})`);
      }
      const tokenJson = JSON.parse(tokenRes.body || '{}');
      const screenEntry = Array.isArray(tokenJson.screens) ? tokenJson.screens[0] : null;
      const loungeToken = screenEntry && screenEntry.loungeToken;
      if (!loungeToken) {
        throw new Error('Cast device did not return a valid YouTube Lounge token');
      }

      await this.bindLoungeSession(screenId, loungeToken);

      this.state = 'connected';
      this.lastError = '';
      this.emitState();

      if (track && track.videoId) {
        await this.loadTrack(track);
      }
      return this.getState();
    } catch (err) {
      this.cleanupTransport();
      this.lounge = null;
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
      const screenRes = await httpPostForm(`${LOUNGE_BASE}/pairing/get_screen`, {
        pairing_code: digits,
      });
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

      await this.bindLoungeSession(scr.screenId, scr.loungeToken);

      this.state = 'connected';
      this.lastError = '';
      this.emitState();

      if (track && track.videoId) {
        await this.loadTrack(track);
      }
      return this.getState();
    } catch (err) {
      this.lounge = null;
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
    const bindUrl =
      `${LOUNGE_BASE}/bc/bind?device=REMOTE_CONTROL&id=wired-music-desktop` +
      `&name=Wired+Music&mdx-version=2&loungeIdToken=${encodeURIComponent(loungeToken)}` +
      `&VER=8&v=2&RID=1&CVER=1&t=1`;

    const res = await httpPostForm(
      bindUrl,
      { count: '0' },
      { 'X-YouTube-LoungeId-Token': loungeToken }
    );
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`YouTube Lounge bind failed (HTTP ${res.statusCode})`);
    }
    const { sid, gsessionid } = parseLoungeBindResponse(res.body);
    if (!sid || !gsessionid) {
      throw new Error('Could not establish YouTube Lounge session');
    }
    this.lounge = {
      screenId,
      loungeToken,
      sid,
      gsessionid,
      rid: 2,
      ofs: 0,
    };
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
      `${LOUNGE_BASE}/bc/bind?device=REMOTE_CONTROL&id=wired-music-desktop` +
      `&name=Wired+Music&mdx-version=2&loungeIdToken=${encodeURIComponent(session.loungeToken)}` +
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

    const res = await httpPostForm(url, form, {
      'X-YouTube-LoungeId-Token': session.loungeToken,
    });
    if ((res.statusCode === 400 || res.statusCode === 410) && allowRebind) {
      await this.bindLoungeSession(session.screenId, session.loungeToken);
      return this.sendLoungeCommand(action, params, false);
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`Lounge command "${action}" failed (HTTP ${res.statusCode})`);
    }
    return res;
  }

  async loadTrack(track) {
    if (this.state !== 'connected' || !this.lounge || !track || !track.videoId) {
      return this.getState();
    }
    this.currentTrack = { ...track };
    try {
      await this.sendLoungeCommand('setPlaylist', {
        videoId: track.videoId,
        currentTime: String(Math.max(0, Math.floor(Number(track.currentTime) || 0))),
        currentIndex: '0',
        listId: '',
      });
      this.isPlaying = true;
      this.lastError = '';
      this.emitState();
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
        await this.sendLoungeCommand('play');
        this.isPlaying = true;
      } else if (action === 'pause') {
        await this.sendLoungeCommand('pause');
        this.isPlaying = false;
      } else if (action === 'toggle-play') {
        if (this.isPlaying) {
          await this.sendLoungeCommand('pause');
          this.isPlaying = false;
        } else {
          await this.sendLoungeCommand('play');
          this.isPlaying = true;
        }
      } else if (action === 'seek') {
        const sec = Math.max(0, Math.floor(Number(value) || 0));
        await this.sendLoungeCommand('seekTo', { newTime: String(sec) });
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
        try {
          await this.sendLoungeCommand('setVolume', { volume: String(v) });
        } catch (err) {
          if (!this.receiverChannel) throw err;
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
    this.activeDevice = null;
    this.currentTrack = null;
    this.isPlaying = false;
    this.state = 'idle';
  }
}

module.exports = {
  WiredCastManager,
  parseLoungeBindResponse,
};
