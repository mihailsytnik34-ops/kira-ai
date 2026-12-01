import { localEngine, getLocalBlobUrl, getCachedLocalBlobUrl } from './localEngine';

const SERVER_URL_KEY = 'kira_disk_server_url';
const REMOTE_TOKEN_KEY = 'kira_disk_remote_token';

let currentMode = null; // 'server' | 'local'
let serverBase = ''; // '' for same-origin or 'https://...' for custom remote server

function getRemoteToken() {
  return sessionStorage.getItem(REMOTE_TOKEN_KEY) || '';
}

function setRemoteToken(tok) {
  if (tok) sessionStorage.setItem(REMOTE_TOKEN_KEY, tok);
  else sessionStorage.removeItem(REMOTE_TOKEN_KEY);
}

function normalizeServerUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function apiUrl(path) {
  return `${serverBase}${path}`;
}

async function request(path, options = {}) {
  const remoteTok = serverBase ? getRemoteToken() : '';
  const res = await fetch(apiUrl(path), {
    credentials: serverBase ? 'omit' : 'include',
    headers: {
      ...(options.body && !(options.body instanceof Blob) && !(options.body instanceof ArrayBuffer)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(remoteTok ? { Authorization: `Bearer ${remoteTok}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (res.status === 401) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data.error || 'Требуется авторизация');
    err.status = 401;
    err.authRequired = data.authRequired;
    throw err;
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data.error || `Ошибка сервера (${res.status})`);
    err.status = res.status;
    throw err;
  }

  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res;
}

async function pingServer(base) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const res = await fetch(`${base}/api/health`, {
      signal: ctrl.signal,
      cache: 'no-store'
    });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return false;
    const data = await res.json();
    return Boolean(data && data.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function detectMode() {
  if (currentMode) return currentMode;
  const saved = normalizeServerUrl(localStorage.getItem(SERVER_URL_KEY));
  if (saved) {
    const ok = await pingServer(saved);
    if (ok) {
      serverBase = saved;
      currentMode = 'server';
      return currentMode;
    }
  }
  const sameOriginOk = await pingServer('');
  if (sameOriginOk) {
    serverBase = '';
    currentMode = 'server';
    return currentMode;
  }
  serverBase = '';
  currentMode = 'local';
  return currentMode;
}

export const api = {
  detectMode,
  getMode: () => currentMode || 'local',
  getServerUrl: () => localStorage.getItem(SERVER_URL_KEY) || '',

  async testAndSaveServerUrl(url) {
    const clean = normalizeServerUrl(url);
    if (!clean) {
      localStorage.removeItem(SERVER_URL_KEY);
      currentMode = null;
      serverBase = '';
      await detectMode();
      return { mode: currentMode, serverUrl: '' };
    }
    const ok = await pingServer(clean);
    if (!ok) {
      throw new Error('Не удалось подключиться к серверу. Проверьте адрес и доступность (HTTPS).');
    }
    localStorage.setItem(SERVER_URL_KEY, clean);
    serverBase = clean;
    currentMode = 'server';
    return { mode: 'server', serverUrl: clean };
  },

  // Auth
  async authStatus() {
    await detectMode();
    return currentMode === 'local' ? localEngine.authStatus() : request('/api/auth/status');
  },
  async login(password) {
    await detectMode();
    if (currentMode === 'local') return localEngine.login(password);
    const res = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ password }) });
    if (res.sessionToken) setRemoteToken(res.sessionToken);
    return res;
  },
  async logout() {
    await detectMode();
    setRemoteToken('');
    return currentMode === 'local' ? localEngine.logout() : request('/api/auth/logout', { method: 'POST' });
  },

  // Files & Folders
  async listFiles(params = {}) {
    await detectMode();
    if (currentMode === 'local') return localEngine.listFiles(params);
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/api/files?${qs.toString()}`);
  },
  async getFolderTree() {
    await detectMode();
    return currentMode === 'local' ? localEngine.getFolderTree() : request('/api/folders/tree');
  },
  async createFolder(name, parentId) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.createFolder(name, parentId)
      : request('/api/folders', { method: 'POST', body: JSON.stringify({ name, parentId }) });
  },
  async createTextFile(name, parentId, content = '') {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.createTextFile(name, parentId, content)
      : request('/api/files/text', { method: 'POST', body: JSON.stringify({ name, parentId, content }) });
  },
  async getTextContent(id) {
    await detectMode();
    return currentMode === 'local' ? localEngine.getTextContent(id) : request(`/api/files/${id}/content`);
  },
  async saveTextContent(id, content) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.saveTextContent(id, content)
      : request(`/api/files/${id}/content`, { method: 'PUT', body: JSON.stringify({ content }) });
  },
  async renameItem(id, name) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.renameItem(id, name)
      : request(`/api/files/${id}/rename`, { method: 'PATCH', body: JSON.stringify({ name }) });
  },
  async moveItems(ids, targetParentId) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.moveItems(ids, targetParentId)
      : request('/api/files/move', { method: 'POST', body: JSON.stringify({ ids, targetParentId }) });
  },
  async copyItem(id, targetParentId) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.copyItem(id, targetParentId)
      : request(`/api/files/${id}/copy`, { method: 'POST', body: JSON.stringify({ targetParentId }) });
  },
  async toggleStar(id) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.toggleStar(id)
      : request(`/api/files/${id}/star`, { method: 'PATCH' });
  },
  async trashItems(ids) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.trashItems(ids)
      : request('/api/files/trash', { method: 'POST', body: JSON.stringify({ ids }) });
  },
  async restoreItems(ids) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.restoreItems(ids)
      : request('/api/files/restore', { method: 'POST', body: JSON.stringify({ ids }) });
  },
  async deletePermanently(ids) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.deletePermanently(ids)
      : request('/api/files/delete', { method: 'POST', body: JSON.stringify({ ids }) });
  },
  async emptyTrash() {
    await detectMode();
    return currentMode === 'local' ? localEngine.emptyTrash() : request('/api/trash/empty', { method: 'POST' });
  },

  // Meta (folder color + tags), Secret Vault & Duplicates
  async updateItemMeta(id, meta) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.updateItemMeta(id, meta)
      : request(`/api/files/${id}/meta`, { method: 'PATCH', body: JSON.stringify(meta) });
  },
  async setVaultStatus(ids, inVault) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.setVaultStatus(ids, inVault)
      : request('/api/files/vault', { method: 'POST', body: JSON.stringify({ ids, inVault }) });
  },
  async findDuplicates() {
    await detectMode();
    return currentMode === 'local' ? localEngine.findDuplicates() : request('/api/duplicates');
  },
  async setupVaultPin(pin) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.setupVaultPin(pin)
      : request('/api/vault/setup', { method: 'POST', body: JSON.stringify({ pin }) });
  },
  async verifyVaultPin(pin) {
    await detectMode();
    return currentMode === 'local'
      ? localEngine.verifyVaultPin(pin)
      : request('/api/vault/verify', { method: 'POST', body: JSON.stringify({ pin }) });
  },

  // Share
  async createShare(id, opts) {
    await detectMode();
    if (currentMode === 'local') {
      throw new Error('Публичные ссылки доступны при подключённом сервере (Настройки → Синхронизация).');
    }
    return request(`/api/files/${id}/share`, { method: 'POST', body: JSON.stringify(opts) });
  },
  async revokeShare(id) {
    await detectMode();
    if (currentMode === 'local') return { item: null };
    return request(`/api/files/${id}/share`, { method: 'DELETE' });
  },

  // Public Share
  getPublicShare: (token, accessToken = '') =>
    request(`/api/public/${token}`, {
      headers: accessToken ? { 'x-share-token': accessToken } : {}
    }),
  verifyPublicShare: (token, password) =>
    request(`/api/public/${token}/verify`, {
      method: 'POST',
      body: JSON.stringify({ password })
    }),

  // Storage & Settings
  async getStorage() {
    await detectMode();
    return currentMode === 'local' ? localEngine.getStorage() : request('/api/storage');
  },
  async getSettings() {
    await detectMode();
    if (currentMode === 'local') return (await localEngine.authStatus()).settings;
    return request('/api/settings');
  },
  async updateSettings(patch) {
    await detectMode();
    if (currentMode === 'local') return localEngine.updateSettings(patch);
    const res = await request('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) });
    if (res.sessionToken) setRemoteToken(res.sessionToken);
    return res;
  },

  async exportEncryptedBackup(backupPassword) {
    await detectMode();
    if (currentMode === 'local') {
      return localEngine.exportEncryptedBackup(backupPassword);
    }
    throw new Error('Экспорт .kiravault работает в автономном режиме; на сервере используйте «Скачать ZIP» или копируйте папку storage/.');
  },

  async importEncryptedBackup(file, backupPassword) {
    await detectMode();
    if (currentMode === 'local') {
      return localEngine.importEncryptedBackup(file, backupPassword);
    }
    throw new Error('Импорт .kiravault доступен в автономном режиме.');
  },

  // File URLs (works for both Server Mode & Local IndexedDB Mode!)
  rawUrl(idOrItem, download = false) {
    const id = typeof idOrItem === 'string' ? idOrItem : idOrItem?.id;
    const blobId = typeof idOrItem === 'object' ? idOrItem?.blobId : null;
    if (currentMode === 'local') {
      return getCachedLocalBlobUrl(blobId) || '';
    }
    const qs = new URLSearchParams();
    if (download) qs.set('download', '1');
    const tok = serverBase ? getRemoteToken() : '';
    if (tok) qs.set('auth', tok);
    const q = qs.toString();
    return apiUrl(`/api/files/${id}/raw${q ? `?${q}` : ''}`);
  },

  async resolveFileUrl(item, download = false) {
    await detectMode();
    if (currentMode === 'local') {
      return getLocalBlobUrl(item.id);
    }
    return this.rawUrl(item, download);
  },

  async triggerFileDownload(item) {
    const url = await this.resolveFileUrl(item, true);
    if (!url) throw new Error('Файл недоступен');
    const a = document.createElement('a');
    a.href = url;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  publicRawUrl: (token, { download = false, childId = '', access = '' } = {}) => {
    const qs = new URLSearchParams();
    if (download) qs.set('download', '1');
    if (childId) qs.set('childId', childId);
    if (access) qs.set('access', access);
    const s = qs.toString();
    return apiUrl(`/api/public/${token}/raw${s ? `?${s}` : ''}`);
  },
  publicZipUrl: (token, access = '') =>
    apiUrl(`/api/public/${token}/zip${access ? `?access=${encodeURIComponent(access)}` : ''}`),

  async downloadZip(ids, archiveName = 'Kira-Disk') {
    await detectMode();
    if (currentMode === 'local') {
      return localEngine.downloadZip(ids, archiveName);
    }
    const res = await fetch(apiUrl('/api/download/zip'), {
      method: 'POST',
      credentials: serverBase ? 'omit' : 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, archiveName })
    });
    if (!res.ok) throw new Error('Не удалось сформировать архив');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archiveName}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  async uploadFileChunked(file, opts = {}) {
    await detectMode();
    if (currentMode === 'local') {
      return localEngine.uploadFileChunked(file, opts);
    }

    const { parentId = null, relativePath = '', onProgress, signal } = opts;
    const init = await request('/api/upload/init', {
      method: 'POST',
      signal,
      body: JSON.stringify({
        name: file.name,
        size: file.size,
        mimeType: file.type || '',
        parentId,
        relativePath
      })
    });

    const { uploadId, chunkSize } = init;
    const total = file.size;
    let uploaded = 0;
    const startTime = Date.now();

    try {
      if (total === 0) {
        onProgress?.({ uploaded: 0, total: 0, percent: 100, speed: 0 });
      } else {
        let index = 0;
        for (let offset = 0; offset < total; offset += chunkSize) {
          if (signal?.aborted) throw new DOMException('Отменено', 'AbortError');
          const slice = file.slice(offset, Math.min(offset + chunkSize, total));
          const res = await fetch(apiUrl(`/api/upload/chunk/${uploadId}?index=${index}`), {
            method: 'POST',
            credentials: serverBase ? 'omit' : 'include',
            signal,
            headers: { 'Content-Type': 'application/octet-stream' },
            body: slice
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Ошибка загрузки фрагмента');
          }
          uploaded = Math.min(offset + chunkSize, total);
          const elapsedSec = Math.max((Date.now() - startTime) / 1000, 0.1);
          const speed = uploaded / elapsedSec;
          onProgress?.({
            uploaded,
            total,
            percent: Math.round((uploaded / total) * 100),
            speed
          });
          index += 1;
        }
      }

      const done = await request(`/api/upload/complete/${uploadId}`, {
        method: 'POST',
        signal
      });
      return done.item;
    } catch (err) {
      fetch(apiUrl(`/api/upload/${uploadId}`), {
        method: 'DELETE',
        credentials: serverBase ? 'omit' : 'include'
      }).catch(() => {});
      throw err;
    }
  }
};
