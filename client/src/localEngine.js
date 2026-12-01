import {
  hashPasswordPBKDF2,
  verifyPasswordPBKDF2,
  deriveAesKey,
  randomSaltBase64,
  encryptBlobRecord,
  decryptBlobRecord,
  createEncryptedVaultBackup,
  decryptVaultBackup,
  blobToBase64,
  base64ToBlob
} from './utils/crypto';
import { exportExtraAppState, importExtraAppState } from './utils/organizerStore';

const DB_NAME = 'kira_disk_local_v1';
const DB_VERSION = 1;
const META_STORE = 'meta';
const BLOB_STORE = 'blobs';
const ATTEMPTS_KEY = 'kira_local_login_attempts';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000;

const SAMPLE_SVG_MOUNTAIN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="55%" stop-color="#1e3a8a"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
    <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#312e81"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="url(#sky)"/>
  <circle cx="920" cy="210" r="85" fill="#fde68a" opacity="0.92"/>
  <circle cx="920" cy="210" r="130" fill="#fbbf24" opacity="0.2"/>
  <path d="M0 560 L260 310 L470 480 L740 240 L1020 470 L1200 350 L1200 800 L0 800 Z" fill="url(#m1)"/>
  <path d="M0 640 L210 470 L410 590 L650 400 L940 610 L1200 490 L1200 800 L0 800 Z" fill="url(#m2)"/>
  <text x="64" y="736" fill="#f8fafc" opacity="0.82" font-family="system-ui, sans-serif" font-size="30" font-weight="600">Kira Disk • Горный рассвет</text>
</svg>`;

const SAMPLE_SVG_NEBULA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
  <defs>
    <radialGradient id="g1" cx="30%" cy="35%" r="60%">
      <stop offset="0%" stop-color="#ffdb4d" stop-opacity="0.85"/>
      <stop offset="45%" stop-color="#f97316" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#090d16" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="72%" cy="62%" r="55%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.75"/>
      <stop offset="50%" stop-color="#6366f1" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="#090d16" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="800" fill="#090d16"/>
  <rect width="1200" height="800" fill="url(#g1)"/>
  <rect width="1200" height="800" fill="url(#g2)"/>
  <g fill="#ffffff" opacity="0.75">
    <circle cx="140" cy="120" r="2.5"/><circle cx="310" cy="190" r="1.8"/><circle cx="480" cy="95" r="2"/>
    <circle cx="670" cy="150" r="3"/><circle cx="880" cy="110" r="2"/><circle cx="1050" cy="220" r="2.5"/>
    <circle cx="220" cy="520" r="2"/><circle cx="520" cy="610" r="2.8"/><circle cx="960" cy="670" r="2"/>
  </g>
  <circle cx="600" cy="400" r="140" fill="none" stroke="#ffdb4d" stroke-width="4" opacity="0.5"/>
  <circle cx="600" cy="400" r="190" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.35"/>
  <text x="64" y="736" fill="#f8fafc" opacity="0.85" font-family="system-ui, sans-serif" font-size="30" font-weight="600">Kira Cloud • Космическое пространство</text>
</svg>`;

const SAMPLE_SVG_MINIMAL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fef3c7"/>
      <stop offset="50%" stop-color="#fde68a"/>
      <stop offset="100%" stop-color="#fbbf24"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="url(#bg)"/>
  <circle cx="350" cy="390" r="210" fill="#ffffff" opacity="0.55"/>
  <rect x="520" y="190" width="460" height="420" rx="48" fill="#18181b" opacity="0.92"/>
  <circle cx="620" cy="295" r="36" fill="#ffdb4d"/>
  <rect x="680" y="275" width="210" height="18" rx="9" fill="#f4f4f5"/>
  <rect x="680" y="308" width="140" height="14" rx="7" fill="#a1a1aa"/>
  <rect x="584" y="390" width="332" height="18" rx="9" fill="#27272a"/>
  <rect x="584" y="390" width="220" height="18" rx="9" fill="#ffdb4d"/>
  <text x="584" y="475" fill="#e4e4e7" font-family="system-ui, sans-serif" font-size="32" font-weight="700">2 ТБ Личное облако</text>
  <text x="584" y="520" fill="#a1a1aa" font-family="system-ui, sans-serif" font-size="22">Шифрование AES-256-GCM</text>
</svg>`;

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'wma']);
const DOC_EXTS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'rtf', 'txt', 'md', 'csv']);
const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'dmg']);
const CODE_EXTS = new Set([
  'js', 'jsx', 'ts', 'tsx', 'py', 'json', 'html', 'htm', 'css', 'scss',
  'xml', 'yml', 'yaml', 'sh', 'bat', 'ps1', 'sql', 'go', 'rs', 'java',
  'c', 'cpp', 'h', 'php', 'rb', 'ini', 'conf', 'log', 'env', 'toml'
]);
const EDITABLE_EXTS = new Set([
  'txt', 'md', 'markdown', 'json', 'js', 'jsx', 'ts', 'tsx', 'py',
  'html', 'htm', 'css', 'scss', 'xml', 'yml', 'yaml', 'csv', 'sh',
  'bat', 'sql', 'ini', 'conf', 'log', 'env', 'toml'
]);

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getExt(name = '') {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function getCategory(mimeType = '', name = '') {
  const ext = getExt(name);
  if (IMAGE_EXTS.has(ext) || mimeType.startsWith('image/')) return 'image';
  if (VIDEO_EXTS.has(ext) || mimeType.startsWith('video/')) return 'video';
  if (AUDIO_EXTS.has(ext) || mimeType.startsWith('audio/')) return 'audio';
  if (ARCHIVE_EXTS.has(ext)) return 'archive';
  if (CODE_EXTS.has(ext)) return 'code';
  if (DOC_EXTS.has(ext) || mimeType.includes('pdf') || mimeType.startsWith('text/')) return 'document';
  return 'other';
}

function isEditable(mimeType = '', name = '') {
  const ext = getExt(name);
  return EDITABLE_EXTS.has(ext) || (mimeType.startsWith('text/') && !mimeType.includes('rtf')) || mimeType === 'application/json';
}

function sanitizeName(name) {
  return String(name || 'Без имени')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .trim()
    .slice(0, 200) || 'Без имени';
}

function uniqueName(name, siblingSet, isFolder = false) {
  if (!siblingSet.has(name.toLowerCase())) return name;
  const dot = isFolder ? -1 : name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  let n = 2;
  while (siblingSet.has(`${base} (${n})${ext}`.toLowerCase())) n++;
  return `${base} (${n})${ext}`;
}

// Tiny pure-JS ZIP builder (STORE mode)
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(entries) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBytes = enc.encode(name);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const crc = crc32(bytes);
    const size = bytes.length;

    const lh = new ArrayBuffer(30);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);

    parts.push(new Uint8Array(lh), nameBytes, bytes);

    const ch = new ArrayBuffer(46);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);

    central.push(new Uint8Array(ch), nameBytes);
    offset += 30 + nameBytes.length + size;
  }

  const centralSize = central.reduce((s, a) => s + a.length, 0);
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...parts, ...central, new Uint8Array(eocd)], { type: 'application/zip' });
}

// IndexedDB wrapper
let dbPromise = null;
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
      if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idbGet(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName, key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// In-memory sensitive session state (wiped on lock/logout)
const blobUrlCache = new Map();
let stateCache = null;
let activeAesKey = null;

function wipeMemorySession() {
  activeAesKey = null;
  for (const url of blobUrlCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }
  blobUrlCache.clear();
}

async function storeBlobRaw(blobId, plainBlob, state) {
  if (state.settings.encryptionEnabled && activeAesKey) {
    const encRecord = await encryptBlobRecord(plainBlob, activeAesKey);
    await idbPut(BLOB_STORE, blobId, encRecord);
  } else {
    await idbPut(BLOB_STORE, blobId, plainBlob);
  }
}

async function readBlobDecrypted(blobId) {
  const rec = await idbGet(BLOB_STORE, blobId);
  if (!rec) return null;
  return decryptBlobRecord(rec, activeAesKey);
}

async function loadState() {
  if (stateCache) return stateCache;
  let state = await idbGet(META_STORE, 'state');
  if (!state) {
    state = {
      settings: {
        diskName: 'Kira Диск',
        ownerName: 'Личное хранилище',
        quotaGb: 2048,
        quotaMode: 'custom',
        autoLockMinutes: 0,
        passwordHash: null,
        encryptionEnabled: false,
        encryptionSalt: null,
        seeded: false
      },
      items: {}
    };
    stateCache = state;
    await seedInitial(state);
    await saveState();
  } else {
    state.settings = {
      autoLockMinutes: 0,
      encryptionEnabled: false,
      encryptionSalt: null,
      ...state.settings
    };
    stateCache = state;
  }
  navigator.storage?.persist?.().catch(() => {});
  return stateCache;
}

async function saveState() {
  if (!stateCache) return;
  await idbPut(META_STORE, 'state', stateCache);
}

async function putBlobItem(state, { name, parentId, mimeType, blob }) {
  const blobId = uid();
  await storeBlobRaw(blobId, blob, state);
  const now = Date.now();
  const item = {
    id: uid(),
    name: sanitizeName(name),
    type: 'file',
    parentId: parentId || null,
    size: blob.size,
    mimeType: mimeType || blob.type || 'application/octet-stream',
    category: getCategory(mimeType || blob.type, name),
    blobId,
    starred: false,
    trashed: false,
    trashedAt: null,
    createdAt: now,
    updatedAt: now,
    share: null
  };
  state.items[item.id] = item;
  return item;
}

async function seedInitial(state) {
  const now = Date.now();
  const mkFolder = (name) => {
    const f = {
      id: uid(),
      name,
      type: 'folder',
      parentId: null,
      size: 0,
      mimeType: '',
      category: 'folder',
      blobId: null,
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
      share: null
    };
    state.items[f.id] = f;
    return f;
  };

  const docs = mkFolder('Документы');
  const photos = mkFolder('Фото');
  const projects = mkFolder('Проекты');
  mkFolder('Загрузки');

  const welcome = `# Добро пожаловать в Kira Диск!

Сайт работает постоянно и доступен с **телефона и компьютера** прямо в браузере (можно добавить на главный экран как приложение!).

## Безопасность и защита данных:
- **Шифрование файлов AES-256-GCM** — включите в «Настройки → Защита», чтобы все файлы хранились в зашифрованном виде.
- **Пароль PBKDF2 (150 000 итераций)** + защита от подбора пароля (блокировка после 5 неверных попыток).
- **Автоблокировка** при бездействии (1–30 мин) с мгновенной очисткой ключей из памяти.
- **Зашифрованная резервная копия (.kiravault)** — переносите все файлы между телефоном и компьютером в одном защищённом файле!
`;

  const syncGuide = `# Как синхронизировать телефон и компьютер (1–10 ТБ)

1. Скачайте репозиторий \`kira-ai\` на компьютер (Windows / Lenovo Legion) или VPS.
2. В файле \`.env\` укажите ваш большой жёсткий диск:
   STORAGE_DIR=D:\\KiraDiskStorage
   STORAGE_QUOTA_GB=auto
3. Запустите \`start.bat\` (Windows) или \`docker compose up -d\`.
4. Для доступа с телефона из любой точки мира включите бесплатный **Cloudflare Tunnel** или **Tailscale**.
5. Вставьте полученный адрес в **Настройки → Синхронизация**.
`;

  const f1 = await putBlobItem(state, {
    name: 'Добро пожаловать в Kira Disk.md',
    parentId: docs.id,
    mimeType: 'text/markdown',
    blob: new Blob([welcome], { type: 'text/markdown' })
  });
  f1.starred = true;

  await putBlobItem(state, {
    name: 'Синхронизация ПК и телефона.md',
    parentId: docs.id,
    mimeType: 'text/markdown',
    blob: new Blob([syncGuide], { type: 'text/markdown' })
  });

  await putBlobItem(state, {
    name: 'Заметки_Kira_AI.txt',
    parentId: projects.id,
    mimeType: 'text/plain',
    blob: new Blob(['KIRA AI + KIRA DISK\nУстановите сайт на главный экран телефона через меню Chrome -> «Добавить на главный экран»!'], { type: 'text/plain' })
  });

  await putBlobItem(state, {
    name: 'Горный рассвет.svg',
    parentId: photos.id,
    mimeType: 'image/svg+xml',
    blob: new Blob([SAMPLE_SVG_MOUNTAIN], { type: 'image/svg+xml' })
  });
  const p2 = await putBlobItem(state, {
    name: 'Космическое пространство.svg',
    parentId: photos.id,
    mimeType: 'image/svg+xml',
    blob: new Blob([SAMPLE_SVG_NEBULA], { type: 'image/svg+xml' })
  });
  p2.starred = true;
  await putBlobItem(state, {
    name: 'Личное облако 2ТБ.svg',
    parentId: photos.id,
    mimeType: 'image/svg+xml',
    blob: new Blob([SAMPLE_SVG_MINIMAL], { type: 'image/svg+xml' })
  });

  state.settings.seeded = true;
}

function isEffectivelyTrashed(state, item) {
  let curr = item;
  const seen = new Set();
  while (curr) {
    if (curr.trashed) return true;
    if (!curr.parentId || seen.has(curr.parentId)) break;
    seen.add(curr.parentId);
    curr = state.items[curr.parentId];
  }
  return false;
}

function isEffectivelyInVault(state, item) {
  let curr = item;
  const seen = new Set();
  while (curr) {
    if (curr.vault) return true;
    if (!curr.parentId || seen.has(curr.parentId)) break;
    seen.add(curr.parentId);
    curr = state.items[curr.parentId];
  }
  return false;
}

function folderStats(state, folderId) {
  let count = 0;
  let size = 0;
  const stack = [folderId];
  const all = Object.values(state.items);
  while (stack.length) {
    const curr = stack.pop();
    for (const it of all) {
      if (it.parentId === curr && !it.trashed) {
        count++;
        if (it.type === 'folder') stack.push(it.id);
        else size += it.size || 0;
      }
    }
  }
  return { count, size };
}

function breadcrumbsOf(state, folderId) {
  const crumbs = [];
  let curr = folderId;
  const seen = new Set();
  while (curr && !seen.has(curr)) {
    seen.add(curr);
    const it = state.items[curr];
    if (!it || it.trashed) break;
    crumbs.unshift({ id: it.id, name: it.name });
    curr = it.parentId;
  }
  return crumbs;
}

function pathOf(state, itemId) {
  const it = state.items[itemId];
  if (!it) return '/';
  return '/' + breadcrumbsOf(state, it.parentId).map((c) => c.name).join('/');
}

function siblingNames(state, parentId, excludeId = null) {
  const p = parentId || null;
  const set = new Set();
  for (const it of Object.values(state.items)) {
    if (!it.trashed && (it.parentId || null) === p && it.id !== excludeId) {
      set.add(it.name.toLowerCase());
    }
  }
  return set;
}

function serialize(state, it) {
  const out = {
    id: it.id,
    name: it.name,
    type: it.type,
    parentId: it.parentId,
    size: it.size || 0,
    mimeType: it.mimeType || '',
    category: it.type === 'folder' ? 'folder' : (it.category || getCategory(it.mimeType, it.name)),
    editable: it.type === 'file' ? isEditable(it.mimeType, it.name) : false,
    starred: Boolean(it.starred),
    trashed: Boolean(it.trashed),
    trashedAt: it.trashedAt || null,
    vault: Boolean(it.vault),
    color: it.color || null,
    tags: Array.isArray(it.tags) ? it.tags : [],
    createdAt: it.createdAt,
    updatedAt: it.updatedAt,
    blobId: it.blobId || null,
    encrypted: Boolean(state.settings.encryptionEnabled),
    share: null
  };
  if (it.type === 'folder') {
    const st = folderStats(state, it.id);
    out.childrenCount = st.count;
    out.size = st.size;
  }
  return out;
}

function getAttempts() {
  try {
    return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{"count":0,"lockedUntil":0}');
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

function setAttempts(obj) {
  localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(obj));
}

export async function getLocalBlobUrl(itemId) {
  const state = await loadState();
  const it = state.items[itemId];
  if (!it || !it.blobId) return '';
  if (blobUrlCache.has(it.blobId)) return blobUrlCache.get(it.blobId);
  const blob = await readBlobDecrypted(it.blobId);
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(it.blobId, url);
  return url;
}

export function getCachedLocalBlobUrl(blobId) {
  return (blobId && blobUrlCache.get(blobId)) || '';
}

async function warmImageUrls(items) {
  await Promise.all(
    items
      .filter((i) => i.type === 'file' && i.category === 'image' && i.blobId && !blobUrlCache.has(i.blobId))
      .map(async (i) => {
        try {
          const blob = await readBlobDecrypted(i.blobId);
          if (blob) blobUrlCache.set(i.blobId, URL.createObjectURL(blob));
        } catch {}
      })
  );
}

async function reencryptAllBlobs(state, targetEncrypt, newKey) {
  const allFiles = Object.values(state.items).filter((i) => i.type === 'file' && i.blobId);
  for (const f of allFiles) {
    const plainBlob = await readBlobDecrypted(f.blobId);
    if (!plainBlob) continue;
    if (targetEncrypt && newKey) {
      const enc = await encryptBlobRecord(plainBlob, newKey);
      await idbPut(BLOB_STORE, f.blobId, enc);
    } else {
      await idbPut(BLOB_STORE, f.blobId, plainBlob);
    }
  }
  // Clear cached URLs so they refresh cleanly
  for (const url of blobUrlCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }
  blobUrlCache.clear();
}

export const localEngine = {
  async authStatus() {
    const state = await loadState();
    const hasPassword = Boolean(state.settings.passwordHash);
    const encEnabled = Boolean(state.settings.encryptionEnabled);
    // If AES encryption is enabled, user MUST enter password each session so AES key is derived in memory
    const unlocked = !hasPassword || (sessionStorage.getItem('kira_local_unlocked') === '1' && (!encEnabled || Boolean(activeAesKey)));
    return {
      protected: hasPassword,
      authenticated: unlocked,
      settings: {
        diskName: state.settings.diskName,
        ownerName: state.settings.ownerName,
        quotaGb: state.settings.quotaGb,
        quotaMode: state.settings.quotaMode,
        autoLockMinutes: state.settings.autoLockMinutes || 0,
        encryptionEnabled: encEnabled,
        storagePath: encEnabled
          ? 'Зашифрованное хранилище AES-256-GCM (IndexedDB)'
          : 'Локальное хранилище браузера (IndexedDB)',
        hasPassword,
        hasVaultPin: Boolean(state.settings.vaultPinHash),
        envPasswordLocked: false
      }
    };
  },

  async login(password) {
    const att = getAttempts();
    if (att.lockedUntil && Date.now() < att.lockedUntil) {
      const sec = Math.ceil((att.lockedUntil - Date.now()) / 1000);
      throw new Error(`Слишком много попыток. Повторите через ${sec} сек.`);
    }

    const state = await loadState();
    const ok = await verifyPasswordPBKDF2(password || '', state.settings.passwordHash);
    if (!ok) {
      const nextCount = (att.lockedUntil && Date.now() >= att.lockedUntil ? 0 : att.count) + 1;
      if (nextCount >= MAX_ATTEMPTS) {
        setAttempts({ count: nextCount, lockedUntil: Date.now() + LOCKOUT_MS });
        throw new Error('Неверный пароль. Вход заблокирован на 60 сек.');
      }
      setAttempts({ count: nextCount, lockedUntil: 0 });
      throw new Error(`Неверный пароль (осталось попыток: ${MAX_ATTEMPTS - nextCount})`);
    }

    setAttempts({ count: 0, lockedUntil: 0 });

    // Upgrade legacy SHA-256 password hash transparently to PBKDF2
    if (state.settings.passwordHash && !state.settings.passwordHash.startsWith('pbkdf2:')) {
      state.settings.passwordHash = await hashPasswordPBKDF2(password);
      await saveState();
    }

    if (state.settings.encryptionEnabled && state.settings.encryptionSalt) {
      activeAesKey = await deriveAesKey(password, state.settings.encryptionSalt);
    }

    sessionStorage.setItem('kira_local_unlocked', '1');
    return { ok: true, authenticated: true };
  },

  async logout() {
    sessionStorage.removeItem('kira_local_unlocked');
    wipeMemorySession();
    return { ok: true };
  },

  async listFiles({ parentId = null, view = 'files', search = '', category = 'all', sortBy = 'name', sortDir = 'asc' } = {}) {
    const state = await loadState();
    const all = Object.values(state.items);
    const q = (search || '').trim().toLowerCase();
    const p = parentId || null;

    let list = [];
    if (view === 'vault') {
      list = all.filter((it) => it.vault && !isEffectivelyTrashed(state, it));
    } else if (view === 'trash') {
      list = all.filter((it) => {
        if (!it.trashed) return false;
        if (!it.parentId) return true;
        const parent = state.items[it.parentId];
        return !parent || !isEffectivelyTrashed(state, parent);
      });
    } else if (view === 'starred') {
      list = all.filter((it) => it.starred && !isEffectivelyTrashed(state, it) && !isEffectivelyInVault(state, it));
    } else if (view === 'recent') {
      list = all
        .filter((it) => it.type === 'file' && !isEffectivelyTrashed(state, it) && !isEffectivelyInVault(state, it))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 100);
    } else if (view === 'photos') {
      list = all.filter(
        (it) =>
          it.type === 'file' &&
          !isEffectivelyTrashed(state, it) &&
          !isEffectivelyInVault(state, it) &&
          (it.category === 'image' || it.category === 'video')
      );
    } else if (view === 'music') {
      list = all.filter(
        (it) => it.type === 'file' && !isEffectivelyTrashed(state, it) && !isEffectivelyInVault(state, it) && it.category === 'audio'
      );
    } else if (view === 'shared') {
      list = [];
    } else if (q || (category && category !== 'all')) {
      list = all.filter((it) => !isEffectivelyTrashed(state, it) && !isEffectivelyInVault(state, it));
    } else {
      list = all.filter((it) => !it.trashed && !it.vault && (it.parentId || null) === p);
    }

    if (q) {
      list = list.filter((it) => {
        if (it.name.toLowerCase().includes(q)) return true;
        if (Array.isArray(it.tags) && it.tags.some((t) => t.toLowerCase().includes(q))) return true;
        return false;
      });
    }
    if (category && category !== 'all') list = list.filter((it) => it.type === 'file' && it.category === category);

    const mapped = list.map((it) => {
      const s = serialize(state, it);
      if (view !== 'files' || q || (category && category !== 'all')) {
        s.locationPath = pathOf(state, it.id);
      }
      return s;
    });

    await warmImageUrls(mapped);

    const dir = sortDir === 'desc' ? -1 : 1;
    const foldersFirst = view !== 'recent' && view !== 'photos';
    mapped.sort((a, b) => {
      if (foldersFirst && a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      if (view === 'recent' && sortBy === 'name') return b.updatedAt - a.updatedAt;
      if (view === 'photos' && sortBy === 'name') return b.createdAt - a.createdAt;
      switch (sortBy) {
        case 'size':
          return ((a.size || 0) - (b.size || 0)) * dir;
        case 'date':
          return ((a.updatedAt || 0) - (b.updatedAt || 0)) * dir;
        case 'type':
          return (a.category || '').localeCompare(b.category || '', 'ru') * dir;
        default:
          return a.name.localeCompare(b.name, 'ru', { numeric: true, sensitivity: 'base' }) * dir;
      }
    });

    return {
      items: mapped,
      breadcrumbs: view === 'files' && p ? breadcrumbsOf(state, p) : [],
      currentFolder: p && state.items[p] ? serialize(state, state.items[p]) : null
    };
  },

  async getFolderTree() {
    const state = await loadState();
    const folders = Object.values(state.items)
      .filter((it) => it.type === 'folder' && !isEffectivelyTrashed(state, it))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));

    const build = (pid) =>
      folders
        .filter((f) => (f.parentId || null) === pid)
        .map((f) => ({ id: f.id, name: f.name, parentId: f.parentId, children: build(f.id) }));

    return { id: null, name: 'Файлы', children: build(null) };
  },

  async createFolder(name, parentId = null) {
    const state = await loadState();
    const clean = sanitizeName(name || 'Новая папка');
    const finalName = uniqueName(clean, siblingNames(state, parentId), true);
    const now = Date.now();
    const folder = {
      id: uid(),
      name: finalName,
      type: 'folder',
      parentId: parentId || null,
      size: 0,
      mimeType: '',
      category: 'folder',
      blobId: null,
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
      share: null
    };
    state.items[folder.id] = folder;
    await saveState();
    return { item: serialize(state, folder) };
  },

  async createTextFile(name, parentId = null, content = '') {
    const state = await loadState();
    let clean = sanitizeName(name || 'Заметка.txt');
    if (!clean.includes('.')) clean += '.txt';
    const finalName = uniqueName(clean, siblingNames(state, parentId), false);
    const blob = new Blob([content || ''], { type: 'text/plain;charset=utf-8' });
    const item = await putBlobItem(state, { name: finalName, parentId, mimeType: 'text/plain', blob });
    await saveState();
    return { item: serialize(state, item) };
  },

  async getTextContent(id) {
    const state = await loadState();
    const it = state.items[id];
    if (!it || !it.blobId) throw new Error('Файл не найден');
    const blob = await readBlobDecrypted(it.blobId);
    const content = blob ? await blob.text() : '';
    return { content, item: serialize(state, it) };
  },

  async saveTextContent(id, content) {
    const state = await loadState();
    const it = state.items[id];
    if (!it || !it.blobId) throw new Error('Файл не найден');
    const blob = new Blob([content ?? ''], { type: it.mimeType || 'text/plain;charset=utf-8' });
    await storeBlobRaw(it.blobId, blob, state);
    if (blobUrlCache.has(it.blobId)) {
      URL.revokeObjectURL(blobUrlCache.get(it.blobId));
      blobUrlCache.delete(it.blobId);
    }
    it.size = blob.size;
    it.updatedAt = Date.now();
    await saveState();
    return { item: serialize(state, it) };
  },

  async uploadFileChunked(file, { parentId = null, relativePath = '', onProgress, signal } = {}) {
    if (signal?.aborted) throw new DOMException('Отменено', 'AbortError');
    const state = await loadState();
    let targetParent = parentId || null;

    if (relativePath) {
      const parts = relativePath.split(/[\\/]/).filter(Boolean);
      parts.pop();
      for (const seg of parts) {
        const cleanSeg = sanitizeName(seg);
        const existing = Object.values(state.items).find(
          (i) => !i.trashed && i.type === 'folder' && (i.parentId || null) === targetParent && i.name.toLowerCase() === cleanSeg.toLowerCase()
        );
        if (existing) {
          targetParent = existing.id;
        } else {
          const created = await this.createFolder(cleanSeg, targetParent);
          targetParent = created.item.id;
        }
      }
    }

    onProgress?.({ uploaded: Math.floor(file.size * 0.35), total: file.size, percent: 35, speed: file.size });
    const finalName = uniqueName(sanitizeName(file.name), siblingNames(state, targetParent), false);
    const item = await putBlobItem(state, {
      name: finalName,
      parentId: targetParent,
      mimeType: file.type || 'application/octet-stream',
      blob: file
    });
    await saveState();
    onProgress?.({ uploaded: file.size, total: file.size, percent: 100, speed: file.size });
    return serialize(state, item);
  },

  async renameItem(id, name) {
    const state = await loadState();
    const it = state.items[id];
    if (!it) throw new Error('Элемент не найден');
    const clean = sanitizeName(name);
    it.name = uniqueName(clean, siblingNames(state, it.parentId, id), it.type === 'folder');
    if (it.type === 'file') it.category = getCategory(it.mimeType, it.name);
    it.updatedAt = Date.now();
    await saveState();
    return { item: serialize(state, it) };
  },

  async moveItems(ids, targetParentId = null) {
    const state = await loadState();
    const dest = targetParentId || null;
    const isDescendant = (child, anc) => {
      let c = child;
      while (c) {
        if (c === anc) return true;
        c = state.items[c]?.parentId || null;
      }
      return false;
    };
    for (const id of ids) {
      const it = state.items[id];
      if (!it || it.trashed || it.parentId === dest) continue;
      if (it.type === 'folder' && (it.id === dest || isDescendant(dest, it.id))) {
        throw new Error(`Нельзя переместить папку «${it.name}» внутрь самой себя`);
      }
      it.name = uniqueName(it.name, siblingNames(state, dest, id), it.type === 'folder');
      it.parentId = dest;
      it.updatedAt = Date.now();
    }
    await saveState();
    return { items: ids.map((id) => state.items[id] && serialize(state, state.items[id])).filter(Boolean) };
  },

  async copyItem(id, targetParentId) {
    const state = await loadState();
    const src = state.items[id];
    if (!src) throw new Error('Элемент не найден');
    const dest = targetParentId === undefined ? src.parentId : targetParentId;

    const cloneRec = async (item, pid) => {
      const newName = uniqueName(item.name, siblingNames(state, pid), item.type === 'folder');
      const now = Date.now();
      if (item.type === 'folder') {
        const folder = {
          ...item,
          id: uid(),
          name: newName,
          parentId: pid || null,
          starred: false,
          createdAt: now,
          updatedAt: now
        };
        state.items[folder.id] = folder;
        const children = Object.values(state.items).filter((c) => c.parentId === item.id && !c.trashed);
        for (const ch of children) await cloneRec(ch, folder.id);
        return folder;
      } else {
        const blob = await readBlobDecrypted(item.blobId);
        return putBlobItem(state, {
          name: newName,
          parentId: pid || null,
          mimeType: item.mimeType,
          blob: blob || new Blob([])
        });
      }
    };

    const created = await cloneRec(src, dest);
    await saveState();
    return { item: serialize(state, created) };
  },

  async toggleStar(id) {
    const state = await loadState();
    const it = state.items[id];
    if (!it) throw new Error('Элемент не найден');
    it.starred = !it.starred;
    await saveState();
    return { item: serialize(state, it) };
  },

  async trashItems(ids) {
    const state = await loadState();
    const now = Date.now();
    for (const id of ids) {
      if (state.items[id]) {
        state.items[id].trashed = true;
        state.items[id].trashedAt = now;
      }
    }
    await saveState();
    return { ok: true };
  },

  async restoreItems(ids) {
    const state = await loadState();
    for (const id of ids) {
      const it = state.items[id];
      if (!it) continue;
      it.trashed = false;
      it.trashedAt = null;
      if (it.parentId && (!state.items[it.parentId] || isEffectivelyTrashed(state, state.items[it.parentId]))) {
        it.parentId = null;
      }
      it.name = uniqueName(it.name, siblingNames(state, it.parentId, id), it.type === 'folder');
    }
    await saveState();
    return { ok: true };
  },

  async deletePermanently(ids) {
    const state = await loadState();
    const toDelete = new Set(ids);
    let added = true;
    while (added) {
      added = false;
      for (const it of Object.values(state.items)) {
        if (it.parentId && toDelete.has(it.parentId) && !toDelete.has(it.id)) {
          toDelete.add(it.id);
          added = true;
        }
      }
    }
    for (const id of toDelete) {
      const it = state.items[id];
      if (it?.blobId) {
        if (blobUrlCache.has(it.blobId)) {
          URL.revokeObjectURL(blobUrlCache.get(it.blobId));
          blobUrlCache.delete(it.blobId);
        }
        await idbDelete(BLOB_STORE, it.blobId);
      }
      delete state.items[id];
    }
    await saveState();
    return { ok: true };
  },

  async emptyTrash() {
    const state = await loadState();
    const ids = Object.values(state.items).filter((i) => i.trashed).map((i) => i.id);
    return this.deletePermanently(ids);
  },

  async downloadZip(ids, archiveName = 'Kira-Disk') {
    const state = await loadState();
    const entries = [];
    const visit = async (item, prefix) => {
      if (!item) return;
      const entryName = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.type === 'file') {
        const blob = await readBlobDecrypted(item.blobId);
        const buf = blob ? await blob.arrayBuffer() : new ArrayBuffer(0);
        entries.push({ name: entryName, data: new Uint8Array(buf) });
      } else {
        const children = Object.values(state.items).filter((c) => c.parentId === item.id && !c.trashed);
        for (const ch of children) await visit(ch, entryName);
      }
    };
    for (const id of ids) await visit(state.items[id], '');
    const zipBlob = buildZipBlob(entries);
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archiveName}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  async getStorage() {
    const state = await loadState();
    const breakdown = { image: 0, video: 0, audio: 0, document: 0, code: 0, archive: 0, other: 0, trash: 0 };
    let totalFiles = 0;
    let totalFolders = 0;
    let trashCount = 0;
    const activeFiles = [];

    for (const it of Object.values(state.items)) {
      if (isEffectivelyTrashed(state, it)) {
        if (it.trashed) trashCount++;
        if (it.type === 'file') breakdown.trash += it.size || 0;
        continue;
      }
      if (it.type === 'folder') totalFolders++;
      else {
        totalFiles++;
        breakdown[it.category || 'other'] = (breakdown[it.category || 'other'] || 0) + (it.size || 0);
        activeFiles.push(it);
      }
    }

    const usedBytes = Object.values(breakdown).reduce((s, v) => s + v, 0);
    let hostDisk = { supported: false, path: 'Браузер (IndexedDB)', total: 0, available: 0, used: 0 };
    try {
      const est = await navigator.storage?.estimate?.();
      if (est && est.quota) {
        hostDisk = {
          supported: true,
          path: state.settings.encryptionEnabled
            ? 'Зашифрованное локальное хранилище (AES-256-GCM)'
            : 'Локальная память устройства (IndexedDB)',
          total: est.quota,
          used: est.usage || 0,
          available: Math.max(0, est.quota - (est.usage || 0))
        };
      }
    } catch {}

    const quotaBytes =
      state.settings.quotaMode === 'auto' && hostDisk.supported && hostDisk.total > 0
        ? hostDisk.total
        : state.settings.quotaGb * 1024 * 1024 * 1024;

    const largestFiles = activeFiles
      .sort((a, b) => (b.size || 0) - (a.size || 0))
      .slice(0, 10)
      .map((f) => ({ ...serialize(state, f), locationPath: pathOf(state, f.id) }));

    return {
      usedBytes,
      quotaBytes,
      quotaMode: state.settings.quotaMode,
      quotaGb: state.settings.quotaGb,
      breakdown,
      totalFiles,
      totalFolders,
      trashCount,
      sharedCount: 0,
      largestFiles,
      hostDisk
    };
  },

  async updateSettings({
    diskName,
    ownerName,
    quotaGb,
    quotaMode,
    autoLockMinutes,
    newPassword,
    removePassword,
    enableEncryption,
    encryptionPassword
  }) {
    const state = await loadState();
    if (diskName && diskName.trim()) state.settings.diskName = diskName.trim().slice(0, 60);
    if (ownerName && ownerName.trim()) state.settings.ownerName = ownerName.trim().slice(0, 60);
    if (quotaMode === 'auto' || quotaMode === 'custom') state.settings.quotaMode = quotaMode;
    if (quotaGb !== undefined && Number(quotaGb) >= 10) state.settings.quotaGb = Number(quotaGb);
    if (autoLockMinutes !== undefined) {
      const m = Number(autoLockMinutes);
      if (Number.isFinite(m) && m >= 0 && m <= 240) state.settings.autoLockMinutes = m;
    }

    if (removePassword) {
      if (state.settings.encryptionEnabled) {
        await reencryptAllBlobs(state, false, null);
      }
      state.settings.passwordHash = null;
      state.settings.encryptionEnabled = false;
      state.settings.encryptionSalt = null;
      activeAesKey = null;
      sessionStorage.removeItem('kira_local_unlocked');
    } else if (newPassword && newPassword.trim().length >= 4) {
      const cleanPass = newPassword.trim();
      const newHash = await hashPasswordPBKDF2(cleanPass);
      if (state.settings.encryptionEnabled) {
        const newSalt = randomSaltBase64(16);
        const newKey = await deriveAesKey(cleanPass, newSalt);
        await reencryptAllBlobs(state, true, newKey);
        state.settings.encryptionSalt = newSalt;
        activeAesKey = newKey;
      }
      state.settings.passwordHash = newHash;
      sessionStorage.setItem('kira_local_unlocked', '1');
    }

    if (enableEncryption === true) {
      if (!state.settings.passwordHash) {
        throw new Error('Сначала установите личный пароль, затем включите шифрование');
      }
      if (!encryptionPassword || !(await verifyPasswordPBKDF2(encryptionPassword, state.settings.passwordHash))) {
        throw new Error('Введите текущий пароль для подтверждения шифрования AES-256');
      }
      const salt = randomSaltBase64(16);
      const key = await deriveAesKey(encryptionPassword, salt);
      await reencryptAllBlobs(state, true, key);
      state.settings.encryptionSalt = salt;
      state.settings.encryptionEnabled = true;
      activeAesKey = key;
      sessionStorage.setItem('kira_local_unlocked', '1');
    } else if (enableEncryption === false && state.settings.encryptionEnabled) {
      await reencryptAllBlobs(state, false, null);
      state.settings.encryptionEnabled = false;
      state.settings.encryptionSalt = null;
      activeAesKey = null;
    }

    await saveState();
    const st = await this.authStatus();
    return { settings: st.settings };
  },

  async exportEncryptedBackup(backupPassword) {
    const state = await loadState();
    const activeItems = Object.values(state.items).filter((i) => !isEffectivelyTrashed(state, i));
    const filesPayload = [];

    for (const it of activeItems) {
      if (it.type === 'folder') {
        filesPayload.push({ ...it, dataB64: null });
      } else {
        const blob = await readBlobDecrypted(it.blobId);
        const dataB64 = blob ? await blobToBase64(blob) : '';
        filesPayload.push({ ...it, dataB64 });
      }
    }

    const vaultBlob = await createEncryptedVaultBackup(
      {
        version: 2,
        exportedAt: Date.now(),
        diskName: state.settings.diskName,
        items: filesPayload,
        extraState: exportExtraAppState()
      },
      backupPassword
    );

    const dateTag = new Date().toISOString().slice(0, 10);
    const url = URL.createObjectURL(vaultBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kira-Disk-Backup-${dateTag}.kiravault`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { count: activeItems.length };
  },

  async importEncryptedBackup(file, backupPassword) {
    const payload = await decryptVaultBackup(file, backupPassword);
    if (!payload || !Array.isArray(payload.items)) {
      throw new Error('Резервная копия повреждена или пуста');
    }
    const state = await loadState();
    const idMap = new Map();

    // First pass: create folders inside a dedicated restore folder so existing data isn't overwritten
    const dateTag = new Date().toLocaleDateString('ru-RU');
    const restoreRoot = await this.createFolder(`Восстановлено ${dateTag}`, null);

    const folders = payload.items.filter((i) => i.type === 'folder');
    const files = payload.items.filter((i) => i.type === 'file');

    // Create folders in topological order
    let pending = [...folders];
    let guard = 0;
    while (pending.length > 0 && guard < 20) {
      guard++;
      const nextPending = [];
      for (const f of pending) {
        if (!f.parentId || idMap.has(f.parentId)) {
          const parentId = f.parentId ? idMap.get(f.parentId) : restoreRoot.item.id;
          const created = await this.createFolder(f.name, parentId);
          idMap.set(f.id, created.item.id);
        } else {
          nextPending.push(f);
        }
      }
      if (nextPending.length === pending.length) {
        // Fallback for orphans
        for (const f of nextPending) {
          const created = await this.createFolder(f.name, restoreRoot.item.id);
          idMap.set(f.id, created.item.id);
        }
        break;
      }
      pending = nextPending;
    }

    // Second pass: restore files
    let restoredFiles = 0;
    for (const f of files) {
      const parentId = f.parentId && idMap.has(f.parentId) ? idMap.get(f.parentId) : restoreRoot.item.id;
      const blob = base64ToBlob(f.dataB64 || '', f.mimeType || 'application/octet-stream');
      await putBlobItem(state, {
        name: f.name,
        parentId,
        mimeType: f.mimeType || 'application/octet-stream',
        blob
      });
      restoredFiles++;
    }

    if (payload.extraState) {
      importExtraAppState(payload.extraState);
    }

    await saveState();
    return { restoredFiles, folderName: restoreRoot.item.name };
  },

  async updateItemMeta(id, { color, tags } = {}) {
    const state = await loadState();
    const it = state.items[id];
    if (!it) throw new Error('Элемент не найден');
    if (color !== undefined) it.color = color || null;
    if (Array.isArray(tags)) {
      it.tags = [...new Set(tags.map((t) => String(t).trim().slice(0, 24)).filter(Boolean))].slice(0, 10);
    }
    it.updatedAt = Date.now();
    await saveState();
    return { item: serialize(state, it) };
  },

  async setVaultStatus(ids, inVault) {
    const state = await loadState();
    for (const id of ids) {
      const it = state.items[id];
      if (!it || it.trashed) continue;
      it.vault = Boolean(inVault);
      if (inVault) it.parentId = null;
      it.updatedAt = Date.now();
    }
    await saveState();
    return { ok: true };
  },

  async findDuplicates() {
    const state = await loadState();
    const groups = new Map();
    for (const it of Object.values(state.items)) {
      if (it.type !== 'file' || isEffectivelyTrashed(state, it) || isEffectivelyInVault(state, it)) continue;
      const baseName = it.name.replace(/\s*\(\d+\)(?=\.[^.]+$|$)/, '').toLowerCase();
      const key = `${it.size || 0}:${baseName}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ ...serialize(state, it), locationPath: pathOf(state, it.id) });
    }
    const result = [];
    for (const items of groups.values()) {
      if (items.length > 1) {
        items.sort((a, b) => a.createdAt - b.createdAt);
        const wastedBytes = items.slice(1).reduce((s, f) => s + (f.size || 0), 0);
        result.push({ name: items[0].name, size: items[0].size, wastedBytes, items });
      }
    }
    result.sort((a, b) => b.wastedBytes - a.wastedBytes);
    return { groups: result };
  },

  async setupVaultPin(pin) {
    const clean = String(pin || '').trim();
    if (clean.length < 4) throw new Error('PIN-код Сейфа должен содержать минимум 4 символа');
    const state = await loadState();
    state.settings.vaultPinHash = await hashPasswordPBKDF2(clean);
    await saveState();
    const st = await this.authStatus();
    return { ok: true, settings: st.settings };
  },

  async verifyVaultPin(pin) {
    const state = await loadState();
    if (!state.settings.vaultPinHash) return { ok: true };
    const ok = await verifyPasswordPBKDF2(String(pin || '').trim(), state.settings.vaultPinHash);
    if (!ok) throw new Error('Неверный PIN-код Сейфа');
    return { ok: true };
  }
};
