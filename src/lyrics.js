const https = require('node:https');

const DEFAULT_PROVIDERS = [
  { id: 'better-lyrics', name: 'Better Lyrics', enabled: true },
  { id: 'unison', name: 'Unison', enabled: true },
  { id: 'lrclib', name: 'LRCLib', enabled: true },
  { id: 'youtube-captions', name: 'YouTube Captions', enabled: true },
];

const DEFAULT_LYRICS_CONFIG = {
  enabled: true,
  autoOpenTab: true,
  preferWordSync: true,
  allowApproximate: true,
  showTimeCodes: false,
  activeLineBg: true,
  highlightStyle: 'fill', // 'highlight' | 'fill' | 'bar'
  betterLyricsApiKey: '',
  providers: DEFAULT_PROVIDERS.map((p) => ({ ...p })),
};

const CURRENT_VIDEO_ONLY_PROVIDERS = new Set(['youtube-captions']);
const CONCURRENT_START_WINDOW_MS = 280;
const DURATION_TOLERANCE_SEC = 15;
const UNISON_TITLE_THRESHOLD = 0.85;
const UNISON_ARTIST_THRESHOLD = 0.9;
const LRCLIB_ARTIST_THRESHOLD = 0.9;
const MIN_CAPTION_LINES = 2;

const NON_LYRIC_RE = /^[\s♪♫𝅘𝅥𝅮𝅘𝅥𝅯𝅘𝅥𝅰𝅘𝅥𝅱𝅘𝅥𝅲[\]()]*$|^\s*[[(][^\])]*[\])]\s*$/u;
const NOTE_EDGES_RE = /^[\s♪♫𝅘𝅥𝅮𝅘𝅥𝅯𝅘𝅥𝅰𝅘𝅥𝅱𝅘𝅥𝅲]+|[\s♪♫𝅘𝅥𝅮𝅘𝅥𝅯𝅘𝅥𝅰𝅘𝅥𝅱𝅘𝅥𝅲]+$/gu;

function normalizeHighlightStyle(val) {
  if (val === 'text-fill' || val === 'fill') return 'fill';
  if (val === 'progress-bar' || val === 'bar') return 'bar';
  if (val === 'highlight') return 'highlight';
  return DEFAULT_LYRICS_CONFIG.highlightStyle;
}

function normalizeLyricsConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const byId = new Map(DEFAULT_PROVIDERS.map((p) => [p.id, { ...p }]));
  const providers = [];
  if (Array.isArray(src.providers)) {
    for (const item of src.providers) {
      if (!item || typeof item.id !== 'string') continue;
      const base = byId.get(item.id);
      if (!base) continue;
      byId.delete(item.id);
      providers.push({
        id: base.id,
        name: base.name,
        enabled: item.enabled !== false,
      });
    }
  }
  for (const rem of byId.values()) {
    providers.push(rem);
  }

  return {
    enabled: src.enabled !== false,
    autoOpenTab: src.autoOpenTab !== false,
    preferWordSync: src.preferWordSync !== false,
    allowApproximate: src.allowApproximate !== false,
    showTimeCodes: Boolean(src.showTimeCodes),
    activeLineBg: src.activeLineBg !== false,
    highlightStyle: normalizeHighlightStyle(src.highlightStyle),
    betterLyricsApiKey:
      typeof src.betterLyricsApiKey === 'string' ? src.betterLyricsApiKey.trim() : '',
    providers,
  };
}

function decodeXmlEntities(str) {
  if (typeof str !== 'string' || !str) return '';
  return str
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec) || 32))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16) || 32));
}

// --- match.ts helpers ---
function stringSimilarity(a, b) {
  const x = String(a || '').toLowerCase().trim();
  const y = String(b || '').toLowerCase().trim();
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.95;

  const bigrams = (s) => {
    const map = new Map();
    for (let i = 0; i < s.length - 1; i += 1) {
      const g = s.slice(i, i + 2);
      map.set(g, (map.get(g) || 0) + 1);
    }
    return map;
  };

  const A = bigrams(x);
  const B = bigrams(y);
  let intersection = 0;
  for (const [g, n] of A) {
    const m = B.get(g);
    if (m) intersection += Math.min(n, m);
  }
  let total = 0;
  for (const n of A.values()) total += n;
  for (const n of B.values()) total += n;
  return total ? (2 * intersection) / total : 0;
}

function splitArtists(raw) {
  return String(raw || '')
    .split(/[&,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function artistMatchRatio(queryArtist, resultArtist) {
  const left = splitArtists(queryArtist);
  const right = splitArtists(resultArtist);
  if (!left.length || !right.length) return 0;
  let best = 0;
  for (const a of left) {
    for (const b of right) {
      best = Math.max(best, stringSimilarity(a, b));
    }
  }
  return best;
}

// --- progress.ts & timeline helpers ---
function wordProgress(word, timeMs) {
  if (!Number.isFinite(timeMs) || !Number.isFinite(word.timeMs) || timeMs < word.timeMs) return 0;
  if (word.durationMs === null || word.durationMs === undefined || !Number.isFinite(word.durationMs)) {
    return 0;
  }
  if (word.durationMs <= 0) return 1;
  return Math.min(1, (timeMs - word.timeMs) / word.durationMs);
}

function activeLineIndex(lines, timeMs) {
  if (!lines.length) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeMs <= timeMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function isLineActiveAt(line, timeMs) {
  if (!line || timeMs < line.timeMs) return false;
  if (line.durationMs !== null && line.durationMs !== undefined && Number.isFinite(line.durationMs) && line.durationMs >= 0) {
    return timeMs < line.timeMs + line.durationMs;
  }
  return true;
}

function activeLineIndices(lines, timeMs) {
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (isLineActiveAt(lines[i], timeMs)) out.push(i);
  }
  return out;
}

function primaryActiveLineIndex(lines, timeMs) {
  const active = activeLineIndices(lines, timeMs);
  if (active.length) return active[active.length - 1];
  if (!lines.length) return -1;
  if (timeMs < lines[0].timeMs) return -1;
  return activeLineIndex(lines, timeMs);
}

function activeWordIndex(words, timeMs) {
  if (!words || !words.length) return -1;
  if (timeMs < words[0].timeMs) return -1;
  let lo = 0;
  let hi = words.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].timeMs <= timeMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

// --- ttml.ts parser ---
function parseTtmlTime(raw) {
  if (raw == null || raw === '') return 0;
  const offset = String(raw).match(/^([\d.]+)(h|m|s|ms)$/i);
  if (offset) {
    const value = Number.parseFloat(offset[1]);
    const unit = offset[2].toLowerCase();
    if (unit === 'h') return Math.round(value * 3600000);
    if (unit === 'm') return Math.round(value * 60000);
    if (unit === 's') return Math.round(value * 1000);
    return Math.round(value);
  }

  const parts = String(raw)
    .split(':')
    .map((p) => p.replace(/[^0-9.]/g, ''));
  try {
    if (parts.length === 1) return Math.round(Number.parseFloat(parts[0]) * 1000);
    if (parts.length === 2) {
      const minutes = Number.parseInt(parts[0], 10);
      const seconds = Number.parseFloat(parts[1]);
      return Math.round(minutes * 60000 + seconds * 1000);
    }
    if (parts.length === 3) {
      const hours = Number.parseInt(parts[0], 10);
      const minutes = Number.parseInt(parts[1], 10);
      const seconds = Number.parseFloat(parts[2]);
      return Math.round(hours * 3600000 + minutes * 60000 + seconds * 1000);
    }
  } catch (_e) {
    return 0;
  }
  return 0;
}

function readTagAttr(attrs, name) {
  const re = new RegExp(`\\b${name}=(["'])([^"']*)\\1`, 'i');
  const m = re.exec(attrs || '');
  return m ? m[2] : undefined;
}

function stripXmlns(ttml) {
  return String(ttml || '').replace(/\sxmlns(?::\w+)?="[^"]*"/g, '');
}

const OPEN_SPAN_RE = /^<span\b([^>]*)>/i;
const CLOSE_SPAN = '</span>';

function findBalancedSpanEnd(inner, openEnd) {
  let depth = 1;
  let i = openEnd + 1;
  while (i < inner.length && depth > 0) {
    const nextOpen = inner.slice(i).search(/<span\b/i);
    const nextClose = inner.toLowerCase().indexOf(CLOSE_SPAN, i);
    if (nextClose < 0) return -1;

    const openAt = nextOpen < 0 ? Number.POSITIVE_INFINITY : i + nextOpen;
    if (openAt < nextClose) {
      depth += 1;
      const gt = inner.indexOf('>', openAt);
      i = gt < 0 ? inner.length : gt + 1;
      continue;
    }
    depth -= 1;
    if (depth === 0) return nextClose;
    i = nextClose + CLOSE_SPAN.length;
  }
  return -1;
}

function parseSpanWords(inner) {
  const words = [];
  let text = '';
  let i = 0;

  const appendPlain = (plain) => {
    const decoded = decodeXmlEntities(plain);
    if (!decoded) return;
    text += decoded;
    if (words.length) words[words.length - 1].text += decoded;
  };

  while (i < inner.length) {
    if (inner[i] !== '<') {
      const next = inner.indexOf('<', i);
      appendPlain(next < 0 ? inner.slice(i) : inner.slice(i, next));
      i = next < 0 ? inner.length : next;
      continue;
    }

    const open = OPEN_SPAN_RE.exec(inner.slice(i));
    if (open) {
      const attrs = open[1] || '';
      const openEnd = i + open[0].length - 1;
      const closeAt = findBalancedSpanEnd(inner, openEnd);
      if (closeAt < 0) {
        i += 1;
        continue;
      }
      const content = inner.slice(openEnd + 1, closeAt);
      i = closeAt + CLOSE_SPAN.length;

      const role = readTagAttr(attrs, 'ttm:role') ?? readTagAttr(attrs, 'role');
      if (role === 'x-translation') {
        continue;
      }
      if (role === 'x-bg') {
        const nested = parseSpanWords(content);
        text += nested.text;
        if (nested.words && nested.words.length) words.push(...nested.words);
        continue;
      }

      const begin = readTagAttr(attrs, 'begin');
      const end = readTagAttr(attrs, 'end');
      if (begin == null || end == null) {
        const nested = parseSpanWords(content);
        appendPlain(nested.text);
        if (nested.words && nested.words.length) words.push(...nested.words);
        continue;
      }

      const startMs = parseTtmlTime(begin);
      const endMs = parseTtmlTime(end);
      const leafRaw = content.includes('<span')
        ? parseSpanWords(content).text
        : decodeXmlEntities(content.replace(/<[^>]+>/g, ''));
      words.push({
        timeMs: startMs,
        text: leafRaw,
        durationMs: Math.max(0, endMs - startMs),
      });
      text += leafRaw;
      continue;
    }

    const gt = inner.indexOf('>', i);
    i = gt < 0 ? inner.length : gt + 1;
  }

  return words.length
    ? { text, words }
    : { text: text || decodeXmlEntities(inner.replace(/<[^>]+>/g, '')) };
}

function parseTtml(ttml) {
  if (typeof ttml !== 'string' || !ttml.includes('<p')) return [];
  const cleaned = stripXmlns(ttml);
  const lines = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let match;

  while ((match = pRe.exec(cleaned)) !== null) {
    const pAttrs = match[1] || '';
    const begin = readTagAttr(pAttrs, 'begin');
    if (begin == null) continue;
    const startMs = parseTtmlTime(begin);
    const endRaw = readTagAttr(pAttrs, 'end');
    const endMs = endRaw != null ? parseTtmlTime(endRaw) : null;
    const parsed = parseSpanWords(match[2] || '');
    const text = parsed.text.replace(/\s+/g, ' ').trim() || parsed.text;
    lines.push({
      timeMs: startMs,
      text,
      durationMs: endMs != null && endMs >= startMs ? endMs - startMs : null,
      ...(parsed.words && parsed.words.length ? { words: parsed.words } : {}),
    });
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].durationMs != null && Number.isFinite(lines[i].durationMs)) continue;
    const next = lines[i + 1];
    lines[i].durationMs = next ? Math.max(0, next.timeMs - lines[i].timeMs) : null;
  }

  if (lines[0] && lines[0].timeMs > 300) {
    lines.unshift({ timeMs: 0, text: '', durationMs: lines[0].timeMs });
  }

  return lines;
}

function ttmlHasWordSync(ttml) {
  return /<span\b[^>]*\bbegin="/i.test(String(ttml || ''));
}

// --- lrc.ts parser ---
const TIMESTAMP_RE = /^\[(\d+):(\d+)(?:[.:](\d+))?\]/;
const WORD_TIMESTAMP_RE = /<(\d+):(\d+)(?:[.:](\d+))?>/g;
const TAG_RE = /^\[(\w+):\s*(.+?)\s*\]$/;

function timestampToMs(minutes, seconds, frac) {
  const msPart = (frac || '0').padEnd(3, '0').slice(0, 3);
  return parseInt(minutes, 10) * 60000 + parseInt(seconds, 10) * 1000 + parseInt(msPart, 10);
}

function assignWordDurations(line) {
  const words = line.words;
  if (!words || !words.length) return;
  for (let i = 0; i < words.length; i += 1) {
    if (words[i + 1]) {
      words[i].durationMs = Math.max(0, words[i + 1].timeMs - words[i].timeMs);
      continue;
    }
    if (line.durationMs != null && Number.isFinite(line.durationMs)) {
      words[i].durationMs = Math.max(0, line.timeMs + line.durationMs - words[i].timeMs);
    } else {
      words[i].durationMs = null;
    }
  }
}

function assignDurations(lines) {
  for (let i = 0; i < lines.length; i += 1) {
    lines[i].durationMs = lines[i + 1] ? Math.max(0, lines[i + 1].timeMs - lines[i].timeMs) : null;
    assignWordDurations(lines[i]);
  }
}

function parseEnhancedWords(rest) {
  WORD_TIMESTAMP_RE.lastIndex = 0;
  if (!WORD_TIMESTAMP_RE.test(rest)) {
    return { text: rest.trim() };
  }

  WORD_TIMESTAMP_RE.lastIndex = 0;
  const markers = [];
  let match;
  while ((match = WORD_TIMESTAMP_RE.exec(rest)) !== null) {
    markers.push({
      index: match.index,
      end: match.index + match[0].length,
      timeMs: timestampToMs(match[1], match[2], match[3]),
    });
  }
  if (!markers.length) return { text: rest.trim() };

  const words = [];
  const prefix = rest.slice(0, markers[0].index);
  if (prefix.trim()) {
    words.push({
      timeMs: markers[0].timeMs,
      text: prefix,
      durationMs: null,
    });
  }

  for (let i = 0; i < markers.length; i += 1) {
    const start = markers[i].end;
    const end = i + 1 < markers.length ? markers[i + 1].index : rest.length;
    const text = rest.slice(start, end);
    if (!text.length && i < markers.length - 1) continue;
    words.push({
      timeMs: markers[i].timeMs,
      text: text.length ? text : ' ',
      durationMs: null,
    });
  }

  const text = words.map((w) => w.text).join('').replace(/\s+/g, ' ').trim();
  return words.length ? { text, words } : { text: rest.trim() };
}

function groupConcurrentLines(lines, windowMs = CONCURRENT_START_WINDOW_MS) {
  if (lines.length <= 1) {
    assignDurations(lines);
    return lines;
  }

  const grouped = [];
  let i = 0;
  while (i < lines.length) {
    const cluster = [lines[i]];
    let j = i + 1;
    while (j < lines.length && lines[j].timeMs - cluster[cluster.length - 1].timeMs <= windowMs) {
      cluster.push(lines[j]);
      j += 1;
    }

    if (cluster.length === 1) {
      grouped.push({
        timeMs: cluster[0].timeMs,
        text: cluster[0].text,
        durationMs: null,
        ...(cluster[0].parts ? { parts: cluster[0].parts } : {}),
        ...(cluster[0].words ? { words: cluster[0].words } : {}),
      });
    } else {
      const parts = cluster.map((c) => c.text).filter((t) => t.length > 0);
      grouped.push({
        timeMs: cluster[0].timeMs,
        text: parts.join('\n'),
        durationMs: null,
        ...(parts.length > 1 ? { parts } : {}),
      });
    }
    i = j;
  }

  assignDurations(grouped);
  return grouped;
}

function parseLrc(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const lines = [];
  let offset = 0;

  for (let raw of text.split(/\r?\n/)) {
    raw = raw.trim();
    if (!raw.startsWith('[')) continue;

    const stamps = [];
    let rest = raw;
    let match = rest.match(TIMESTAMP_RE);
    while (match) {
      stamps.push(timestampToMs(match[1], match[2], match[3]));
      rest = rest.slice(match[0].length);
      match = rest.match(TIMESTAMP_RE);
    }

    if (!stamps.length) {
      const tag = raw.match(TAG_RE);
      if (tag && tag[1] === 'offset') offset = parseInt(tag[2], 10) || 0;
      continue;
    }

    const parsed = parseEnhancedWords(rest);
    for (let s = 0; s < stamps.length; s += 1) {
      lines.push({
        timeMs: stamps[s],
        text: parsed.text,
        durationMs: null,
        ...(s === 0 && parsed.words ? { words: parsed.words.map((w) => ({ ...w })) } : {}),
      });
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  for (const line of lines) {
    line.timeMs += offset;
    if (line.words) {
      for (const word of line.words) word.timeMs += offset;
    }
  }

  const grouped = groupConcurrentLines(lines);

  const first = grouped[0];
  if (first && first.timeMs > 300) {
    grouped.unshift({
      timeMs: 0,
      text: '',
      durationMs: first.timeMs,
    });
    assignDurations(grouped);
  }

  return grouped;
}

function unquoteYamlString(raw) {
  const trimmed = String(raw || '').trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed);
    } catch (_e) {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function parseLrclibLyricsFile(yamlText) {
  if (typeof yamlText !== 'string' || !yamlText.includes('lines:')) return [];
  const rows = yamlText.split(/\r?\n/);
  const lines = [];
  let inLines = false;
  let inWords = false;
  let curLine = null;
  let curWord = null;

  const flushWord = () => {
    if (curWord && curLine && curWord.text && Number.isFinite(curWord.startMs)) {
      const endMs = Number.isFinite(curWord.endMs) ? curWord.endMs : curWord.startMs + 300;
      curLine.words.push({
        timeMs: curWord.startMs,
        text: curWord.text,
        durationMs: Math.max(0, endMs - curWord.startMs),
      });
    }
    curWord = null;
  };

  const flushLine = () => {
    flushWord();
    if (curLine && curLine.text && Number.isFinite(curLine.startMs)) {
      const endMs = Number.isFinite(curLine.endMs) ? curLine.endMs : null;
      lines.push({
        timeMs: curLine.startMs,
        text: curLine.text.trim(),
        durationMs: endMs != null && endMs >= curLine.startMs ? endMs - curLine.startMs : null,
        ...(curLine.words.length ? { words: curLine.words } : {}),
      });
    }
    curLine = null;
  };

  for (const rawRow of rows) {
    if (/^lines:\s*$/.test(rawRow)) {
      inLines = true;
      continue;
    }
    if (!inLines) continue;
    if (/^[a-zA-Z_]/.test(rawRow)) break;

    if (/^- text:\s*(.*)$/.test(rawRow)) {
      flushLine();
      inWords = false;
      curLine = {
        text: unquoteYamlString(rawRow.replace(/^- text:\s*/, '')),
        startMs: NaN,
        endMs: NaN,
        words: [],
      };
    } else if (/^\s+words:\s*$/.test(rawRow)) {
      inWords = true;
    } else if (/^\s+-\s+text:\s*(.*)$/.test(rawRow)) {
      flushWord();
      inWords = true;
      curWord = {
        text: unquoteYamlString(rawRow.replace(/^\s+-\s+text:\s*/, '')),
        startMs: NaN,
        endMs: NaN,
      };
    } else if (inWords && curWord && /^\s+start_ms:\s*(\d+)/.test(rawRow)) {
      curWord.startMs = parseInt(RegExp.$1, 10);
    } else if (inWords && curWord && /^\s+end_ms:\s*(\d+)/.test(rawRow)) {
      curWord.endMs = parseInt(RegExp.$1, 10);
    } else if (!inWords && curLine && /^\s+start_ms:\s*(\d+)/.test(rawRow)) {
      curLine.startMs = parseInt(RegExp.$1, 10);
    } else if (!inWords && curLine && /^\s+end_ms:\s*(\d+)/.test(rawRow)) {
      curLine.endMs = parseInt(RegExp.$1, 10);
    }
  }
  flushLine();

  if (lines[0] && lines[0].timeMs > 300) {
    lines.unshift({ timeMs: 0, text: '', durationMs: lines[0].timeMs });
  }
  return lines;
}

// --- youtube-captions.ts helpers ---
function baseLang(code) {
  return String(code || '').toLowerCase().split(/[-_]/)[0];
}

function pickCaptionTrack(tracks) {
  const manual = (Array.isArray(tracks) ? tracks : []).filter((t) => t && !t.isAuto && t.url);
  if (!manual.length) return null;
  const spoken = (tracks.find((t) => t && t.isAuto) || {}).languageCode;
  if (spoken) {
    const match = manual.find((t) => baseLang(t.languageCode) === baseLang(spoken));
    if (match) return match;
  }
  return manual[0];
}

function cleanCueText(raw) {
  return String(raw || '')
    .replace(/\n+/g, ' ')
    .replace(NOTE_EDGES_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseJson3Captions(payload) {
  const events = payload && Array.isArray(payload.events) ? payload.events : null;
  if (!events) return [];

  const lines = [];
  for (const ev of events) {
    if (!ev || typeof ev.tStartMs !== 'number' || !Array.isArray(ev.segs) || ev.aAppend) continue;
    const startMs = ev.tStartMs;
    const durationMs =
      typeof ev.dDurationMs === 'number' && ev.dDurationMs > 0 ? ev.dDurationMs : null;

    const segs = ev.segs.filter((s) => s && typeof s.utf8 === 'string');
    const text = cleanCueText(segs.map((s) => s.utf8).join(''));
    if (!text || NON_LYRIC_RE.test(text)) continue;

    const timed = segs.length > 1 && segs.slice(1).every((s) => typeof s.tOffsetMs === 'number');
    const words = [];
    if (timed) {
      for (let i = 0; i < segs.length; i += 1) {
        const wordText = String(segs[i].utf8).replace(/\n/g, ' ');
        if (!wordText.trim() && i < segs.length - 1) continue;
        const wordStart = startMs + (segs[i].tOffsetMs || 0);
        const wordEnd = segs[i + 1]
          ? startMs + (segs[i + 1].tOffsetMs || 0)
          : durationMs != null
            ? startMs + durationMs
            : wordStart;
        words.push({ timeMs: wordStart, text: wordText, durationMs: Math.max(0, wordEnd - wordStart) });
      }
    }

    lines.push({
      timeMs: startMs,
      text,
      durationMs,
      ...(words.length > 1 ? { words } : {}),
    });
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].durationMs != null && Number.isFinite(lines[i].durationMs)) continue;
    const next = lines[i + 1];
    lines[i].durationMs = next ? Math.max(0, next.timeMs - lines[i].timeMs) : null;
  }
  if (lines[0] && lines[0].timeMs > 300) {
    lines.unshift({ timeMs: 0, text: '', durationMs: lines[0].timeMs });
  }
  return lines;
}

function normalizeCaptionCase(lines) {
  const textual = lines.filter((l) => l.text && l.text.trim());
  const letters = textual.map((l) => l.text).join('');
  if (!/[a-z]/i.test(letters) || letters !== letters.toUpperCase()) return lines;
  const sentence = (s) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s);
  return lines.map((l) => ({
    ...l,
    text: sentence(l.text),
    ...(l.words
      ? {
          words: l.words.map((w, i) => ({
            ...w,
            text: i === 0 ? sentence(w.text) : w.text.toLowerCase(),
          })),
        }
      : {}),
  }));
}

// --- lrclib.ts helpers ---
function lrcLibTitleVariants(title) {
  const out = [];
  const push = (s) => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    if (t && !out.includes(t)) out.push(t);
  };
  const stripSuffix = (s) =>
    String(s || '')
      .replace(/\s*[([][^)\]]*[)\]]\s*$/g, '')
      .replace(/\s*(?:feat|ft)\.?\s.*$/i, '');

  push(title);
  const parts = String(title || '').split(/\s+[-–—/|]\s+/);
  for (const part of parts) {
    push(part);
    push(stripSuffix(part));
  }
  push(stripSuffix(title));
  return out.slice(0, 5);
}

function rankLrcLibHits(hits, info) {
  const hasSynced = (hit) => Boolean((hit.syncedLyrics && hit.syncedLyrics.trim()) || hit.lyricsfile);
  const targetDur = Number(info.durationSec) || 0;
  return (Array.isArray(hits) ? hits : [])
    .map((hit) => ({
      hit,
      artistRatio: artistMatchRatio(info.artist, hit.artistName || ''),
      durationDelta: Math.abs((Number(hit.duration) || 0) - targetDur),
    }))
    .filter((row) => row.artistRatio > LRCLIB_ARTIST_THRESHOLD)
    .sort((a, b) => {
      const aExact = a.durationDelta <= DURATION_TOLERANCE_SEC ? 0 : 1;
      const bExact = b.durationDelta <= DURATION_TOLERANCE_SEC ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      const aSynced = hasSynced(a.hit) ? 0 : 1;
      const bSynced = hasSynced(b.hit) ? 0 : 1;
      if (aSynced !== bSynced) return aSynced - bSynced;
      if (a.durationDelta !== b.durationDelta) return a.durationDelta - b.durationDelta;
      return b.artistRatio - a.artistRatio;
    });
}

// --- track.ts check ---
function shouldSkipTrack(info) {
  if (!info || !info.videoId || !String(info.title || '').trim()) return 'Missing track metadata';
  if (info.isLive || info.isLiveContent) return 'Live content';
  if (!String(info.artist || '').trim()) return 'Missing artist';
  const dur = Number(info.durationSec ?? info.duration) || 0;
  if (!dur || dur < 5) return 'Track too short';
  const type = String(info.musicVideoType || '');
  if (type.includes('PODCAST') || type.includes('EPISODE')) return 'Podcast';
  return null;
}

function httpGetText(url, extraHeaders = {}, timeoutMs = 9000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      reject(err);
      return;
    }
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'GET',
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'WiredMusic/3.1.1 (https://github.com/Wired-Lain/Wired-Music)',
          ...extraHeaders,
        },
      },
      (res) => {
        if (
          [301, 302, 303, 307, 308].includes(res.statusCode || 0) &&
          res.headers.location
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          httpGetText(nextUrl, extraHeaders, timeoutMs).then(resolve, reject);
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Lyrics API timed out')));
    req.on('error', reject);
    req.end();
  });
}

class WiredLyricsManager {
  constructor(initialConfig = {}, options = {}) {
    this.config = normalizeLyricsConfig(initialConfig);
    this.cache = new Map();
    this.fetchTextFn = typeof options.fetchTextFn === 'function' ? options.fetchTextFn : httpGetText;
  }

  getConfig() {
    return normalizeLyricsConfig(this.config);
  }

  clearCache() {
    this.cache.clear();
  }

  updateConfig(patch) {
    const prev = this.config;
    const next = normalizeLyricsConfig({ ...prev, ...(patch || {}) });
    const providersChanged = JSON.stringify(prev.providers) !== JSON.stringify(next.providers);
    const keyChanged = prev.betterLyricsApiKey !== next.betterLyricsApiKey;
    const modeChanged =
      prev.preferWordSync !== next.preferWordSync ||
      prev.allowApproximate !== next.allowApproximate;

    this.config = next;
    if (providersChanged || keyChanged || modeChanged) {
      this.clearCache();
    }
    return this.getConfig();
  }

  async _fetchBetterLyrics(info, outcome) {
    const baseQuery = { s: info.title, a: info.artist };
    if (info.durationSec > 0) baseQuery.d = String(Math.round(info.durationSec));
    if (info.videoId) baseQuery.videoId = info.videoId;

    const apiKey = this.config.betterLyricsApiKey.trim();
    const request = (qObj) => {
      const qs = new URLSearchParams(qObj);
      return this.fetchTextFn(
        `https://lyrics-api.boidu.dev/getLyrics?${qs.toString()}`,
        apiKey ? { 'X-API-Key': apiKey } : {}
      );
    };

    let res = await (info.album ? request({ ...baseQuery, al: info.album }) : request(baseQuery));
    if (res.statusCode === 401 && !apiKey && info.album) {
      res = await request(baseQuery);
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      if (res.statusCode === 401) {
        outcome.betterLyricsMiss = apiKey ? 'invalid-key' : 'uncached';
        return null;
      }
      if (res.statusCode === 404) {
        outcome.betterLyricsMiss = 'not-found';
        return null;
      }
      if (res.statusCode === 429) {
        outcome.betterLyricsMiss = 'rate-limited';
        return null;
      }
      throw new Error(`Better Lyrics HTTP ${res.statusCode}`);
    }

    const data = JSON.parse(res.body || '{}');
    const ttml = data && typeof data.ttml === 'string' ? data.ttml.trim() : '';
    if (!ttml) {
      outcome.betterLyricsMiss = 'not-found';
      return null;
    }

    const lines = parseTtml(ttml);
    if (!lines.length) {
      outcome.betterLyricsMiss = 'not-found';
      return null;
    }
    const hasWordSync = ttmlHasWordSync(ttml) || lines.some((l) => Boolean(l.words && l.words.length));
    return {
      title: info.title,
      artists: splitArtists(info.artist),
      lines,
      inexact: false,
      provider: 'better-lyrics',
      providerName: 'Better Lyrics',
      hasWordSync,
      syncLevel: hasWordSync ? 'syllable' : 'line',
    };
  }

  async _fetchUnison(info) {
    const softMiss = (s) => s === 404 || s === 401 || s === 429;
    const isAcceptableHit = (hit) => {
      if (!hit) return false;
      if (stringSimilarity(info.title, hit.song || '') < UNISON_TITLE_THRESHOLD) return false;
      if (artistMatchRatio(info.artist, hit.artist || '') < UNISON_ARTIST_THRESHOLD) return false;
      if (info.durationSec > 0 && hit.duration > 0) {
        if (Math.abs(hit.duration - Math.round(info.durationSec)) > DURATION_TOLERANCE_SEC) return false;
      }
      return true;
    };

    const fetchHit = async (qObj) => {
      const qs = new URLSearchParams(qObj);
      const res = await this.fetchTextFn(`https://unison.boidu.dev/lyrics?${qs.toString()}`, {});
      if (res.statusCode < 200 || res.statusCode >= 300) {
        if (softMiss(res.statusCode)) return null;
        throw new Error(`Unison HTTP ${res.statusCode}`);
      }
      const env = JSON.parse(res.body || '{}');
      const hit = env && env.data;
      return hit && hit.lyrics && hit.lyrics.trim() && hit.format ? hit : null;
    };

    const toResult = (hit, inexact) => {
      const lyrics = hit.lyrics ? hit.lyrics.trim() : '';
      if (!lyrics || !hit.format) return null;
      const artists = splitArtists(hit.artist || info.artist);
      const title = hit.song || info.title;
      const hasWords = (ls) => ls.some((l) => Boolean(l.words && l.words.length));
      const attrUrl = hit.id
        ? `https://unison.boidu.dev/song/${encodeURIComponent(String(hit.id))}`
        : 'https://unison.boidu.dev';

      if (hit.format === 'ttml') {
        const lines = parseTtml(lyrics);
        if (!lines.length) return null;
        const wordy = ttmlHasWordSync(lyrics) || hasWords(lines);
        return {
          title,
          artists,
          lines,
          inexact,
          provider: 'unison',
          providerName: 'Unison',
          hasWordSync: wordy,
          syncLevel: hit.syncType === 'richsync' || wordy ? 'syllable' : 'line',
          attributionUrl: attrUrl,
        };
      }
      if (hit.format === 'lrc') {
        const lines = parseLrc(lyrics);
        if (!lines.length) return null;
        const wordy = hasWords(lines);
        return {
          title,
          artists,
          lines,
          inexact,
          provider: 'unison',
          providerName: 'Unison',
          hasWordSync: wordy,
          syncLevel: wordy ? 'word' : 'line',
          attributionUrl: attrUrl,
        };
      }
      return {
        title,
        artists,
        plain: lyrics,
        inexact,
        provider: 'unison',
        providerName: 'Unison',
        hasWordSync: false,
        syncLevel: 'plain',
        attributionUrl: attrUrl,
      };
    };

    if (info.videoId) {
      const byVideo = await fetchHit({ v: info.videoId });
      if (byVideo) return toResult(byVideo, false);
    }

    const meta = { song: info.title, artist: info.artist };
    if (info.durationSec > 0) meta.duration = String(Math.round(info.durationSec));
    if (info.album) meta.album = info.album;
    const direct = await fetchHit(meta);
    if (direct && isAcceptableHit(direct)) return toResult(direct, false);

    // Search fallback
    const sqs = new URLSearchParams({ song: info.title, artist: info.artist, limit: '8' });
    const sRes = await this.fetchTextFn(`https://unison.boidu.dev/lyrics/search?${sqs.toString()}`, {});
    if (sRes.statusCode < 200 || sRes.statusCode >= 300) {
      if (softMiss(sRes.statusCode)) return null;
      throw new Error(`Unison search HTTP ${sRes.statusCode}`);
    }
    const sEnv = JSON.parse(sRes.body || '{}');
    const ok = (Array.isArray(sEnv.data) ? sEnv.data : []).filter(isAcceptableHit);
    if (!ok.length) return null;

    const target = info.durationSec > 0 ? Math.round(info.durationSec) : null;
    const candidate =
      target == null
        ? ok[0]
        : [...ok].sort((a, b) => {
            const da = Math.abs((a.duration || 0) - target);
            const db = Math.abs((b.duration || 0) - target);
            if (da !== db) return da - db;
            return (b.matchScore ?? b.effectiveScore ?? 0) - (a.matchScore ?? a.effectiveScore ?? 0);
          })[0];

    let full = candidate;
    if (!candidate.lyrics || !candidate.lyrics.trim()) {
      full = candidate.videoId ? await fetchHit({ v: candidate.videoId }) : null;
      if (!full && candidate.id != null) {
        const idRes = await this.fetchTextFn(
          `https://unison.boidu.dev/lyrics/${encodeURIComponent(String(candidate.id))}`,
          {}
        );
        if (idRes.statusCode >= 200 && idRes.statusCode < 300) {
          const idEnv = JSON.parse(idRes.body || '{}');
          full = idEnv && idEnv.data && idEnv.data.lyrics ? idEnv.data : null;
        }
      }
    }
    return full && isAcceptableHit(full) ? toResult(full, true) : null;
  }

  async _fetchLrclib(info) {
    const pooled = new Map();
    const collect = (hits) => {
      for (const hit of Array.isArray(hits) ? hits : []) {
        if (hit && hit.id != null && !pooled.has(hit.id)) pooled.set(hit.id, hit);
      }
    };
    const searchApi = async (paramsObj) => {
      const qs = new URLSearchParams(paramsObj);
      const res = await this.fetchTextFn(`https://lrclib.net/api/search?${qs.toString()}`, {});
      if (res.statusCode < 200 || res.statusCode >= 300) {
        throw new Error(`LRCLib HTTP ${res.statusCode}`);
      }
      const data = JSON.parse(res.body || '[]');
      if (!Array.isArray(data)) throw new Error('LRCLib: expected array');
      return data;
    };
    const hasSynced = (hit) => Boolean((hit.syncedLyrics && hit.syncedLyrics.trim()) || hit.lyricsfile);
    const hasGoodSyncedHit = () => {
      const best = rankLrcLibHits([...pooled.values()], info)[0];
      return Boolean(best && best.durationDelta <= DURATION_TOLERANCE_SEC && hasSynced(best.hit));
    };

    for (const title of lrcLibTitleVariants(info.title)) {
      const params = { artist_name: info.artist, track_name: title };
      if (info.album && title === info.title) params.album_name = info.album;
      collect(await searchApi(params));
      if (hasGoodSyncedHit()) break;
    }

    if (!pooled.size && this.config.allowApproximate) {
      collect(await searchApi({ q: info.title }));
    }

    const ranked = rankLrcLibHits([...pooled.values()], info);
    const best = ranked[0];
    if (!best) return null;
    const isExact = best.durationDelta <= DURATION_TOLERANCE_SEC;
    if (!isExact && !this.config.allowApproximate) return null;

    const hit = best.hit;
    if (hit.instrumental) return null;
    const synced = hit.syncedLyrics ? hit.syncedLyrics.trim() : '';
    const plain = hit.plainLyrics ? hit.plainLyrics.trim() : '';
    if (!synced && !plain && !hit.lyricsfile) return null;

    let lines = hit.lyricsfile ? parseLrclibLyricsFile(hit.lyricsfile) : [];
    if (!lines.length && synced) lines = parseLrc(synced);
    const hasWordSync = Boolean(lines.some((l) => Boolean(l.words && l.words.length)));

    return {
      title: hit.trackName,
      artists: splitArtists(hit.artistName),
      ...(lines.length ? { lines } : {}),
      ...(plain ? { plain } : {}),
      inexact: !isExact,
      provider: 'lrclib',
      providerName: 'LRCLib',
      hasWordSync,
      syncLevel: hasWordSync ? 'word' : lines.length ? 'line' : 'plain',
    };
  }

  async _fetchYouTubeCaptions(info) {
    const picked = pickCaptionTrack(info.captionTracks);
    if (!picked) return null;
    const url = new URL(picked.url);
    url.searchParams.set('fmt', 'json3');
    const res = await this.fetchTextFn(url.toString(), {});
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`YouTube captions HTTP ${res.statusCode}`);
    }
    const payload = res.body ? JSON.parse(res.body) : null;
    const lines = normalizeCaptionCase(parseJson3Captions(payload));
    if (lines.filter((l) => l.text && l.text.trim()).length < MIN_CAPTION_LINES) return null;
    const hasWordSync = lines.some((l) => Boolean(l.words && l.words.length));
    return {
      title: info.title,
      artists: splitArtists(info.artist),
      lines,
      inexact: false,
      provider: 'youtube-captions',
      providerName: 'YouTube Captions',
      hasWordSync,
      syncLevel: hasWordSync ? 'word' : 'line',
    };
  }

  async fetchLyricsForTrack(rawTrack, options = {}) {
    const info = {
      videoId: rawTrack && rawTrack.videoId ? String(rawTrack.videoId).trim() : '',
      title: rawTrack && rawTrack.title ? String(rawTrack.title).trim() : '',
      artist: rawTrack && rawTrack.artist ? String(rawTrack.artist).trim() : '',
      album: rawTrack && rawTrack.album ? String(rawTrack.album).trim() : '',
      durationSec: Number(rawTrack && (rawTrack.durationSec ?? rawTrack.duration)) || 0,
      musicVideoType: rawTrack && rawTrack.musicVideoType ? String(rawTrack.musicVideoType) : '',
      isLiveContent: Boolean(rawTrack && (rawTrack.isLiveContent || rawTrack.isLive)),
      isAd: Boolean(rawTrack && rawTrack.isAd),
      captionTracks: Array.isArray(rawTrack && rawTrack.captionTracks) ? rawTrack.captionTracks : [],
    };

    if (info.isAd) {
      return { status: 'skipped', videoId: info.videoId, result: null, skipReason: 'Ad' };
    }
    const skipReason = shouldSkipTrack(info);
    if (skipReason) {
      return { status: 'skipped', videoId: info.videoId, result: null, skipReason };
    }

    const prefetch = Boolean(options && options.prefetch);
    if (this.cache.has(info.videoId)) {
      const cached = this.cache.get(info.videoId);
      if (prefetch || !cached.partial) {
        return cached;
      }
    }

    const isTimed = (r) => Boolean(r && Array.isArray(r.lines) && r.lines.length > 0);
    const isPlainOnly = (r) => Boolean(r && r.plain && r.plain.trim() && (!r.lines || !r.lines.length));
    const isWordSynced = (r) =>
      isTimed(r) && (Boolean(r.hasWordSync) || r.lines.some((l) => Boolean(l.words && l.words.length)));

    const outcome = {
      status: 'empty',
      videoId: info.videoId,
      result: null,
      betterLyricsMiss: null,
      partial: false,
    };
    let timedFallback = null;
    let plainFallback = null;

    for (const prov of this.config.providers) {
      if (!prov || !prov.enabled) continue;
      if (prefetch && CURRENT_VIDEO_ONLY_PROVIDERS.has(prov.id)) {
        outcome.partial = true;
        continue;
      }

      let result = null;
      try {
        if (prov.id === 'better-lyrics') {
          result = await this._fetchBetterLyrics(info, outcome);
        } else if (prov.id === 'unison') {
          result = await this._fetchUnison(info);
        } else if (prov.id === 'lrclib') {
          result = await this._fetchLrclib(info);
        } else if (prov.id === 'youtube-captions') {
          result = await this._fetchYouTubeCaptions(info);
        }
      } catch (_e) {
        // Soft fail to next provider
      }

      if (isTimed(result)) {
        if (!this.config.preferWordSync || isWordSynced(result)) {
          outcome.status = 'ready';
          outcome.result = result;
          break;
        }
        if (!timedFallback) timedFallback = result;
        continue;
      }
      if (isPlainOnly(result) && !plainFallback) {
        plainFallback = result;
      }
    }

    if (!outcome.result) {
      const fallback = timedFallback || plainFallback;
      if (fallback) {
        outcome.status = 'ready';
        outcome.result = fallback;
      }
    }

    this.cache.set(info.videoId, outcome);
    while (this.cache.size > 40) {
      const oldestKey = this.cache.keys().next().value;
      if (!oldestKey) break;
      this.cache.delete(oldestKey);
    }
    return outcome;
  }
}

module.exports = {
  DEFAULT_LYRICS_CONFIG,
  normalizeLyricsConfig,
  stringSimilarity,
  artistMatchRatio,
  wordProgress,
  activeLineIndex,
  isLineActiveAt,
  activeLineIndices,
  primaryActiveLineIndex,
  activeWordIndex,
  parseTtmlTime,
  parseTtml,
  ttmlHasWordSync,
  parseLrc,
  parseLrclibLyricsFile,
  pickCaptionTrack,
  parseJson3Captions,
  normalizeCaptionCase,
  lrcLibTitleVariants,
  rankLrcLibHits,
  shouldSkipTrack,
  WiredLyricsManager,
};
