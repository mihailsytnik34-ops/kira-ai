const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const {
  sanitizeFilename,
  detectMimeType,
  getFileCategory,
  isTextEditable,
  getDiskSpace,
  ensureUniqueName
} = require('./utils');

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
  <text x="584" y="520" fill="#a1a1aa" font-family="system-ui, sans-serif" font-size="22">Без подписок и ограничений</text>
</svg>`;

class DiskStore {
  constructor(storageRoot) {
    this.storageRoot = path.resolve(storageRoot);
    this.blobsDir = path.join(this.storageRoot, 'blobs');
    this.uploadsDir = path.join(this.storageRoot, 'uploads');
    this.dbPath = path.join(this.storageRoot, 'db.json');

    fs.mkdirSync(this.blobsDir, { recursive: true });
    fs.mkdirSync(this.uploadsDir, { recursive: true });

    this.db = this._load();
    this._cleanupStaleUploads();
    if (!this.db.settings.seeded && Object.keys(this.db.items).length === 0) {
      this._seedSampleContent();
    }
  }

  _defaultQuotaGb() {
    const raw = process.env.STORAGE_QUOTA_GB;
    if (!raw || raw.toLowerCase() === 'auto') return 2048; // 2 ТБ по умолчанию
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 2048;
  }

  _load() {
    if (fs.existsSync(this.dbPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          parsed.items = parsed.items || {};
          parsed.settings = {
            diskName: 'Kira Диск',
            ownerName: 'Личное хранилище',
            quotaGb: this._defaultQuotaGb(),
            quotaMode: (process.env.STORAGE_QUOTA_GB || '').toLowerCase() === 'auto' ? 'auto' : 'custom',
            autoLockMinutes: 0,
            passwordHash: null,
            vaultPinHash: null,
            sessionSecret: crypto.randomBytes(32).toString('hex'),
            seeded: false,
            ...(parsed.settings || {})
          };
          return parsed;
        }
      } catch (err) {
        console.error('Failed to parse db.json, recreating:', err.message);
      }
    }
    const fresh = {
      version: 1,
      settings: {
        diskName: 'Kira Диск',
        ownerName: 'Личное хранилище',
        quotaGb: this._defaultQuotaGb(),
        quotaMode: (process.env.STORAGE_QUOTA_GB || '').toLowerCase() === 'auto' ? 'auto' : 'custom',
        autoLockMinutes: 0,
        passwordHash: null,
        sessionSecret: crypto.randomBytes(32).toString('hex'),
        seeded: false
      },
      items: {}
    };
    this._save(fresh);
    return fresh;
  }

  _save(data = this.db) {
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  _cleanupStaleUploads() {
    try {
      const entries = fs.readdirSync(this.uploadsDir);
      const cutoff = Date.now() - 1000 * 60 * 60 * 12;
      for (const entry of entries) {
        const full = path.join(this.uploadsDir, entry);
        try {
          const st = fs.statSync(full);
          if (st.mtimeMs < cutoff) fs.unlinkSync(full);
        } catch {}
      }
    } catch {}
  }

  _seedSampleContent() {
    const docsFolder = this.createFolder('Документы', null);
    const photosFolder = this.createFolder('Фото', null);
    const projectsFolder = this.createFolder('Проекты', null);
    this.createFolder('Загрузки', null);

    const welcomeMd = `# Добро пожаловать в Kira Диск!

Это ваше **личное облачное хранилище** в стиле Яндекс Диска — без ежемесячных подписок, сторонних ограничений и слежки.

## Что уже работает:
- **Загрузка больших файлов** — файлы передаются чанками по 5 МБ, поэтому можно загружать фильмы, архивы и бэкапы на десятки гигабайт.
- **Перетаскивание (Drag & Drop)** — просто перетащите файлы или целые папки прямо в окно браузера.
- **Просмотр и редактирование** — открывайте фото, видео, аудио, PDF и редактируйте текстовые/код файлы прямо в браузере (попробуйте нажать «Редактировать» прямо здесь!).
- **Публичные ссылки** — делитесь любым файлом или папкой по ссылке, с паролем и сроком действия.
- **Скачивание архивом (.zip)** — выбирайте несколько файлов или папку и скачивайте одним архивом.
- **Корзина и Избранное** — удалённые файлы сначала попадают в Корзину, их всегда можно восстановить.
- **Защита паролем** — в «Настройках» можно включить личный пароль на вход.

## Сколько места доступно?
Объём ограничен только вашим диском! По умолчанию выставлена личная квота **2 ТБ**, но в «Настройках» вы можете выбрать любой объём (от 500 ГБ до 10 ТБ или режим «Весь физический диск») и указать папку на внешнем HDD/SSD или домашнем сервере.
`;

    const deployMd = `# Как получить 2 ТБ, 4 ТБ или 10 ТБ личного места

Kira Диск хранит все файлы **напрямую на вашем жёстком диске / SSD / NAS** в папке \`STORAGE_DIR\`.

## Вариант 1: Запуск на своём ПК (например, Lenovo Legion Y520)
1. Скопируйте \`.env.example\` в \`.env\`
2. Укажите путь к диску с большим объёмом памяти:
   \`\`\`env
   STORAGE_DIR=D:\\KiraDiskStorage
   STORAGE_QUOTA_GB=auto
   \`\`\`
3. Запустите \`start.bat\` (Windows) или \`./start.sh\` (Linux/macOS).
4. Откройте в браузере \`http://localhost:3000\`.

## Вариант 2: Доступ с телефона из любой точки мира
Установите бесплатный **Tailscale** или **Cloudflare Tunnel** на свой компьютер — и ваш личный Kira Диск будет доступен с телефона, планшета и любого ноутбука, как настоящий Яндекс Диск!

## Вариант 3: Запуск в Docker на VPS или домашнем сервере
\`\`\`bash
docker compose up -d
\`\`\`
В \`docker-compose.yml\` примонтируйте нужный диск в \`/data/storage\`.
`;

    const kiraNotes = `KIRA AI + KIRA DISK — Личная экосистема
========================================
Хост: Lenovo Legion Y520 (i7-6700HQ / 32GB RAM / GTX 1060)
Хранилище: Локальный диск / NAS (без лимитов)

Быстрые горячие клавиши в Kira Диск:
• Ctrl + A — выделить все файлы
• F2 — переименовать выбранный файл
• Delete — переместить в корзину
• Esc — снять выделение или закрыть просмотр
• Стрелки ← / → — переключение фото и файлов в просмотре
`;

    const f1 = this.createTextFile('Добро пожаловать в Kira Disk.md', docsFolder.id, welcomeMd);
    this.toggleStar(f1.id);
    this.createTextFile('Как подключить свой HDD на 4 ТБ.md', docsFolder.id, deployMd);
    this.createTextFile('Заметки_Kira_AI.txt', projectsFolder.id, kiraNotes);

    this._createRawBlobItem({
      name: 'Горный рассвет.svg',
      parentId: photosFolder.id,
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(SAMPLE_SVG_MOUNTAIN, 'utf8')
    });
    const p2 = this._createRawBlobItem({
      name: 'Космическое пространство.svg',
      parentId: photosFolder.id,
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(SAMPLE_SVG_NEBULA, 'utf8')
    });
    this.toggleStar(p2.id);
    this._createRawBlobItem({
      name: 'Личное облако 2ТБ.svg',
      parentId: photosFolder.id,
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(SAMPLE_SVG_MINIMAL, 'utf8')
    });

    this.db.settings.seeded = true;
    this._save();
  }

  _createRawBlobItem({ name, parentId, mimeType, buffer }) {
    const blobId = uuidv4();
    const blobPath = this.getBlobPath(blobId);
    fs.writeFileSync(blobPath, buffer);
    const now = Date.now();
    const item = {
      id: uuidv4(),
      name: sanitizeFilename(name),
      type: 'file',
      parentId: parentId || null,
      size: buffer.length,
      mimeType,
      category: getFileCategory(mimeType, name),
      blobId,
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
      share: null
    };
    this.db.items[item.id] = item;
    this._save();
    return this._serializeItem(item);
  }

  getSessionSecret() {
    return this.db.settings.sessionSecret;
  }

  getSettings() {
    return { ...this.db.settings };
  }

  updateSettings(patch) {
    if (typeof patch.diskName === 'string' && patch.diskName.trim()) {
      this.db.settings.diskName = patch.diskName.trim().slice(0, 60);
    }
    if (typeof patch.ownerName === 'string' && patch.ownerName.trim()) {
      this.db.settings.ownerName = patch.ownerName.trim().slice(0, 60);
    }
    if (patch.quotaMode === 'auto' || patch.quotaMode === 'custom') {
      this.db.settings.quotaMode = patch.quotaMode;
    }
    if (patch.quotaGb !== undefined) {
      const num = Number(patch.quotaGb);
      if (Number.isFinite(num) && num >= 10 && num <= 102400) {
        this.db.settings.quotaGb = num;
      }
    }
    if (patch.autoLockMinutes !== undefined) {
      const m = Number(patch.autoLockMinutes);
      if (Number.isFinite(m) && m >= 0 && m <= 240) {
        this.db.settings.autoLockMinutes = m;
      }
    }
    if (patch.passwordHash !== undefined) {
      this.db.settings.passwordHash = patch.passwordHash;
    }
    if (patch.vaultPinHash !== undefined) {
      this.db.settings.vaultPinHash = patch.vaultPinHash;
    }
    this._save();
    return this.getPublicSettings();
  }

  getPublicSettings() {
    const s = this.db.settings;
    return {
      diskName: s.diskName,
      ownerName: s.ownerName,
      quotaGb: s.quotaGb,
      quotaMode: s.quotaMode,
      autoLockMinutes: s.autoLockMinutes || 0,
      encryptionEnabled: false,
      storagePath: this.storageRoot,
      hasPassword: Boolean(s.passwordHash || (process.env.AUTH_PASSWORD && process.env.AUTH_PASSWORD.trim())),
      hasVaultPin: Boolean(s.vaultPinHash),
      envPasswordLocked: Boolean(process.env.AUTH_PASSWORD && process.env.AUTH_PASSWORD.trim())
    };
  }

  getBlobPath(blobId) {
    return path.join(this.blobsDir, path.basename(blobId));
  }

  getUploadTempPath(uploadId) {
    return path.join(this.uploadsDir, `${path.basename(uploadId)}.part`);
  }

  _serializeItem(item) {
    if (!item) return null;
    const share = item.share
      ? {
          token: item.share.token,
          createdAt: item.share.createdAt,
          expiresAt: item.share.expiresAt,
          hasPassword: Boolean(item.share.passwordHash),
          downloads: item.share.downloads || 0
        }
      : null;

    return {
      id: item.id,
      name: item.name,
      type: item.type,
      parentId: item.parentId,
      size: item.size || 0,
      mimeType: item.mimeType || '',
      category: item.type === 'folder' ? 'folder' : (item.category || getFileCategory(item.mimeType, item.name)),
      editable: item.type === 'file' ? isTextEditable(item.mimeType, item.name) : false,
      starred: Boolean(item.starred),
      trashed: Boolean(item.trashed),
      trashedAt: item.trashedAt || null,
      vault: Boolean(item.vault),
      color: item.color || null,
      tags: Array.isArray(item.tags) ? item.tags : [],
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      share
    };
  }

  getRawItem(id) {
    return this.db.items[id] || null;
  }

  getItem(id) {
    const item = this.db.items[id];
    if (!item) return null;
    const serialized = this._serializeItem(item);
    if (item.type === 'folder') {
      const stats = this._getFolderStats(item.id);
      serialized.childrenCount = stats.count;
      serialized.size = stats.size;
    }
    return serialized;
  }

  _getFolderStats(folderId) {
    let count = 0;
    let size = 0;
    const stack = [folderId];
    const all = Object.values(this.db.items);
    while (stack.length) {
      const curr = stack.pop();
      for (const it of all) {
        if (it.parentId === curr && !it.trashed) {
          count += 1;
          if (it.type === 'folder') {
            stack.push(it.id);
          } else {
            size += it.size || 0;
          }
        }
      }
    }
    return { count, size };
  }

  _isEffectivelyTrashed(item) {
    let curr = item;
    const seen = new Set();
    while (curr) {
      if (curr.trashed) return true;
      if (!curr.parentId || seen.has(curr.parentId)) break;
      seen.add(curr.parentId);
      curr = this.db.items[curr.parentId];
    }
    return false;
  }

  getBreadcrumbs(folderId) {
    const crumbs = [];
    let currId = folderId;
    const seen = new Set();
    while (currId && !seen.has(currId)) {
      seen.add(currId);
      const item = this.db.items[currId];
      if (!item || item.trashed) break;
      crumbs.unshift({ id: item.id, name: item.name });
      currId = item.parentId;
    }
    return crumbs;
  }

  getItemPathString(itemId) {
    const item = this.db.items[itemId];
    if (!item) return '/';
    const crumbs = this.getBreadcrumbs(item.parentId);
    return '/' + crumbs.map((c) => c.name).join('/');
  }

  _isEffectivelyInVault(item) {
    let curr = item;
    const seen = new Set();
    while (curr) {
      if (curr.vault) return true;
      if (!curr.parentId || seen.has(curr.parentId)) break;
      seen.add(curr.parentId);
      curr = this.db.items[curr.parentId];
    }
    return false;
  }

  listItems({ parentId = null, view = 'files', search = '', category = 'all', sortBy = 'name', sortDir = 'asc' } = {}) {
    const all = Object.values(this.db.items);
    const normalizedParent = parentId || null;
    const q = (search || '').trim().toLowerCase();

    let filtered = [];

    if (view === 'vault') {
      filtered = all.filter((it) => it.vault && !this._isEffectivelyTrashed(it));
    } else if (view === 'trash') {
      filtered = all.filter((it) => {
        if (!it.trashed) return false;
        if (!it.parentId) return true;
        const parent = this.db.items[it.parentId];
        return !parent || !this._isEffectivelyTrashed(parent);
      });
    } else if (view === 'starred') {
      filtered = all.filter((it) => it.starred && !this._isEffectivelyTrashed(it) && !this._isEffectivelyInVault(it));
    } else if (view === 'recent') {
      filtered = all
        .filter((it) => it.type === 'file' && !this._isEffectivelyTrashed(it) && !this._isEffectivelyInVault(it))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 100);
    } else if (view === 'photos') {
      filtered = all.filter(
        (it) =>
          it.type === 'file' &&
          !this._isEffectivelyTrashed(it) &&
          !this._isEffectivelyInVault(it) &&
          (it.category === 'image' || it.category === 'video')
      );
    } else if (view === 'music') {
      filtered = all.filter(
        (it) => it.type === 'file' && !this._isEffectivelyTrashed(it) && !this._isEffectivelyInVault(it) && it.category === 'audio'
      );
    } else if (view === 'shared') {
      filtered = all.filter((it) => it.share && !this._isEffectivelyTrashed(it) && !this._isEffectivelyInVault(it));
    } else if (q || (category && category !== 'all')) {
      filtered = all.filter((it) => !this._isEffectivelyTrashed(it) && !this._isEffectivelyInVault(it));
    } else {
      filtered = all.filter((it) => !it.trashed && !it.vault && (it.parentId || null) === normalizedParent);
    }

    if (q) {
      filtered = filtered.filter((it) => {
        if (it.name.toLowerCase().includes(q)) return true;
        if (Array.isArray(it.tags) && it.tags.some((t) => t.toLowerCase().includes(q))) return true;
        return false;
      });
    }

    if (category && category !== 'all') {
      filtered = filtered.filter((it) => it.type === 'file' && it.category === category);
    }

    const mapped = filtered.map((it) => {
      const s = this._serializeItem(it);
      if (it.type === 'folder') {
        const stats = this._getFolderStats(it.id);
        s.childrenCount = stats.count;
        s.size = stats.size;
      }
      if (view !== 'files' || q || (category && category !== 'all')) {
        s.locationPath = this.getItemPathString(it.id);
      }
      return s;
    });

    // Sort: folders first (except in recent/photos)
    const dir = sortDir === 'desc' ? -1 : 1;
    const foldersFirst = view !== 'recent' && view !== 'photos';

    mapped.sort((a, b) => {
      if (foldersFirst && a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }
      if (view === 'recent' && sortBy === 'name') {
        return b.updatedAt - a.updatedAt;
      }
      if (view === 'photos' && sortBy === 'name') {
        return b.createdAt - a.createdAt;
      }
      switch (sortBy) {
        case 'size':
          return ((a.size || 0) - (b.size || 0)) * dir;
        case 'date':
          return ((a.updatedAt || 0) - (b.updatedAt || 0)) * dir;
        case 'type':
          return (a.category || '').localeCompare(b.category || '', 'ru') * dir || a.name.localeCompare(b.name, 'ru');
        case 'name':
        default:
          return a.name.localeCompare(b.name, 'ru', { numeric: true, sensitivity: 'base' }) * dir;
      }
    });

    return mapped;
  }

  getFolderTree() {
    const folders = Object.values(this.db.items)
      .filter((it) => it.type === 'folder' && !this._isEffectivelyTrashed(it))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));

    const build = (parentId) =>
      folders
        .filter((f) => (f.parentId || null) === parentId)
        .map((f) => ({
          id: f.id,
          name: f.name,
          parentId: f.parentId,
          children: build(f.id)
        }));

    return {
      id: null,
      name: 'Файлы',
      children: build(null)
    };
  }

  _siblingNames(parentId, excludeId = null) {
    const p = parentId || null;
    const set = new Set();
    for (const it of Object.values(this.db.items)) {
      if (!it.trashed && (it.parentId || null) === p && it.id !== excludeId) {
        set.add(it.name.toLowerCase());
      }
    }
    return set;
  }

  createFolder(name, parentId = null) {
    if (parentId && (!this.db.items[parentId] || this.db.items[parentId].type !== 'folder')) {
      throw new Error('Родительская папка не найдена');
    }
    const clean = sanitizeFilename(name || 'Новая папка');
    const unique = ensureUniqueName(clean, this._siblingNames(parentId), true);
    const now = Date.now();
    const folder = {
      id: uuidv4(),
      name: unique,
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
    this.db.items[folder.id] = folder;
    this._save();
    return this.getItem(folder.id);
  }

  ensureFolderPath(baseParentId, relativeDirPath) {
    if (!relativeDirPath) return baseParentId || null;
    const segments = relativeDirPath
      .split(/[\\/]/)
      .map((s) => s.trim())
      .filter((s) => s && s !== '.' && s !== '..');
    let currentParent = baseParentId || null;
    for (const seg of segments) {
      const clean = sanitizeFilename(seg);
      const existing = Object.values(this.db.items).find(
        (it) =>
          !it.trashed &&
          it.type === 'folder' &&
          (it.parentId || null) === currentParent &&
          it.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        currentParent = existing.id;
      } else {
        const created = this.createFolder(clean, currentParent);
        currentParent = created.id;
      }
    }
    return currentParent;
  }

  createTextFile(name, parentId = null, content = '') {
    if (parentId && (!this.db.items[parentId] || this.db.items[parentId].type !== 'folder')) {
      throw new Error('Родительская папка не найдена');
    }
    let clean = sanitizeFilename(name || 'Новый документ.txt');
    if (!path.extname(clean)) clean += '.txt';
    const unique = ensureUniqueName(clean, this._siblingNames(parentId), false);
    const mimeType = detectMimeType(unique, 'text/plain');
    const buffer = Buffer.from(content || '', 'utf8');
    return this._createRawBlobItem({
      name: unique,
      parentId,
      mimeType,
      buffer
    });
  }

  registerUploadedFile({ name, parentId = null, relativePath = '', mimeType = '', tempFilePath }) {
    let targetParent = parentId || null;
    if (relativePath) {
      const dirPart = path.dirname(relativePath);
      if (dirPart && dirPart !== '.') {
        targetParent = this.ensureFolderPath(targetParent, dirPart);
      }
    }
    if (targetParent && (!this.db.items[targetParent] || this.db.items[targetParent].type !== 'folder')) {
      targetParent = null;
    }

    const clean = sanitizeFilename(name);
    const unique = ensureUniqueName(clean, this._siblingNames(targetParent), false);
    const detectedMime = detectMimeType(unique, mimeType);
    const blobId = uuidv4();
    const destPath = this.getBlobPath(blobId);

    fs.renameSync(tempFilePath, destPath);
    const stat = fs.statSync(destPath);
    const now = Date.now();

    const item = {
      id: uuidv4(),
      name: unique,
      type: 'file',
      parentId: targetParent,
      size: stat.size,
      mimeType: detectedMime,
      category: getFileCategory(detectedMime, unique),
      blobId,
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
      share: null
    };
    this.db.items[item.id] = item;
    this._save();
    return this._serializeItem(item);
  }

  updateFileContent(id, content) {
    const item = this.db.items[id];
    if (!item || item.type !== 'file') throw new Error('Файл не найден');
    const blobPath = this.getBlobPath(item.blobId);
    const buffer = Buffer.from(content ?? '', 'utf8');
    fs.writeFileSync(blobPath, buffer);
    item.size = buffer.length;
    item.updatedAt = Date.now();
    this._save();
    return this._serializeItem(item);
  }

  renameItem(id, newName) {
    const item = this.db.items[id];
    if (!item) throw new Error('Элемент не найден');
    const clean = sanitizeFilename(newName);
    const unique = ensureUniqueName(clean, this._siblingNames(item.parentId, id), item.type === 'folder');
    item.name = unique;
    if (item.type === 'file') {
      item.mimeType = detectMimeType(unique, item.mimeType);
      item.category = getFileCategory(item.mimeType, unique);
    }
    item.updatedAt = Date.now();
    this._save();
    return this.getItem(id);
  }

  _isDescendant(potentialChildId, ancestorId) {
    let currId = potentialChildId;
    const seen = new Set();
    while (currId && !seen.has(currId)) {
      if (currId === ancestorId) return true;
      seen.add(currId);
      const it = this.db.items[currId];
      currId = it ? it.parentId : null;
    }
    return false;
  }

  moveItems(ids, targetParentId = null) {
    const dest = targetParentId || null;
    if (dest) {
      const folder = this.db.items[dest];
      if (!folder || folder.type !== 'folder' || folder.trashed) {
        throw new Error('Целевая папка не найдена');
      }
    }
    const moved = [];
    for (const id of ids) {
      const item = this.db.items[id];
      if (!item || item.trashed) continue;
      if (item.parentId === dest) continue;
      if (item.type === 'folder' && (item.id === dest || this._isDescendant(dest, item.id))) {
        throw new Error(`Нельзя переместить папку «${item.name}» внутрь самой себя`);
      }
      item.name = ensureUniqueName(item.name, this._siblingNames(dest, item.id), item.type === 'folder');
      item.parentId = dest;
      item.updatedAt = Date.now();
      moved.push(this.getItem(item.id));
    }
    this._save();
    return moved;
  }

  copyItem(id, targetParentId = null) {
    const src = this.db.items[id];
    if (!src || src.trashed) throw new Error('Элемент не найден');
    const dest = targetParentId === undefined ? src.parentId : targetParentId;

    const cloneRecursive = (item, newParentId) => {
      const uniqueName = ensureUniqueName(item.name, this._siblingNames(newParentId), item.type === 'folder');
      const now = Date.now();
      if (item.type === 'folder') {
        const folder = {
          id: uuidv4(),
          name: uniqueName,
          type: 'folder',
          parentId: newParentId || null,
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
        this.db.items[folder.id] = folder;
        const children = Object.values(this.db.items).filter((c) => c.parentId === item.id && !c.trashed);
        for (const child of children) {
          cloneRecursive(child, folder.id);
        }
        return folder;
      } else {
        const newBlobId = uuidv4();
        const srcPath = this.getBlobPath(item.blobId);
        const dstPath = this.getBlobPath(newBlobId);
        if (fs.existsSync(srcPath)) {
          fs.copyFileSync(srcPath, dstPath);
        } else {
          fs.writeFileSync(dstPath, '');
        }
        const file = {
          ...item,
          id: uuidv4(),
          name: uniqueName,
          parentId: newParentId || null,
          blobId: newBlobId,
          starred: false,
          share: null,
          createdAt: now,
          updatedAt: now
        };
        this.db.items[file.id] = file;
        return file;
      }
    };

    const created = cloneRecursive(src, dest);
    this._save();
    return this.getItem(created.id);
  }

  toggleStar(id) {
    const item = this.db.items[id];
    if (!item) throw new Error('Элемент не найден');
    item.starred = !item.starred;
    this._save();
    return this.getItem(id);
  }

  trashItems(ids) {
    const now = Date.now();
    for (const id of ids) {
      const item = this.db.items[id];
      if (!item) continue;
      item.trashed = true;
      item.trashedAt = now;
    }
    this._save();
  }

  restoreItems(ids) {
    for (const id of ids) {
      const item = this.db.items[id];
      if (!item) continue;
      item.trashed = false;
      item.trashedAt = null;
      // If parent doesn't exist or is trashed, restore to root
      if (item.parentId) {
        const parent = this.db.items[item.parentId];
        if (!parent || this._isEffectivelyTrashed(parent)) {
          item.parentId = null;
        }
      }
      item.name = ensureUniqueName(item.name, this._siblingNames(item.parentId, item.id), item.type === 'folder');
    }
    this._save();
  }

  _collectSubtreeIds(rootIds) {
    const toDelete = new Set(rootIds);
    const all = Object.values(this.db.items);
    let added = true;
    while (added) {
      added = false;
      for (const it of all) {
        if (it.parentId && toDelete.has(it.parentId) && !toDelete.has(it.id)) {
          toDelete.add(it.id);
          added = true;
        }
      }
    }
    return Array.from(toDelete);
  }

  deletePermanently(ids) {
    const allIds = this._collectSubtreeIds(ids);
    for (const id of allIds) {
      const item = this.db.items[id];
      if (!item) continue;
      if (item.blobId) {
        const bp = this.getBlobPath(item.blobId);
        try {
          if (fs.existsSync(bp)) fs.unlinkSync(bp);
        } catch {}
      }
      delete this.db.items[id];
    }
    this._save();
  }

  emptyTrash() {
    const trashedIds = Object.values(this.db.items)
      .filter((it) => it.trashed)
      .map((it) => it.id);
    this.deletePermanently(trashedIds);
  }

  createOrUpdateShare(id, { passwordHash = null, keepExistingPassword = false, expiresInDays = null } = {}) {
    const item = this.db.items[id];
    if (!item || item.trashed) throw new Error('Элемент не найден');
    const existing = item.share;
    const token = existing ? existing.token : crypto.randomBytes(8).toString('base64url');
    const expiresAt =
      expiresInDays && Number(expiresInDays) > 0
        ? Date.now() + Number(expiresInDays) * 1000 * 60 * 60 * 24
        : null;

    item.share = {
      token,
      createdAt: existing ? existing.createdAt : Date.now(),
      expiresAt,
      passwordHash: keepExistingPassword && existing ? existing.passwordHash : passwordHash,
      downloads: existing ? existing.downloads || 0 : 0
    };
    this._save();
    return this.getItem(id);
  }

  revokeShare(id) {
    const item = this.db.items[id];
    if (!item) throw new Error('Элемент не найден');
    item.share = null;
    this._save();
    return this.getItem(id);
  }

  getRawItemByShareToken(token) {
    const item = Object.values(this.db.items).find((it) => it.share && it.share.token === token && !this._isEffectivelyTrashed(it));
    if (!item) return null;
    if (item.share.expiresAt && Date.now() > item.share.expiresAt) {
      return { expired: true, item };
    }
    return { expired: false, item };
  }

  incrementShareDownload(id) {
    const item = this.db.items[id];
    if (item && item.share) {
      item.share.downloads = (item.share.downloads || 0) + 1;
      this._save();
    }
  }

  getDirectChildren(folderId) {
    return Object.values(this.db.items)
      .filter((it) => it.parentId === folderId && !it.trashed)
      .map((it) => this._serializeItem(it))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name, 'ru', { numeric: true });
      });
  }

  collectFilesForArchive(ids) {
    const files = [];
    const visit = (item, prefix) => {
      if (!item) return;
      const entryName = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.type === 'file') {
        const bp = this.getBlobPath(item.blobId);
        if (fs.existsSync(bp)) {
          files.push({ diskPath: bp, archiveName: entryName });
        }
      } else if (item.type === 'folder') {
        const children = Object.values(this.db.items).filter((c) => c.parentId === item.id && !c.trashed);
        if (children.length === 0) {
          files.push({ isEmptyDir: true, archiveName: `${entryName}/` });
        } else {
          for (const ch of children) {
            visit(ch, entryName);
          }
        }
      }
    };

    for (const id of ids) {
      const it = this.db.items[id];
      if (it) visit(it, '');
    }
    return files;
  }

  getStorageStats() {
    const all = Object.values(this.db.items);
    const breakdown = {
      image: 0,
      video: 0,
      audio: 0,
      document: 0,
      code: 0,
      archive: 0,
      other: 0,
      trash: 0
    };
    let totalFiles = 0;
    let totalFolders = 0;
    let trashCount = 0;
    let sharedCount = 0;
    const activeFiles = [];

    for (const it of all) {
      const trashed = this._isEffectivelyTrashed(it);
      if (trashed) {
        if (it.trashed) trashCount += 1;
        if (it.type === 'file') breakdown.trash += it.size || 0;
        continue;
      }
      if (it.share) sharedCount += 1;
      if (it.type === 'folder') {
        totalFolders += 1;
      } else {
        totalFiles += 1;
        const cat = it.category || 'other';
        breakdown[cat] = (breakdown[cat] || 0) + (it.size || 0);
        activeFiles.push(it);
      }
    }

    const usedBytes = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
    const hostDisk = getDiskSpace(this.storageRoot);

    const quotaBytes =
      this.db.settings.quotaMode === 'auto' && hostDisk.supported && hostDisk.total > 0
        ? hostDisk.total
        : this.db.settings.quotaGb * 1024 * 1024 * 1024;

    const largestFiles = activeFiles
      .sort((a, b) => (b.size || 0) - (a.size || 0))
      .slice(0, 10)
      .map((f) => ({
        ...this._serializeItem(f),
        locationPath: this.getItemPathString(f.id)
      }));

    return {
      usedBytes,
      quotaBytes,
      quotaMode: this.db.settings.quotaMode,
      quotaGb: this.db.settings.quotaGb,
      breakdown,
      totalFiles,
      totalFolders,
      trashCount,
      sharedCount,
      largestFiles,
      hostDisk
    };
  }

  updateItemMeta(id, { color, tags } = {}) {
    const item = this.db.items[id];
    if (!item) throw new Error('Элемент не найден');
    if (color !== undefined) item.color = color || null;
    if (Array.isArray(tags)) {
      item.tags = [...new Set(tags.map((t) => String(t).trim().slice(0, 24)).filter(Boolean))].slice(0, 10);
    }
    item.updatedAt = Date.now();
    this._save();
    return this.getItem(id);
  }

  setVaultStatus(ids, inVault) {
    for (const id of ids) {
      const item = this.db.items[id];
      if (!item || item.trashed) continue;
      item.vault = Boolean(inVault);
      if (inVault) item.parentId = null;
      item.updatedAt = Date.now();
    }
    this._save();
  }

  findDuplicates() {
    const groups = new Map();
    for (const it of Object.values(this.db.items)) {
      if (it.type !== 'file' || this._isEffectivelyTrashed(it) || this._isEffectivelyInVault(it)) continue;
      const key = `${it.size || 0}:${it.name.replace(/\s*\(\d+\)(?=\.[^.]+$|$)/, '').toLowerCase()}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({
        ...this._serializeItem(it),
        locationPath: this.getItemPathString(it.id)
      });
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
    return result;
  }
}

module.exports = { DiskStore };
