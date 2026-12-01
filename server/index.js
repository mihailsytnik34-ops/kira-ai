require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const archiver = require('archiver');
const { v4: uuidv4 } = require('uuid');
const { DiskStore } = require('./store');
const { createAuthManager, hashPassword, verifyPassword } = require('./auth');
const { sanitizeFilename } = require('./utils');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const STORAGE_DIR = process.env.STORAGE_DIR || path.join(__dirname, '..', 'storage');

const store = new DiskStore(STORAGE_DIR);
const auth = createAuthManager(store);

// In-memory active chunked uploads registry
const activeUploads = new Map();

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
});
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '25mb' }));

// Helper to stream a file with HTTP Range support (video/audio seeking & resumable downloads)
function streamFile(req, res, item, { download = false } = {}) {
  const blobPath = store.getBlobPath(item.blobId);
  if (!fs.existsSync(blobPath)) {
    return res.status(404).json({ error: 'Файл на диске не найден' });
  }
  const stat = fs.statSync(blobPath);
  const fileSize = stat.size;
  const contentType = item.mimeType || 'application/octet-stream';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, max-age=60');

  if (download) {
    const encoded = encodeURIComponent(item.name);
    res.setHeader('Content-Disposition', `attachment; filename="${encoded}"; filename*=UTF-8''${encoded}`);
  } else {
    const encoded = encodeURIComponent(item.name);
    res.setHeader('Content-Disposition', `inline; filename="${encoded}"; filename*=UTF-8''${encoded}`);
  }

  const range = req.headers.range;
  if (range && fileSize > 0) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (!match) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return res.end();
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
    if (start >= fileSize || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return res.end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', end - start + 1);
    return fs.createReadStream(blobPath, { start, end }).pipe(res);
  }

  res.setHeader('Content-Length', fileSize);
  return fs.createReadStream(blobPath).pipe(res);
}

// ==================== Health & Auth ====================

app.get('/api/health', (req, res) => {
  res.json({ ok: true, name: store.getPublicSettings().diskName });
});

app.get('/api/auth/status', (req, res) => {
  res.json({
    protected: auth.isPasswordProtected(),
    authenticated: auth.isAuthenticated(req),
    settings: store.getPublicSettings()
  });
});

app.post('/api/auth/login', (req, res) => {
  const rate = auth.checkRateLimit(req);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Слишком много неудачных попыток. Повторите через ${rate.retryAfterSec} сек.`,
      retryAfterSec: rate.retryAfterSec
    });
  }
  const { password } = req.body || {};
  if (!auth.checkMasterPassword(password || '')) {
    const fail = auth.recordFailedAttempt(req);
    const suffix =
      fail.remaining > 0
        ? ` (осталось попыток: ${fail.remaining})`
        : ' (вход временно заблокирован на 3 мин.)';
    return res.status(401).json({ error: `Неверный пароль${suffix}` });
  }
  auth.clearAttempts(req);
  const sessionToken = auth.issueSessionCookie(res);
  res.json({ ok: true, authenticated: true, sessionToken });
});

app.post('/api/auth/logout', (req, res) => {
  auth.clearSessionCookie(res);
  res.json({ ok: true });
});

// ==================== Public Share Routes ====================

app.get('/api/public/:token', (req, res) => {
  const found = store.getRawItemByShareToken(req.params.token);
  if (!found) return res.status(404).json({ error: 'Ссылка не найдена или удалена' });
  if (found.expired) return res.status(410).json({ error: 'Срок действия ссылки истёк' });

  const { item } = found;
  const requiresPassword = Boolean(item.share.passwordHash);
  const accessToken = req.headers['x-share-token'] || req.query.access || '';
  const unlocked = !requiresPassword || auth.verifyShareAccessToken(accessToken, req.params.token);

  if (!unlocked) {
    return res.json({
      locked: true,
      name: item.name,
      type: item.type,
      diskName: store.getPublicSettings().diskName
    });
  }

  const serialized = store.getItem(item.id);
  const children = item.type === 'folder' ? store.getDirectChildren(item.id) : [];

  res.json({
    locked: false,
    item: serialized,
    children,
    diskName: store.getPublicSettings().diskName
  });
});

app.post('/api/public/:token/verify', (req, res) => {
  const found = store.getRawItemByShareToken(req.params.token);
  if (!found) return res.status(404).json({ error: 'Ссылка не найдена' });
  if (found.expired) return res.status(410).json({ error: 'Срок действия ссылки истёк' });

  const { password } = req.body || {};
  if (!verifyPassword(password || '', found.item.share.passwordHash)) {
    return res.status(401).json({ error: 'Неверный пароль для этой ссылки' });
  }
  const accessToken = auth.issueShareAccessToken(req.params.token);
  res.json({ ok: true, accessToken });
});

app.get('/api/public/:token/raw', (req, res) => {
  const found = store.getRawItemByShareToken(req.params.token);
  if (!found || found.expired) return res.status(404).json({ error: 'Файл недоступен' });

  const { item } = found;
  if (item.share.passwordHash) {
    const accessToken = req.headers['x-share-token'] || req.query.access || '';
    if (!auth.verifyShareAccessToken(accessToken, req.params.token)) {
      return res.status(401).json({ error: 'Требуется пароль' });
    }
  }

  let target = item;
  if (item.type === 'folder' && req.query.childId) {
    const child = store.getRawItem(req.query.childId);
    if (!child || child.type !== 'file' || child.trashed || !store._isDescendant(child.id, item.id)) {
      return res.status(404).json({ error: 'Файл не найден в общей папке' });
    }
    target = child;
  }

  if (target.type !== 'file') {
    return res.status(400).json({ error: 'Используйте скачивание архивом для папки' });
  }

  if (req.query.download === '1') {
    store.incrementShareDownload(item.id);
  }
  return streamFile(req, res, target, { download: req.query.download === '1' });
});

app.get('/api/public/:token/zip', (req, res) => {
  const found = store.getRawItemByShareToken(req.params.token);
  if (!found || found.expired) return res.status(404).json({ error: 'Ссылка недоступна' });

  const { item } = found;
  if (item.share.passwordHash) {
    const accessToken = req.headers['x-share-token'] || req.query.access || '';
    if (!auth.verifyShareAccessToken(accessToken, req.params.token)) {
      return res.status(401).json({ error: 'Требуется пароль' });
    }
  }

  store.incrementShareDownload(item.id);
  const files = store.collectFilesForArchive([item.id]);
  const zipName = encodeURIComponent(`${item.name}.zip`);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${zipName}"; filename*=UTF-8''${zipName}`);

  const archive = archiver('zip', { zlib: { level: 5 } });
  archive.on('error', () => {
    if (!res.headersSent) res.status(500).end();
  });
  archive.pipe(res);
  for (const f of files) {
    if (f.isEmptyDir) archive.append('', { name: f.archiveName });
    else archive.file(f.diskPath, { name: f.archiveName });
  }
  archive.finalize();
});

// ==================== Protected API Routes ====================

app.use('/api', auth.requireAuth);

app.get('/api/files', (req, res) => {
  const {
    parentId = '',
    view = 'files',
    search = '',
    category = 'all',
    sortBy = 'name',
    sortDir = 'asc'
  } = req.query;

  const items = store.listItems({
    parentId: parentId || null,
    view,
    search,
    category,
    sortBy,
    sortDir
  });
  const breadcrumbs = view === 'files' && parentId ? store.getBreadcrumbs(parentId) : [];

  res.json({
    items,
    breadcrumbs,
    currentFolder: parentId ? store.getItem(parentId) : null
  });
});

app.get('/api/folders/tree', (req, res) => {
  res.json(store.getFolderTree());
});

app.get('/api/files/:id', (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Элемент не найден' });
  res.json({
    item,
    breadcrumbs: store.getBreadcrumbs(item.parentId)
  });
});

app.post('/api/folders', (req, res) => {
  try {
    const { name, parentId } = req.body || {};
    const folder = store.createFolder(name || 'Новая папка', parentId || null);
    res.status(201).json({ item: folder });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/files/text', (req, res) => {
  try {
    const { name, parentId, content } = req.body || {};
    const file = store.createTextFile(name || 'Новый документ.txt', parentId || null, content || '');
    res.status(201).json({ item: file });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/files/:id/content', (req, res) => {
  const item = store.getRawItem(req.params.id);
  if (!item || item.type !== 'file') return res.status(404).json({ error: 'Файл не найден' });
  const blobPath = store.getBlobPath(item.blobId);
  if (!fs.existsSync(blobPath)) return res.status(404).json({ error: 'Файл на диске не найден' });
  if (item.size > 5 * 1024 * 1024) {
    return res.status(413).json({ error: 'Файл слишком большой для текстового редактора (> 5 МБ)' });
  }
  const content = fs.readFileSync(blobPath, 'utf8');
  res.json({ content, item: store.getItem(item.id) });
});

app.put('/api/files/:id/content', (req, res) => {
  try {
    const updated = store.updateFileContent(req.params.id, req.body?.content ?? '');
    res.json({ item: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/files/:id/raw', (req, res) => {
  const item = store.getRawItem(req.params.id);
  if (!item || item.type !== 'file') return res.status(404).json({ error: 'Файл не найден' });
  return streamFile(req, res, item, { download: req.query.download === '1' });
});

app.post('/api/download/zip', (req, res) => {
  const { ids, archiveName } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Не выбраны файлы для скачивания' });
  }
  const files = store.collectFilesForArchive(ids);
  const safeZip = sanitizeFilename(archiveName || 'Kira-Disk-Archive');
  const encoded = encodeURIComponent(`${safeZip}.zip`);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${encoded}"; filename*=UTF-8''${encoded}`);

  const archive = archiver('zip', { zlib: { level: 5 } });
  archive.on('error', () => {
    if (!res.headersSent) res.status(500).end();
  });
  archive.pipe(res);
  for (const f of files) {
    if (f.isEmptyDir) archive.append('', { name: f.archiveName });
    else archive.file(f.diskPath, { name: f.archiveName });
  }
  archive.finalize();
});

// ==================== Chunked Streaming Upload ====================

app.post('/api/upload/init', (req, res) => {
  const { name, size = 0, mimeType = '', parentId = null, relativePath = '' } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Имя файла обязательно' });

  const uploadId = uuidv4();
  const tempPath = store.getUploadTempPath(uploadId);
  fs.writeFileSync(tempPath, Buffer.alloc(0));

  activeUploads.set(uploadId, {
    uploadId,
    name,
    size: Number(size) || 0,
    mimeType,
    parentId: parentId || null,
    relativePath: relativePath || '',
    tempPath,
    receivedBytes: 0,
    createdAt: Date.now()
  });

  res.json({
    uploadId,
    chunkSize: 5 * 1024 * 1024 // 5 MB chunks
  });
});

app.post(
  '/api/upload/chunk/:uploadId',
  express.raw({ type: 'application/octet-stream', limit: '20mb' }),
  (req, res) => {
    const meta = activeUploads.get(req.params.uploadId);
    if (!meta) return res.status(404).json({ error: 'Сессия загрузки не найдена' });
    const chunk = req.body;
    if (!Buffer.isBuffer(chunk)) {
      return res.status(400).json({ error: 'Ожидался бинарный чанк' });
    }
    try {
      fs.appendFileSync(meta.tempPath, chunk);
      meta.receivedBytes += chunk.length;
      res.json({ ok: true, receivedBytes: meta.receivedBytes });
    } catch (err) {
      res.status(500).json({ error: 'Ошибка записи чанка на диск: ' + err.message });
    }
  }
);

app.post('/api/upload/complete/:uploadId', (req, res) => {
  const meta = activeUploads.get(req.params.uploadId);
  if (!meta) return res.status(404).json({ error: 'Сессия загрузки не найдена' });
  activeUploads.delete(req.params.uploadId);
  try {
    const item = store.registerUploadedFile({
      name: meta.name,
      parentId: meta.parentId,
      relativePath: meta.relativePath,
      mimeType: meta.mimeType,
      tempFilePath: meta.tempPath
    });
    res.status(201).json({ item });
  } catch (err) {
    try {
      if (fs.existsSync(meta.tempPath)) fs.unlinkSync(meta.tempPath);
    } catch {}
    res.status(500).json({ error: 'Не удалось завершить загрузку: ' + err.message });
  }
});

app.delete('/api/upload/:uploadId', (req, res) => {
  const meta = activeUploads.get(req.params.uploadId);
  if (meta) {
    activeUploads.delete(req.params.uploadId);
    try {
      if (fs.existsSync(meta.tempPath)) fs.unlinkSync(meta.tempPath);
    } catch {}
  }
  res.json({ ok: true });
});

// ==================== File Mutations ====================

app.patch('/api/files/:id/rename', (req, res) => {
  try {
    const item = store.renameItem(req.params.id, req.body?.name);
    res.json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/files/move', (req, res) => {
  try {
    const { ids, targetParentId } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Не выбраны элементы' });
    }
    const items = store.moveItems(ids, targetParentId || null);
    res.json({ items });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/files/:id/copy', (req, res) => {
  try {
    const item = store.copyItem(req.params.id, req.body?.targetParentId);
    res.status(201).json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/files/:id/star', (req, res) => {
  try {
    const item = store.toggleStar(req.params.id);
    res.json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/files/trash', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'Неверный запрос' });
  store.trashItems(ids);
  res.json({ ok: true });
});

app.post('/api/files/restore', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'Неверный запрос' });
  store.restoreItems(ids);
  res.json({ ok: true });
});

app.post('/api/files/delete', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'Неверный запрос' });
  store.deletePermanently(ids);
  res.json({ ok: true });
});

app.post('/api/trash/empty', (req, res) => {
  store.emptyTrash();
  res.json({ ok: true });
});

app.patch('/api/files/:id/meta', (req, res) => {
  try {
    const item = store.updateItemMeta(req.params.id, req.body || {});
    res.json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/files/vault', (req, res) => {
  const { ids, inVault } = req.body || {};
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'Неверный запрос' });
  store.setVaultStatus(ids, Boolean(inVault));
  res.json({ ok: true });
});

app.get('/api/duplicates', (req, res) => {
  res.json({ groups: store.findDuplicates() });
});

app.post('/api/vault/setup', (req, res) => {
  const { pin } = req.body || {};
  if (!pin || String(pin).trim().length < 4) {
    return res.status(400).json({ error: 'PIN-код Сейфа должен содержать минимум 4 символа' });
  }
  const settings = store.updateSettings({ vaultPinHash: hashPassword(String(pin).trim()) });
  res.json({ ok: true, settings });
});

app.post('/api/vault/verify', (req, res) => {
  const { pin } = req.body || {};
  const hash = store.getSettings().vaultPinHash;
  if (!hash) return res.json({ ok: true });
  if (!verifyPassword(String(pin || '').trim(), hash)) {
    return res.status(401).json({ error: 'Неверный PIN-код Сейфа' });
  }
  res.json({ ok: true });
});

// ==================== Sharing ====================

app.post('/api/files/:id/share', (req, res) => {
  try {
    const { password, keepPassword, expiresInDays } = req.body || {};
    const passwordHash = password && password.trim() ? hashPassword(password.trim()) : null;
    const item = store.createOrUpdateShare(req.params.id, {
      passwordHash,
      keepExistingPassword: Boolean(keepPassword && !password),
      expiresInDays
    });
    res.json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/files/:id/share', (req, res) => {
  try {
    const item = store.revokeShare(req.params.id);
    res.json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==================== Storage & Settings ====================

app.get('/api/storage', (req, res) => {
  res.json(store.getStorageStats());
});

app.get('/api/settings', (req, res) => {
  res.json(store.getPublicSettings());
});

app.patch('/api/settings', (req, res) => {
  const { diskName, ownerName, quotaGb, quotaMode, autoLockMinutes, newPassword, removePassword } = req.body || {};
  const patch = { diskName, ownerName, quotaGb, quotaMode, autoLockMinutes };
  let sessionToken = null;

  if (removePassword) {
    patch.passwordHash = null;
  } else if (typeof newPassword === 'string' && newPassword.trim().length > 0) {
    if (newPassword.trim().length < 4) {
      return res.status(400).json({ error: 'Пароль должен содержать минимум 4 символа' });
    }
    patch.passwordHash = hashPassword(newPassword.trim());
    sessionToken = auth.issueSessionCookie(res);
  }

  const updated = store.updateSettings(patch);
  res.json({ settings: updated, ...(sessionToken ? { sessionToken } : {}) });
});

// ==================== Static Frontend ====================

const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint не найден' });
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send('Kira Disk API работает. Выполните npm run build для сборки интерфейса.');
  });
}

app.listen(PORT, HOST, () => {
  console.log(`\n⬡ Kira Диск запущен: http://${HOST}:${PORT}`);
  console.log(`▸ Папка хранилища: ${store.storageRoot}`);
  console.log(`▸ Защита паролем: ${auth.isPasswordProtected() ? 'включена' : 'выключена (можно включить в Настройках)'}\n`);
});
