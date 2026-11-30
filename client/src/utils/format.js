export function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes <= 0) return '0 Б';
  const k = 1024;
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ', 'ПБ'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const val = bytes / Math.pow(k, i);
  const formatted = i === 0 ? Math.round(val).toString() : val.toFixed(val >= 100 ? 0 : decimals).replace(/\.0$/, '');
  return `${formatted} ${units[i]}`;
}

export function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (sameDay) {
    return `Сегодня, ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
  }
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatDayGroup(ts) {
  const d = new Date(ts);
  const now = new Date();
  const diffDays = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  });
}

export function pluralize(count, one, few, many) {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return `${count} ${many}`;
  if (n1 > 1 && n1 < 5) return `${count} ${few}`;
  if (n1 === 1) return `${count} ${one}`;
  return `${count} ${many}`;
}

export const CATEGORY_LABELS = {
  all: 'Все',
  folder: 'Папка',
  image: 'Фото',
  video: 'Видео',
  audio: 'Аудио',
  document: 'Документы',
  code: 'Код и текст',
  archive: 'Архивы',
  other: 'Другое',
  trash: 'Корзина'
};

export const CATEGORY_COLORS = {
  image: '#10b981',
  video: '#f43f5e',
  audio: '#8b5cf6',
  document: '#3b82f6',
  code: '#6366f1',
  archive: '#f59e0b',
  other: '#64748b',
  trash: '#94a3b8'
};

export function getExtension(filename = '') {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0) return '';
  return filename.slice(idx + 1).toUpperCase().slice(0, 5);
}
