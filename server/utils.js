const fs = require('fs');
const path = require('path');
const mime = require('mime-types');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.avif', '.ico']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.mkv', '.avi', '.m4v', '.ogv']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.opus', '.wma']);
const DOC_EXTS = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.rtf', '.txt', '.md', '.csv']);
const ARCHIVE_EXTS = new Set(['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.dmg']);
const CODE_EXTS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.py', '.json', '.html', '.htm', '.css', '.scss',
  '.xml', '.yml', '.yaml', '.sh', '.bat', '.ps1', '.sql', '.go', '.rs', '.java',
  '.c', '.cpp', '.h', '.php', '.rb', '.ini', '.conf', '.log', '.env', '.toml'
]);

const EDITABLE_EXTS = new Set([
  '.txt', '.md', '.markdown', '.json', '.js', '.jsx', '.ts', '.tsx', '.py',
  '.html', '.htm', '.css', '.scss', '.xml', '.yml', '.yaml', '.csv', '.sh',
  '.bat', '.sql', '.ini', '.conf', '.log', '.env', '.toml', '.svg'
]);

function sanitizeFilename(name) {
  if (typeof name !== 'string') return 'Без имени';
  const cleaned = name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/^\.+$/, '_')
    .trim();
  return cleaned.slice(0, 200) || 'Без имени';
}

function detectMimeType(filename, providedMime) {
  if (providedMime && providedMime !== 'application/octet-stream') {
    return providedMime;
  }
  return mime.lookup(filename) || 'application/octet-stream';
}

function getFileCategory(mimeType = '', filename = '') {
  const ext = path.extname(filename).toLowerCase();
  if (IMAGE_EXTS.has(ext) || mimeType.startsWith('image/')) return 'image';
  if (VIDEO_EXTS.has(ext) || mimeType.startsWith('video/')) return 'video';
  if (AUDIO_EXTS.has(ext) || mimeType.startsWith('audio/')) return 'audio';
  if (ARCHIVE_EXTS.has(ext)) return 'archive';
  if (CODE_EXTS.has(ext)) return 'code';
  if (DOC_EXTS.has(ext) || mimeType.includes('pdf') || mimeType.includes('document') || mimeType.startsWith('text/')) {
    return 'document';
  }
  return 'other';
}

function isTextEditable(mimeType = '', filename = '') {
  const ext = path.extname(filename).toLowerCase();
  if (EDITABLE_EXTS.has(ext)) return true;
  if (mimeType.startsWith('text/') && !mimeType.includes('rtf')) return true;
  if (mimeType === 'application/json' || mimeType === 'application/javascript') return true;
  return false;
}

function getDiskSpace(targetDir) {
  try {
    const resolved = path.resolve(targetDir);
    fs.mkdirSync(resolved, { recursive: true });
    if (typeof fs.statfsSync === 'function') {
      const stats = fs.statfsSync(resolved);
      const total = stats.blocks * stats.bsize;
      const available = stats.bavail * stats.bsize;
      const free = stats.bfree * stats.bsize;
      return {
        supported: true,
        path: resolved,
        total,
        free,
        available,
        used: Math.max(0, total - free)
      };
    }
  } catch (err) {
    // Fallback if statfsSync unavailable
  }
  return {
    supported: false,
    path: path.resolve(targetDir),
    total: 0,
    free: 0,
    available: 0,
    used: 0
  };
}

function ensureUniqueName(name, existingNamesSet, isFolder = false) {
  if (!existingNamesSet.has(name.toLowerCase())) return name;
  const ext = isFolder ? '' : path.extname(name);
  const base = isFolder ? name : name.slice(0, name.length - ext.length);
  let counter = 2;
  while (counter < 10000) {
    const candidate = `${base} (${counter})${ext}`;
    if (!existingNamesSet.has(candidate.toLowerCase())) return candidate;
    counter += 1;
  }
  return `${base} (${Date.now()})${ext}`;
}

module.exports = {
  sanitizeFilename,
  detectMimeType,
  getFileCategory,
  isTextEditable,
  getDiskSpace,
  ensureUniqueName
};
