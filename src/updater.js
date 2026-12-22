const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const https = require('node:https');
const { spawn } = require('node:child_process');

const GITHUB_OWNER = 'Wired-Lain';
const GITHUB_REPO = 'Wired-Music';
const GITHUB_REPO_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const RELEASES_LIST_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases?per_page=15`;

function parseVersionParts(ver) {
  const clean = String(ver || '')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0];
  if (!clean) return [0, 0, 0];
  const parts = clean.split('.').map((n) => {
    const parsed = parseInt(n, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function compareVersions(vA, vB) {
  const a = parseVersionParts(vA);
  const b = parseVersionParts(vB);
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

function httpsGetJson(url, userAgent, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': userAgent,
          Accept: 'application/vnd.github+json',
        },
        timeout: 20000,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (
          status >= 300 &&
          status < 400 &&
          res.headers.location &&
          redirectsLeft > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          resolve(httpsGetJson(nextUrl, userAgent, redirectsLeft - 1));
          return;
        }

        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (status === 404) {
            resolve({ notFound: true, status });
            return;
          }
          if (status < 200 || status >= 300) {
            reject(new Error(`GitHub API returned HTTP ${status}`));
            return;
          }
          try {
            resolve({ notFound: false, status, data: JSON.parse(body) });
          } catch (err) {
            reject(new Error(`Invalid JSON from GitHub: ${err.message}`));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('GitHub update check timed out'));
    });
    req.on('error', reject);
  });
}

function downloadFileWithProgress(
  url,
  destPath,
  userAgent,
  onProgress,
  redirectsLeft = 5
) {
  return new Promise((resolve, reject) => {
    const partPath = `${destPath}.part`;

    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': userAgent,
          Accept: 'application/octet-stream',
        },
        timeout: 60000,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (
          status >= 300 &&
          status < 400 &&
          res.headers.location &&
          redirectsLeft > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          resolve(
            downloadFileWithProgress(
              nextUrl,
              destPath,
              userAgent,
              onProgress,
              redirectsLeft - 1
            )
          );
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`Download failed with HTTP ${status}`));
          return;
        }

        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        try {
          if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
        } catch (_e) {}

        const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
        let downloadedBytes = 0;
        let lastEmittedPct = -1;

        const fileStream = fs.createWriteStream(partPath);

        res.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          if (totalBytes > 0 && typeof onProgress === 'function') {
            const pct = Math.min(99, Math.floor((downloadedBytes / totalBytes) * 100));
            if (pct !== lastEmittedPct) {
              lastEmittedPct = pct;
              onProgress(pct);
            }
          }
        });

        fileStream.on('finish', () => {
          fileStream.close((closeErr) => {
            if (closeErr) {
              reject(closeErr);
              return;
            }
            try {
              if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
              fs.renameSync(partPath, destPath);
              resolve(destPath);
            } catch (renameErr) {
              reject(renameErr);
            }
          });
        });

        const failAndCleanup = (err) => {
          try {
            fileStream.destroy();
          } catch (_e) {}
          try {
            if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
          } catch (_e) {}
          reject(err);
        };

        res.on('error', failAndCleanup);
        fileStream.on('error', failAndCleanup);
        res.pipe(fileStream);
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Update download timed out'));
    });
    req.on('error', reject);
  });
}

function isValidWindowsExecutable(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size <= 1024 * 1024) return false;
    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(2);
    const bytesRead = fs.readSync(fd, header, 0, 2, 0);
    fs.closeSync(fd);
    return bytesRead === 2 && header[0] === 0x4d && header[1] === 0x5a;
  } catch (_err) {
    return false;
  }
}

function isValidInstallerFile(filePath, platform = process.platform) {
  if (!filePath) return false;
  if (platform === 'win32') {
    return isValidWindowsExecutable(filePath);
  }
  if (platform === 'darwin') {
    try {
      if (!String(filePath).toLowerCase().endsWith('.dmg')) return false;
      const stat = fs.statSync(filePath);
      return stat.size > 5 * 1024 * 1024;
    } catch (_err) {
      return false;
    }
  }
  return false;
}

function selectReleaseAsset(assets, platform = process.platform, arch = process.arch) {
  if (!Array.isArray(assets) || assets.length === 0) return null;

  if (platform === 'win32') {
    return (
      assets.find((a) => {
        const name = String(a && a.name ? a.name : '').toLowerCase();
        return (
          name.endsWith('.exe') &&
          !name.includes('uninstaller') &&
          !name.includes('blockmap')
        );
      }) || null
    );
  }

  if (platform === 'darwin') {
    const dmgs = assets.filter((a) => {
      const name = String(a && a.name ? a.name : '').toLowerCase();
      return name.endsWith('.dmg') && !name.includes('blockmap');
    });
    if (dmgs.length === 0) return null;

    if (arch === 'arm64') {
      const armMatch = dmgs.find((a) =>
        /(arm64|apple[-_ ]?silicon|aarch64)/i.test(String(a && a.name ? a.name : ''))
      );
      if (armMatch) return armMatch;
    } else if (arch === 'x64') {
      const x64Match = dmgs.find((a) =>
        /(x64|intel|amd64)/i.test(String(a && a.name ? a.name : ''))
      );
      if (x64Match) return x64Match;
    }

    const universalMatch = dmgs.find((a) =>
      /universal/i.test(String(a && a.name ? a.name : ''))
    );
    return universalMatch || dmgs[0] || null;
  }

  return null;
}

function isReleaseTagForPlatform(tagName, platform = process.platform) {
  const tag = String(tagName || '').trim().toLowerCase();
  if (!tag) return false;
  if ((platform === 'win32' || platform === 'darwin') && /-android$/.test(tag)) return false;
  if (platform === 'win32' && /-(mac|macos|darwin)$/.test(tag)) return false;
  if (platform === 'darwin' && /-(win|windows)$/.test(tag)) return false;
  return true;
}

function selectLatestReleaseForPlatform(
  releases,
  platform = process.platform,
  arch = process.arch
) {
  if (!Array.isArray(releases) || releases.length === 0) return null;

  let best = null;
  for (const release of releases) {
    if (!release || release.draft === true || release.prerelease === true) continue;
    const tag = String(release.tag_name || '').trim();
    if (!tag || !isReleaseTagForPlatform(tag, platform)) continue;
    const asset = selectReleaseAsset(release.assets, platform, arch);
    if (!asset) continue;
    const version = tag.replace(/^v/i, '').trim();
    if (!best || compareVersions(version, best.version) > 0) {
      best = { release, asset, version };
    }
  }
  return best;
}

/**
 * Checks GitHub Releases for new Wired Music installers and runs in-app updates.
 */
class AppUpdater {
  constructor(
    currentVersion,
    { onStatusChange, platform = process.platform, arch = process.arch } = {}
  ) {
    this.currentVersion = String(currentVersion || '4.1.0').replace(/^v/i, '');
    this.onStatusChange = typeof onStatusChange === 'function' ? onStatusChange : null;
    this.platform = platform;
    this.arch = arch;
    this.userAgent = `Wired-Music/${this.currentVersion}`;
    this._checking = false;
    this._downloading = false;

    this.state = {
      currentVersion: this.currentVersion,
      status: 'idle',
      latestVersion: '',
      releaseName: '',
      releaseNotes: '',
      releaseUrl: `${GITHUB_REPO_URL}/releases`,
      downloadUrl: '',
      assetName: '',
      assetSize: 0,
      downloadProgress: 0,
      downloadedPath: '',
      lastCheckedAt: null,
      error: '',
    };
  }

  _emit() {
    if (this.onStatusChange) {
      this.onStatusChange(this.getStatus());
    }
  }

  getStatus() {
    return { ...this.state };
  }

  async checkForUpdates({ silent = false } = {}) {
    if (this._checking || this._downloading) {
      return this.getStatus();
    }

    this._checking = true;
    this.state.status = 'checking';
    this.state.error = '';
    this._emit();

    try {
      const result = await httpsGetJson(RELEASES_LIST_API, this.userAgent);
      this.state.lastCheckedAt = Date.now();

      if (result.notFound || !Array.isArray(result.data) || result.data.length === 0) {
        this.state.status = 'up-to-date';
        this.state.latestVersion = this.currentVersion;
        this.state.error = '';
        this._emit();
        return this.getStatus();
      }

      const matched = selectLatestReleaseForPlatform(
        result.data,
        this.platform,
        this.arch
      );
      const release = matched ? matched.release : null;
      const installerAsset = matched ? matched.asset : null;
      const latestVersion = matched ? matched.version : '';

      if (latestVersion && compareVersions(latestVersion, this.currentVersion) > 0) {
        this.state.status = 'available';
        this.state.latestVersion = latestVersion;
        this.state.releaseName =
          String(release.name || `Wired Music v${latestVersion}`).trim();
        this.state.releaseNotes = String(release.body || '').trim().slice(0, 2000);
        this.state.releaseUrl =
          String(release.html_url || `${GITHUB_REPO_URL}/releases`).trim();
        this.state.downloadUrl = installerAsset
          ? String(installerAsset.browser_download_url || '')
          : '';
        const defaultFallbackName =
          this.platform === 'darwin' ? 'wired-update.dmg' : 'wired-update.exe';
        this.state.assetName = installerAsset
          ? String(installerAsset.name || defaultFallbackName)
          : '';
        this.state.assetSize = installerAsset
          ? Number(installerAsset.size || 0)
          : 0;
        this.state.downloadProgress = 0;
        this.state.downloadedPath = '';
      } else {
        this.state.status = 'up-to-date';
        this.state.latestVersion = latestVersion || this.currentVersion;
        this.state.releaseName = '';
        this.state.releaseNotes = '';
        this.state.downloadUrl = '';
        this.state.assetName = '';
        this.state.assetSize = 0;
      }

      this._emit();
      return this.getStatus();
    } catch (err) {
      if (silent) {
        this.state.status = 'idle';
        this.state.error = '';
      } else {
        this.state.status = 'error';
        this.state.error = (err && err.message) || 'Could not check for updates.';
      }
      this._emit();
      return this.getStatus();
    } finally {
      this._checking = false;
    }
  }

  async downloadUpdate() {
    if (this._downloading) return this.getStatus();
    if (!this.state.downloadUrl) {
      this.state.status = 'error';
      this.state.error =
        this.platform === 'darwin'
          ? 'No macOS installer (.dmg) was found on this release. Open GitHub to download manually.'
          : 'No Windows installer (.exe) was found on this release. Open GitHub to download manually.';
      this._emit();
      return this.getStatus();
    }

    this._downloading = true;
    this.state.status = 'downloading';
    this.state.downloadProgress = 0;
    this.state.error = '';
    this._emit();

    const defaultFallbackName =
      this.platform === 'darwin' ? 'wired-update.dmg' : 'wired-update.exe';
    const safeName =
      path.basename(this.state.assetName || defaultFallbackName).replace(/[^a-zA-Z0-9._ -]/g, '_') ||
      defaultFallbackName;
    const destPath = path.join(os.tmpdir(), 'wired-music-update', safeName);

    try {
      await downloadFileWithProgress(
        this.state.downloadUrl,
        destPath,
        this.userAgent,
        (pct) => {
          this.state.downloadProgress = pct;
          this._emit();
        }
      );

      if (!isValidInstallerFile(destPath, this.platform)) {
        try {
          if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
        } catch (_e) {}
        throw new Error('Downloaded update file failed installer verification.');
      }

      this.state.status = 'ready';
      this.state.downloadProgress = 100;
      this.state.downloadedPath = destPath;
      this._emit();
      return this.getStatus();
    } catch (err) {
      this.state.status = 'error';
      this.state.error = (err && err.message) || 'Update download failed.';
      this.state.downloadProgress = 0;
      this.state.downloadedPath = '';
      this._emit();
      return this.getStatus();
    } finally {
      this._downloading = false;
    }
  }

  installUpdate(onBeforeQuit) {
    const target = this.state.downloadedPath;
    if (!target || !fs.existsSync(target)) {
      this.state.status = 'error';
      this.state.error = 'Downloaded installer file not found. Please download again.';
      this._emit();
      return { ok: false, error: this.state.error };
    }

    try {
      if (this.platform === 'darwin') {
        const child = spawn('open', [target], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();

        if (typeof onBeforeQuit === 'function') {
          setTimeout(() => {
            onBeforeQuit();
          }, 350);
        }
        return { ok: true };
      }

      const child = spawn(target, [], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();

      if (typeof onBeforeQuit === 'function') {
        onBeforeQuit();
      }
      return { ok: true };
    } catch (err) {
      this.state.status = 'error';
      this.state.error = `Could not launch installer: ${err.message}`;
      this._emit();
      return { ok: false, error: this.state.error };
    }
  }
}

module.exports = {
  GITHUB_OWNER,
  GITHUB_REPO,
  GITHUB_REPO_URL,
  LATEST_RELEASE_API,
  RELEASES_LIST_API,
  compareVersions,
  selectReleaseAsset,
  isReleaseTagForPlatform,
  selectLatestReleaseForPlatform,
  isValidInstallerFile,
  AppUpdater,
};
