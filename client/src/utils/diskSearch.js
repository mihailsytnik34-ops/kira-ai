// Walk normal folders only. Vault and trash are intentionally excluded by the files API.
export async function listAllDiskFiles(apiClient, { signal } = {}) {
  const pending = [{ id: null, path: '' }];
  const seen = new Set();
  const files = [];
  while (pending.length) {
    if (signal?.aborted) throw new DOMException('Поиск отменён', 'AbortError');
    const folder = pending.pop();
    const folderKey = folder.id ?? '__root__';
    if (seen.has(folderKey)) continue;
    seen.add(folderKey);
    const result = await apiClient.listFiles({ view: 'files', parentId: folder.id });
    for (const item of result.items || []) {
      const path = `${folder.path}/${item.name}`;
      if (item.type === 'folder') pending.push({ id: item.id, path });
      else if (item.type === 'file') files.push({ ...item, locationPath: path });
    }
  }
  return files;
}

// Limit memory use: only hash plausible duplicates and skip unusually large files.
export async function findDuplicateFiles(apiClient, { maxFileSize = 50 * 1024 * 1024, onProgress = () => {}, signal } = {}) {
  const files = await listAllDiskFiles(apiClient, { signal });
  const bySize = new Map();
  for (const file of files) {
    if (!Number.isFinite(file.size) || file.size < 0 || file.size > maxFileSize) continue;
    if (!bySize.has(file.size)) bySize.set(file.size, []);
    bySize.get(file.size).push(file);
  }
  const candidates = [...bySize.values()].filter(group => group.length > 1).flat();
  const hashes = new Map();
  const errors = [];
  for (let i = 0; i < candidates.length; i++) {
    if (signal?.aborted) throw new DOMException('Поиск отменён', 'AbortError');
    const item = candidates[i];
    onProgress({ processed: i, total: candidates.length, name: item.name });
    try {
      const url = await apiClient.resolveFileUrl(item);
      if (!url) throw new Error('Файл недоступен');
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== item.size || bytes.byteLength > maxFileSize) throw new Error('Размер файла изменился');
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
      if (!hashes.has(hash)) hashes.set(hash, []);
      hashes.get(hash).push(item);
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      errors.push({ item, message: err.message });
    }
  }
  onProgress({ processed: candidates.length, total: candidates.length });
  return { groups: [...hashes.values()].filter(group => group.length > 1), errors,
    skipped: files.filter(file => !Number.isFinite(file.size) || file.size < 0 || file.size > maxFileSize).length };
}
