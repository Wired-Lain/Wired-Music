const AD_BLOCK_CSS = `
  #player-ads,
  ytmusic-ad-slot,
  ytmusic-promoted-sparkles-web-renderer,
  .ytp-ad-module,
  .ytp-ad-overlay-container,
  .ytp-ad-player-overlay,
  .ytp-ad-player-overlay-layout,
  .ytp-ad-image-overlay,
  ytmusic-mealbar-promo-renderer,
  ytmusic-statement-banner-renderer {
    display: none !important;
  }

  .html5-video-player.ad-showing video,
  .html5-video-player.ad-interrupting video {
    opacity: 0 !important;
  }
`;

const AD_BLOCK_URL_FILTERS = [
  '*://*.doubleclick.net/*',
  '*://*.googlesyndication.com/*',
  '*://*.googleadservices.com/*',
  '*://*.googletagservices.com/*',
  '*://*.google-analytics.com/*',
  '*://*.adservice.google.com/*',
  '*://music.youtube.com/pagead/*',
  '*://www.youtube.com/pagead/*',
  '*://music.youtube.com/ptracking*',
  '*://www.youtube.com/ptracking*',
  '*://music.youtube.com/api/stats/ads*',
  '*://www.youtube.com/api/stats/ads*',
  '*://music.youtube.com/get_midroll_info*',
  '*://www.youtube.com/get_midroll_info*',
];

/**
 * Registers session-level network blocking for dedicated ad and telemetry endpoints.
 */
function setupNetworkAdblock(ses) {
  if (!ses || !ses.webRequest || ses.__wiredAdblockRegistered) return;
  ses.__wiredAdblockRegistered = true;

  ses.webRequest.onBeforeRequest({ urls: AD_BLOCK_URL_FILTERS }, (_details, callback) => {
    callback({ cancel: true });
  });
}

/**
 * Returns the main-world script injected at document_start to prune ad metadata
 * from YouTube Music API responses, JSON payloads, and initial SSR objects.
 */
function getMainWorldAdblockScript() {
  return `(() => {
    if (window.__WIRED_ADBLOCK_INSTALLED__) return;
    window.__WIRED_ADBLOCK_INSTALLED__ = true;

    const AD_KEYS = [
      'adPlacements',
      'playerAds',
      'adSlots',
      'adBreakParams',
      'adBreakHeartbeatParams',
    ];

    const UI_AD_KEYS = new Set([
      'adSlotRenderer',
      'promotedSparklesWebRenderer',
      'mealbarPromoRenderer',
      'statementBannerRenderer',
    ]);

    const API_PRUNE_RE = /\\/youtubei\\/v1\\/(player|next|get_watch|browse|search)(\\?|$)/;
    const UI_PRUNE_RE = /\\/youtubei\\/v1\\/(browse|next|search)(\\?|$)/;
    const AD_BREAK_PATH = '/youtubei/v1/player/ad_break';

    function isPlainObject(val) {
      return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
    }

    function hasAdRelatedKeys(obj) {
      if (!isPlainObject(obj)) return false;
      for (let i = 0; i < AD_KEYS.length; i++) {
        if (AD_KEYS[i] in obj) return true;
      }
      return (
        'playerResponse' in obj ||
        'watchNextResponse' in obj ||
        'auxiliaryUi' in obj
      );
    }

    function prunePlayerObject(obj) {
      if (!obj || typeof obj !== 'object') return obj;

      if (Array.isArray(obj)) {
        if (obj.length <= 12) {
          for (let i = 0; i < obj.length; i++) {
            if (isPlainObject(obj[i]) && hasAdRelatedKeys(obj[i])) {
              prunePlayerObject(obj[i]);
            }
          }
        }
        return obj;
      }

      for (let i = 0; i < AD_KEYS.length; i++) {
        const key = AD_KEYS[i];
        if (key in obj) {
          delete obj[key];
        }
      }

      if (obj.auxiliaryUi && obj.auxiliaryUi.messageRenderers) {
        delete obj.auxiliaryUi.messageRenderers.bkaEnforcementMessageViewModel;
      }

      if (isPlainObject(obj.playerResponse)) {
        prunePlayerObject(obj.playerResponse);
      }
      if (isPlainObject(obj.watchNextResponse)) {
        prunePlayerObject(obj.watchNextResponse);
      }

      return obj;
    }

    function hasUiAdKey(item) {
      if (!isPlainObject(item)) return false;
      for (const k of UI_AD_KEYS) {
        if (k in item) return true;
      }
      return false;
    }

    function pruneBrowseAds(node, depth = 0) {
      if (!node || typeof node !== 'object' || depth > 8) return node;

      if (Array.isArray(node)) {
        let writeIdx = 0;
        for (let i = 0; i < node.length; i++) {
          const item = node[i];
          if (hasUiAdKey(item)) continue;
          if (item && typeof item === 'object') {
            pruneBrowseAds(item, depth + 1);
          }
          node[writeIdx++] = item;
        }
        node.length = writeIdx;
        return node;
      }

      if ('mealbarPromoRenderer' in node) delete node.mealbarPromoRenderer;
      if ('statementBannerRenderer' in node) delete node.statementBannerRenderer;
      if ('adSlotRenderer' in node) delete node.adSlotRenderer;
      if ('promotedSparklesWebRenderer' in node) delete node.promotedSparklesWebRenderer;

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length; i++) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') {
          pruneBrowseAds(val, depth + 1);
        }
      }

      return node;
    }

    // 1. JSON.parse hook (catches streamed multipart/mixed chunks & inline hydration)
    const origParse = JSON.parse;
    JSON.parse = function wiredJsonParse() {
      const parsed = origParse.apply(this, arguments);
      try {
        if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed)) {
            if (parsed.length <= 12) prunePlayerObject(parsed);
          } else if (hasAdRelatedKeys(parsed)) {
            prunePlayerObject(parsed);
          }
        }
      } catch (_err) {
        // Keep parsed output intact on unexpected structures
      }
      return parsed;
    };

    // 2. window.fetch hook
    if (typeof window.fetch === 'function') {
      const origFetch = window.fetch;
      window.fetch = async function wiredFetch(input) {
        let url = '';
        try {
          url = typeof input === 'string' ? input : (input && input.url) || '';
        } catch (_e) {
          url = '';
        }

        if (url.includes(AD_BREAK_PATH)) {
          return new Response('{}', {
            status: 200,
            statusText: 'OK',
            headers: { 'content-type': 'application/json; charset=UTF-8' },
          });
        }

        const res = await origFetch.apply(this, arguments);
        if (!url || !API_PRUNE_RE.test(url)) {
          return res;
        }

        const contentType = (res.headers && res.headers.get('content-type')) || '';
        if (!contentType.toLowerCase().includes('application/json')) {
          return res;
        }

        let rawText = '';
        try {
          rawText = await res.text();
          const data = origParse(rawText);
          prunePlayerObject(data);
          if (UI_PRUNE_RE.test(url)) {
            pruneBrowseAds(data, 0);
          }

          const headers = new Headers(res.headers);
          headers.delete('content-length');
          headers.delete('content-encoding');

          return new Response(JSON.stringify(data), {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        } catch (_err) {
          if (rawText) {
            return new Response(rawText, {
              status: res.status,
              statusText: res.statusText,
              headers: res.headers,
            });
          }
          return res;
        }
      };
    }

    // 3. XMLHttpRequest hook
    if (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype) {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      const responseTextDesc = Object.getOwnPropertyDescriptor(
        XMLHttpRequest.prototype,
        'responseText'
      );
      const responseDesc = Object.getOwnPropertyDescriptor(
        XMLHttpRequest.prototype,
        'response'
      );

      XMLHttpRequest.prototype.open = function wiredXhrOpen(_method, url) {
        try {
          this._wmUrl = typeof url === 'string' ? url : String(url || '');
        } catch (_e) {
          this._wmUrl = '';
        }
        return origOpen.apply(this, arguments);
      };

      XMLHttpRequest.prototype.send = function wiredXhrSend() {
        const url = this._wmUrl || '';
        if (url.includes(AD_BREAK_PATH)) {
          try {
            Object.defineProperty(this, 'status', { configurable: true, get: () => 200 });
            Object.defineProperty(this, 'readyState', { configurable: true, get: () => 4 });
            Object.defineProperty(this, 'responseText', { configurable: true, get: () => '{}' });
            Object.defineProperty(this, 'response', {
              configurable: true,
              get: () => (this.responseType === 'json' ? {} : '{}'),
            });
            queueMicrotask(() => {
              if (typeof this.onreadystatechange === 'function') this.onreadystatechange();
              if (typeof this.onload === 'function') this.onload();
              this.dispatchEvent(new Event('readystatechange'));
              this.dispatchEvent(new ProgressEvent('load'));
              this.dispatchEvent(new ProgressEvent('loadend'));
            });
            return;
          } catch (_e) {
            // Fall through to normal XHR if defining properties fails
          }
        }

        if (API_PRUNE_RE.test(url)) {
          const self = this;
          let cachedRaw;
          let cachedPrunedText;
          let cachedPrunedObj;

          if (responseTextDesc && typeof responseTextDesc.get === 'function') {
            try {
              Object.defineProperty(self, 'responseText', {
                configurable: true,
                get() {
                  const raw = responseTextDesc.get.call(self);
                  if (self.readyState !== 4 || !raw) return raw;
                  if (raw === cachedRaw && cachedPrunedText !== undefined) {
                    return cachedPrunedText;
                  }
                  cachedRaw = raw;
                  try {
                    const parsed = origParse(raw);
                    prunePlayerObject(parsed);
                    if (UI_PRUNE_RE.test(url)) pruneBrowseAds(parsed, 0);
                    cachedPrunedText = JSON.stringify(parsed);
                    return cachedPrunedText;
                  } catch (_err) {
                    cachedPrunedText = raw;
                    return raw;
                  }
                },
              });
            } catch (_e) {}
          }

          if (responseDesc && typeof responseDesc.get === 'function') {
            try {
              Object.defineProperty(self, 'response', {
                configurable: true,
                get() {
                  const origVal = responseDesc.get.call(self);
                  if (self.readyState !== 4 || !origVal) return origVal;
                  if (self.responseType === 'json' && typeof origVal === 'object') {
                    if (cachedPrunedObj) return cachedPrunedObj;
                    try {
                      prunePlayerObject(origVal);
                      if (UI_PRUNE_RE.test(url)) pruneBrowseAds(origVal, 0);
                      cachedPrunedObj = origVal;
                    } catch (_err) {}
                    return origVal;
                  }
                  if (
                    (self.responseType === '' || self.responseType === 'text') &&
                    typeof origVal === 'string'
                  ) {
                    try {
                      const parsed = origParse(origVal);
                      prunePlayerObject(parsed);
                      if (UI_PRUNE_RE.test(url)) pruneBrowseAds(parsed, 0);
                      return JSON.stringify(parsed);
                    } catch (_err) {
                      return origVal;
                    }
                  }
                  return origVal;
                },
              });
            } catch (_e) {}
          }
        }

        return origSend.apply(this, arguments);
      };
    }

    // 4. Hook window.ytInitialPlayerResponse and window.ytInitialData
    function hookInitialGlobal(propName, pruneUi) {
      try {
        const existingDesc = Object.getOwnPropertyDescriptor(window, propName);
        if (existingDesc && existingDesc.configurable === false) return;

        let storedValue = window[propName];
        if (storedValue && typeof storedValue === 'object') {
          prunePlayerObject(storedValue);
          if (pruneUi) pruneBrowseAds(storedValue, 0);
        }

        Object.defineProperty(window, propName, {
          configurable: true,
          enumerable: true,
          get() {
            return storedValue;
          },
          set(nextVal) {
            if (nextVal && typeof nextVal === 'object') {
              try {
                prunePlayerObject(nextVal);
                if (pruneUi) pruneBrowseAds(nextVal, 0);
              } catch (_e) {}
            }
            storedValue = nextVal;
          },
        });
      } catch (_err) {
        // Ignore if global property cannot be redefined
      }
    }

    hookInitialGlobal('ytInitialPlayerResponse', false);
    hookInitialGlobal('ytInitialData', true);
  })();`;
}

module.exports = {
  AD_BLOCK_CSS,
  setupNetworkAdblock,
  getMainWorldAdblockScript,
};
