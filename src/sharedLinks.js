const WIRED_SCHEME = 'wiredmusic';

const DEFAULT_SHARED_LINKS_CONFIG = {
  openMode: 'ask', // 'ask' | 'play'
  replaceShareLinks: true,
};

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{2,128}$/;
const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{20,24}$/;
const HANDLE_RE = /^[A-Za-z0-9._-]{1,50}$/;

function normalizeSharedLinksConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    openMode: src.openMode === 'play' ? 'play' : 'ask',
    replaceShareLinks: src.replaceShareLinks !== false,
  };
}

function unquoteUrl(value) {
  const t = String(value || '').trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1).trim();
  }
  return t;
}

function decodeSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch (_e) {
    return value;
  }
}

function isMusicHost(host) {
  const h = String(host || '').trim().toLowerCase();
  return h === 'music.youtube.com' || h === 'www.music.youtube.com';
}

function isYoutubeHost(host) {
  const h = String(host || '').trim().toLowerCase();
  return h === 'youtube.com' || h === 'www.youtube.com' || h === 'm.youtube.com';
}

function isYoutuBeHost(host) {
  const h = String(host || '').trim().toLowerCase();
  return h === 'youtu.be' || h === 'www.youtu.be';
}

function isConvertibleHost(host) {
  return isMusicHost(host) || isYoutubeHost(host) || isYoutuBeHost(host);
}

function isRadioPlaylistId(playlistId) {
  return /^RD/i.test(String(playlistId || '').trim());
}

/**
 * Playlist IDs safe to attach to a watch link.
 * Strips radio/mix IDs (RD...) so YTM doesn't hang on "Radio is starting...".
 */
function isWatchPlaylistContext(playlistId) {
  const id = String(playlistId || '').trim();
  if (!id || !PLAYLIST_ID_RE.test(id)) return false;
  if (isRadioPlaylistId(id)) return false;
  return true;
}

function playlistBrowseId(playlistId) {
  const id = String(playlistId || '').trim();
  if (!id) return id;
  if (/^(VL|OLAK|RD|MP)/i.test(id)) return id;
  return `VL${id}`;
}

function normalizeHandle(value) {
  if (!value) return null;
  const handle = String(value).trim().replace(/^@+/, '');
  return HANDLE_RE.test(handle) ? handle : null;
}

function parseYoutuBeUrl(parsed) {
  const segments = parsed.pathname
    .split('/')
    .map((s) => decodeSegment(s.trim()))
    .filter(Boolean);
  const videoId = segments[0] ? segments[0].trim() : '';
  if (!videoId || !VIDEO_ID_RE.test(videoId)) return null;
  const list = (parsed.searchParams.get('list') || '').trim();
  const playlistId = list && isWatchPlaylistContext(list) ? list : undefined;
  return playlistId ? { type: 'watch', videoId, playlistId } : { type: 'watch', videoId };
}

function parsePathHostUrl(parsed) {
  const segments = parsed.pathname
    .split('/')
    .map((s) => decodeSegment(s.trim()))
    .filter(Boolean);
  const head = segments[0] ? segments[0].toLowerCase() : '';

  if (head === 'watch') {
    const fromQuery = (parsed.searchParams.get('v') || '').trim();
    const fromPath = segments[1] ? segments[1].trim() : '';
    const videoId = fromQuery || fromPath;
    if (!videoId || !VIDEO_ID_RE.test(videoId)) return null;
    const list = (parsed.searchParams.get('list') || '').trim();
    const playlistId = list && isWatchPlaylistContext(list) ? list : undefined;
    return playlistId ? { type: 'watch', videoId, playlistId } : { type: 'watch', videoId };
  }

  if (head === 'shorts' || head === 'embed') {
    const videoId = segments[1] ? segments[1].trim() : '';
    if (!videoId || !VIDEO_ID_RE.test(videoId)) return null;
    return { type: 'watch', videoId };
  }

  if (head === 'playlist') {
    const listFromQuery = (parsed.searchParams.get('list') || '').trim();
    const seg1 = segments[1] ? segments[1].trim() : '';
    const list = listFromQuery || (seg1 && seg1.toLowerCase() !== 'play' ? seg1 : '');
    if (!list || !PLAYLIST_ID_RE.test(list)) return null;
    const play =
      (segments[1] && segments[1].toLowerCase() === 'play') ||
      (segments[2] && segments[2].toLowerCase() === 'play') ||
      parsed.searchParams.get('play') === '1';
    return { type: 'playlist', playlistId: list, play: Boolean(play) };
  }

  if (head === 'channel') {
    const token = segments[1] ? segments[1].trim() : '';
    if (!token) return null;
    if (token.startsWith('@')) {
      const handle = normalizeHandle(token);
      return handle ? { type: 'channel', handle } : null;
    }
    return CHANNEL_ID_RE.test(token) ? { type: 'channel', channelId: token } : null;
  }

  if (segments[0] && segments[0].startsWith('@')) {
    const handle = normalizeHandle(segments[0]);
    return handle ? { type: 'channel', handle } : null;
  }

  return null;
}

/**
 * Parse a `wiredmusic://` deep link into a structured action descriptor.
 */
function parseWiredLink(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const raw = unquoteUrl(rawUrl);
  if (!/^wiredmusic:\/\//i.test(raw)) return null;

  let parsed;
  try {
    parsed = new URL(raw);
  } catch (_e) {
    return null;
  }
  if (parsed.protocol.toLowerCase() !== `${WIRED_SCHEME}:`) return null;

  if (isMusicHost(parsed.hostname) || isYoutubeHost(parsed.hostname)) {
    return parsePathHostUrl(parsed);
  }
  if (isYoutuBeHost(parsed.hostname)) {
    return parseYoutuBeUrl(parsed);
  }

  const hostRaw = decodeSegment(String(parsed.hostname || '').trim());
  const pathParts = parsed.pathname
    .split('/')
    .map((s) => decodeSegment(s.trim()))
    .filter(Boolean);
  const parts = [hostRaw, ...pathParts].filter(Boolean);
  const kind = parts[0] ? parts[0].toLowerCase() : '';
  if (!kind) return null;

  // Backwards-compatible bare video ID mirror: `wiredmusic://<11-char-videoId>`
  if (VIDEO_ID_RE.test(parts[0]) && parts.length === 1) {
    const list = (parsed.searchParams.get('list') || '').trim();
    const playlistId = list && isWatchPlaylistContext(list) ? list : undefined;
    return playlistId
      ? { type: 'watch', videoId: parts[0], playlistId }
      : { type: 'watch', videoId: parts[0] };
  }

  if (kind === 'watch') {
    const videoId = (parts[1] || parsed.searchParams.get('v') || '').trim();
    if (!videoId || !VIDEO_ID_RE.test(videoId)) return null;
    const candidate = (parts[2] || parsed.searchParams.get('list') || '').trim();
    const playlistId = candidate && isWatchPlaylistContext(candidate) ? candidate : undefined;
    return playlistId ? { type: 'watch', videoId, playlistId } : { type: 'watch', videoId };
  }

  if (kind === 'playlist') {
    const playlistId = (parts[1] || parsed.searchParams.get('list') || '').trim();
    if (!playlistId || !PLAYLIST_ID_RE.test(playlistId)) return null;
    const play =
      (parts[2] && parts[2].toLowerCase() === 'play') ||
      parsed.searchParams.get('play') === '1';
    return { type: 'playlist', playlistId, play: Boolean(play) };
  }

  if (kind === 'channel') {
    const token = parts[1] ? parts[1].trim() : '';
    if (!token) return null;
    if (token.startsWith('@')) {
      const handle = normalizeHandle(token);
      return handle ? { type: 'channel', handle } : null;
    }
    if (CHANNEL_ID_RE.test(token)) {
      return { type: 'channel', channelId: token };
    }
    return null;
  }

  if (parts[0].startsWith('@') && parts.length === 1) {
    const handle = normalizeHandle(parts[0]);
    return handle ? { type: 'channel', handle } : null;
  }

  return null;
}

function fromHttpsToWired(url) {
  const raw = unquoteUrl(url);
  let parsed;
  try {
    parsed = new URL(raw);
  } catch (_e) {
    return null;
  }
  if (!/^https?:$/i.test(parsed.protocol)) return null;
  if (!isConvertibleHost(parsed.hostname)) return null;
  return raw.replace(/^https?:/i, `${WIRED_SCHEME}:`);
}

function resolveWiredLink(rawUrl) {
  const raw = unquoteUrl(rawUrl);
  if (/^wiredmusic:\/\//i.test(raw)) return parseWiredLink(raw);
  const wired = fromHttpsToWired(raw);
  return wired ? parseWiredLink(wired) : null;
}

function formatWiredLink(parsed) {
  if (!parsed || typeof parsed !== 'object') return `${WIRED_SCHEME}://`;
  if (parsed.type === 'watch') {
    const base = `${WIRED_SCHEME}://watch/${parsed.videoId}`;
    const list = parsed.playlistId ? String(parsed.playlistId).trim() : '';
    return list && isWatchPlaylistContext(list) ? `${base}/${list}` : base;
  }
  if (parsed.type === 'playlist') {
    const base = `${WIRED_SCHEME}://playlist/${parsed.playlistId}`;
    return parsed.play ? `${base}/play` : base;
  }
  if (parsed.type === 'channel') {
    if (parsed.channelId) return `${WIRED_SCHEME}://channel/${parsed.channelId}`;
    if (parsed.handle) return `${WIRED_SCHEME}://channel/@${parsed.handle}`;
  }
  return `${WIRED_SCHEME}://`;
}

function toWiredLink(url) {
  const link = resolveWiredLink(url);
  return link ? formatWiredLink(link) : null;
}

function toMusicWebUrl(parsed) {
  if (!parsed || typeof parsed !== 'object') return 'https://music.youtube.com';
  if (parsed.type === 'watch') {
    const qs = new URLSearchParams({ v: parsed.videoId });
    if (parsed.playlistId && isWatchPlaylistContext(parsed.playlistId)) {
      qs.set('list', parsed.playlistId);
    }
    return `https://music.youtube.com/watch?${qs.toString()}`;
  }
  if (parsed.type === 'playlist') {
    return `https://music.youtube.com/playlist?list=${encodeURIComponent(parsed.playlistId)}`;
  }
  if (parsed.type === 'channel') {
    if (parsed.channelId) {
      return `https://music.youtube.com/channel/${encodeURIComponent(parsed.channelId)}`;
    }
    if (parsed.handle) {
      return `https://music.youtube.com/@${encodeURIComponent(parsed.handle)}`;
    }
  }
  return 'https://music.youtube.com';
}

function extractSharedLinkFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv) {
    if (typeof arg !== 'string') continue;
    const cleaned = unquoteUrl(arg);
    if (!/^wiredmusic:\/\//i.test(cleaned)) continue;
    if (parseWiredLink(cleaned)) return cleaned;
  }
  return null;
}

/**
 * Main-world script installed into music.youtube.com for:
 * 1) Rewriting YouTube Music share dialog URLs (`input#share-url`) + clipboard copies to `wiredmusic://...`
 * 2) Executing in-page YTM navigation & queue additions (`yt-navigate`, `/music/get_queue`, `yt-action`)
 */
function getMainWorldShareLinksScript(initialReplaceEnabled = true) {
  const initialFlag = initialReplaceEnabled !== false;
  return `(() => {
    window.__wmReplaceShareLinks = ${JSON.stringify(initialFlag)};
    if (window.__wmShareLinksInstalled) {
      if (typeof window.__wmRescanShareInputs === 'function') window.__wmRescanShareInputs();
      return;
    }
    window.__wmShareLinksInstalled = true;

    const SCHEME = 'wiredmusic';
    const VIDEO_RE = /^[A-Za-z0-9_-]{11}$/;
    const LIST_RE = /^[A-Za-z0-9_-]{2,128}$/;
    const CHAN_RE = /^UC[A-Za-z0-9_-]{20,24}$/;
    const HANDLE_RE = /^[A-Za-z0-9._-]{1,50}$/;
    const SHARE_SELECTOR = 'ytmusic-unified-share-panel-renderer input#share-url';

    function dec(v) {
      try { return decodeURIComponent(v); } catch (_e) { return v; }
    }
    function isSafeCtx(id) {
      const s = String(id || '').trim();
      return Boolean(s && LIST_RE.test(s) && !/^RD/i.test(s));
    }
    function normHandle(v) {
      if (!v) return null;
      const h = String(v).trim().replace(/^@+/, '');
      return HANDLE_RE.test(h) ? h : null;
    }
    function playlistBrowseId(playlistId) {
      const id = String(playlistId || '').trim();
      if (!id) return id;
      if (/^(VL|OLAK|RD|MP)/i.test(id)) return id;
      return 'VL' + id;
    }

    function toWiredCompact(rawInput) {
      const raw = String(rawInput || '').trim();
      if (!raw || raw.toLowerCase().startsWith(SCHEME + ':')) return null;
      let u;
      try { u = new URL(raw); } catch (_e) { return null; }
      if (!/^https?:$/i.test(u.protocol)) return null;
      const host = u.hostname.toLowerCase();
      const segs = u.pathname.split('/').map((s) => dec(s.trim())).filter(Boolean);

      if (host === 'youtu.be' || host === 'www.youtu.be') {
        const vid = segs[0] || '';
        if (!VIDEO_RE.test(vid)) return null;
        const list = (u.searchParams.get('list') || '').trim();
        return SCHEME + '://watch/' + vid + (isSafeCtx(list) ? '/' + list : '');
      }

      const isYtm = host === 'music.youtube.com' || host === 'www.music.youtube.com';
      const isYt = host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com';
      if (!isYtm && !isYt) return null;

      const head = (segs[0] || '').toLowerCase();
      if (head === 'watch') {
        const vid = (u.searchParams.get('v') || segs[1] || '').trim();
        if (!VIDEO_RE.test(vid)) return null;
        const list = (u.searchParams.get('list') || '').trim();
        return SCHEME + '://watch/' + vid + (isSafeCtx(list) ? '/' + list : '');
      }
      if (head === 'shorts' || head === 'embed') {
        const vid = (segs[1] || '').trim();
        return VIDEO_RE.test(vid) ? SCHEME + '://watch/' + vid : null;
      }
      if (head === 'playlist') {
        const list = (u.searchParams.get('list') || (segs[1] && segs[1].toLowerCase() !== 'play' ? segs[1] : '') || '').trim();
        if (!LIST_RE.test(list)) return null;
        const play = (segs[1] && segs[1].toLowerCase() === 'play') ||
          (segs[2] && segs[2].toLowerCase() === 'play') ||
          u.searchParams.get('play') === '1';
        return SCHEME + '://playlist/' + list + (play ? '/play' : '');
      }
      if (head === 'channel') {
        const token = (segs[1] || '').trim();
        if (token.startsWith('@')) {
          const h = normHandle(token);
          return h ? SCHEME + '://channel/@' + h : null;
        }
        return CHAN_RE.test(token) ? SCHEME + '://channel/' + token : null;
      }
      if (segs[0] && segs[0].startsWith('@')) {
        const h = normHandle(segs[0]);
        return h ? SCHEME + '://channel/@' + h : null;
      }
      return null;
    }

    function rewriteShareValue(raw) {
      const compact = toWiredCompact(raw);
      return compact || raw;
    }

    const inputProtoDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

    function syncInputDisplay(input) {
      if (!input || !inputProtoDesc || !inputProtoDesc.get || !inputProtoDesc.set) return;
      const cur = String(inputProtoDesc.get.call(input) || '');
      if (window.__wmReplaceShareLinks) {
        if (!cur.toLowerCase().startsWith(SCHEME + ':')) {
          const rewritten = rewriteShareValue(cur);
          if (rewritten !== cur) {
            input.__wmOriginalShareUrl = cur;
            inputProtoDesc.set.call(input, rewritten);
          }
        }
      } else if (cur.toLowerCase().startsWith(SCHEME + ':') && typeof input.__wmOriginalShareUrl === 'string') {
        inputProtoDesc.set.call(input, input.__wmOriginalShareUrl);
      }
    }

    function hookShareInput(input) {
      if (!input || input.__wmShareHooked) {
        syncInputDisplay(input);
        return;
      }
      input.__wmShareHooked = true;
      if (!inputProtoDesc || !inputProtoDesc.get || !inputProtoDesc.set) {
        if (window.__wmReplaceShareLinks) {
          const next = rewriteShareValue(input.value);
          if (next !== input.value) input.value = next;
        }
        return;
      }
      Object.defineProperty(input, 'value', {
        configurable: true,
        enumerable: true,
        get() {
          return inputProtoDesc.get.call(this);
        },
        set(nextVal) {
          const raw = String(nextVal == null ? '' : nextVal);
          if (!raw.toLowerCase().startsWith(SCHEME + ':')) {
            this.__wmOriginalShareUrl = raw;
          }
          const finalVal = window.__wmReplaceShareLinks ? rewriteShareValue(raw) : raw;
          inputProtoDesc.set.call(this, finalVal);
        },
      });
      syncInputDisplay(input);
    }

    function scanShareInputs() {
      document.querySelectorAll(SHARE_SELECTOR).forEach(hookShareInput);
    }
    window.__wmRescanShareInputs = scanShareInputs;

    function attachObserver() {
      const root = document.querySelector('ytmusic-app') || document.body || document.documentElement;
      if (!root) return;
      scanShareInputs();
      const obs = new MutationObserver(() => {
        if (window.__wmReplaceShareLinks) scanShareInputs();
      });
      obs.observe(root, { childList: true, subtree: true });
    }
    if (document.body) {
      attachObserver();
    } else {
      window.addEventListener('DOMContentLoaded', attachObserver, { once: true });
    }

    try {
      const clip = navigator.clipboard;
      if (clip && typeof clip.writeText === 'function' && !clip.__wmShareWrapped) {
        const origWriteText = clip.writeText.bind(clip);
        clip.writeText = (data) => {
          const raw = String(data == null ? '' : data);
          const next = window.__wmReplaceShareLinks ? rewriteShareValue(raw) : raw;
          return origWriteText(next);
        };
        clip.__wmShareWrapped = true;
      }
    } catch (_e) {}

    function isYtmStore(val) {
      return Boolean(val && typeof val === 'object' && typeof val.getState === 'function' && typeof val.dispatch === 'function');
    }

    function resolveYtmStore() {
      const qHost = document.querySelector('#queue');
      const qStore = qHost && qHost.queue && qHost.queue.store && qHost.queue.store.store;
      if (isYtmStore(qStore)) return qStore;
      const sels = ['ytmusic-app', 'ytmusic-app-layout > ytmusic-player-bar', 'ytmusic-player-bar'];
      for (let i = 0; i < sels.length; i += 1) {
        const el = document.querySelector(sels[i]);
        if (el && isYtmStore(el.store)) return el.store;
      }
      return null;
    }

    function dispatchQueueAddItems(store, items, index) {
      if (!items || !items.length) return;
      const qHost = document.querySelector('#queue');
      const queue = store.getState && store.getState() && store.getState().queue;
      const action = {
        type: 'ADD_ITEMS',
        payload: {
          nextQueueItemId: queue ? queue.nextQueueItemId : undefined,
          index,
          items,
          shuffleEnabled: queue && typeof queue.shuffleEnabled === 'boolean' ? queue.shuffleEnabled : false,
          shouldAssignIds: true,
        },
      };
      if (qHost && typeof qHost.dispatch === 'function') {
        qHost.dispatch(action);
      } else {
        store.dispatch(action);
      }
    }

    function dispatchYtNavigate(endpoint) {
      document.dispatchEvent(new CustomEvent('yt-navigate', { detail: { endpoint } }));
    }

    async function runDeeplinkAction(action, link) {
      if (!link || !link.type) throw new Error('Invalid link');

      if (link.type === 'watch') {
        if (action === 'play') {
          const watchEndpoint = {
            videoId: link.videoId,
            watchEndpointMusicSupportedConfigs: {
              watchEndpointMusicConfig: { musicVideoType: 'MUSIC_VIDEO_TYPE_ATV' },
            },
          };
          if (link.playlistId && isSafeCtx(link.playlistId)) {
            watchEndpoint.playlistId = link.playlistId;
          }
          dispatchYtNavigate({ watchEndpoint });
          return;
        }
        if (action === 'queue') {
          const store = resolveYtmStore();
          const state = store && store.getState ? store.getState() : null;
          const queue = state && state.queue ? state.queue : null;
          const queueContextParams = queue && queue.queueContextParams;
          const appEl = document.querySelector('ytmusic-app');
          const manager = appEl && appEl.networkManager;
          if (!store || !queueContextParams || !manager || typeof manager.fetch !== 'function') {
            throw new Error('Play a song first before adding to queue.');
          }
          const result = await manager.fetch('/music/get_queue', {
            queueContextParams,
            queueInsertPosition: 'INSERT_AT_END',
            videoIds: [link.videoId],
          });
          const items = result && Array.isArray(result.queueDatas)
            ? result.queueDatas.map((d) => d && d.content).filter(Boolean)
            : [];
          if (!items.length) throw new Error('Could not add this song to the queue.');
          const index = Array.isArray(queue.items) ? queue.items.length : 0;
          dispatchQueueAddItems(store, items, index);
          return;
        }
      }

      if (link.type === 'playlist') {
        if (action === 'play') {
          dispatchYtNavigate({
            watchEndpoint: {
              playlistId: link.playlistId,
              watchEndpointMusicSupportedConfigs: {
                watchEndpointMusicConfig: { musicVideoType: 'MUSIC_VIDEO_TYPE_ATV' },
              },
            },
          });
          return;
        }
        if (action === 'open') {
          dispatchYtNavigate({
            browseEndpoint: { browseId: playlistBrowseId(link.playlistId) },
          });
          return;
        }
        if (action === 'queue') {
          const bar = document.querySelector('ytmusic-app-layout > ytmusic-player-bar') ||
            document.querySelector('ytmusic-player-bar');
          if (!bar) throw new Error('Player bar not ready yet.');
          const store = resolveYtmStore();
          const index = store && store.getState && store.getState().queue && Array.isArray(store.getState().queue.items)
            ? store.getState().queue.items.length
            : 0;
          await new Promise((resolve, reject) => {
            const returnValue = [];
            bar.dispatchEvent(new CustomEvent('yt-action', {
              bubbles: true,
              cancelable: false,
              composed: true,
              detail: {
                actionName: 'yt-service-request',
                args: [
                  bar,
                  {
                    queueAddEndpoint: {
                      queueTarget: { playlistId: link.playlistId },
                      queueInsertPosition: 'INSERT_AT_END',
                    },
                  },
                ],
                optionalAction: false,
                returnValue,
              },
            }));
            const ajax = returnValue[0] && returnValue[0].ajaxPromise;
            if (!ajax || typeof ajax.then !== 'function') {
              reject(new Error('Could not queue this playlist.'));
              return;
            }
            ajax.then(
              (response) => {
                const items = response && response.data && Array.isArray(response.data.queueDatas)
                  ? response.data.queueDatas.map((d) => d && d.content).filter(Boolean)
                  : [];
                const liveStore = resolveYtmStore() || store;
                if (liveStore && items.length) {
                  dispatchQueueAddItems(liveStore, items, index);
                }
                resolve();
              },
              (err) => reject(new Error(err && err.message ? err.message : 'Playlist queue request failed.'))
            );
          });
          return;
        }
      }

      if (link.type === 'channel' && (action === 'open' || action === 'play')) {
        if (link.channelId) {
          dispatchYtNavigate({
            browseEndpoint: {
              browseId: link.channelId,
              canonicalBaseUrl: '/channel/' + link.channelId,
            },
          });
          return;
        }
        if (link.handle) {
          dispatchYtNavigate({
            urlEndpoint: {
              url: 'https://music.youtube.com/@' + encodeURIComponent(link.handle),
            },
          });
          return;
        }
      }

      throw new Error('Unsupported shared link action');
    }

    window.addEventListener('message', (event) => {
      if (!event || !event.data || typeof event.data !== 'object') return;
      if (event.data.source === 'wired-music-share-config') {
        window.__wmReplaceShareLinks = event.data.replaceShareLinks !== false;
        scanShareInputs();
        return;
      }
      if (event.data.source === 'wired-music-deeplink-exec') {
        const requestId = event.data.requestId;
        runDeeplinkAction(event.data.action, event.data.link)
          .then(() => {
            window.postMessage({ source: 'wired-music-deeplink-result', requestId, ok: true }, '*');
          })
          .catch((err) => {
            window.postMessage({
              source: 'wired-music-deeplink-result',
              requestId,
              ok: false,
              error: err && err.message ? err.message : 'Shared link action failed',
            }, '*');
          });
      }
    });
  })();`;
}

module.exports = {
  WIRED_SCHEME,
  DEFAULT_SHARED_LINKS_CONFIG,
  normalizeSharedLinksConfig,
  isWatchPlaylistContext,
  isRadioPlaylistId,
  playlistBrowseId,
  parseWiredLink,
  fromHttpsToWired,
  resolveWiredLink,
  formatWiredLink,
  toWiredLink,
  toMusicWebUrl,
  extractSharedLinkFromArgv,
  getMainWorldShareLinksScript,
};
