import React from 'react';
import { X, Download, Share2, Star, Link2 } from 'lucide-react';
import { FileIcon } from './FileIcon';
import { api } from '../api';
import { formatBytes, formatDate, CATEGORY_LABELS, pluralize } from '../utils/format';

export function InfoDrawer({ item, onClose, onShare, onToggleStar, onDownload }) {
  if (!item) return null;

  const isImage = item.type === 'file' && item.category === 'image';

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1px]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm h-full bg-white dark:bg-yd-darkCard border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Свойства</h2>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Preview box */}
          <div className="aspect-video rounded-2xl bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center overflow-hidden border border-zinc-100 dark:border-zinc-800">
            {isImage ? (
              <img src={api.rawUrl(item)} alt={item.name} className="w-full h-full object-contain" />
            ) : (
              <FileIcon item={item} size="lg" />
            )}
          </div>

          <div>
            <div className="text-base font-bold text-zinc-900 dark:text-white break-all">{item.name}</div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {CATEGORY_LABELS[item.category] || 'Файл'}
            </div>
          </div>

          {/* Quick action buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onDownload(item)}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium transition"
            >
              <Download className="w-4 h-4" />
              Скачать
            </button>
            <button
              onClick={() => onShare(item)}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium transition"
            >
              <Share2 className="w-4 h-4" />
              Доступ
            </button>
            <button
              onClick={() => onToggleStar(item)}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium transition"
            >
              <Star className={`w-4 h-4 ${item.starred ? 'text-amber-500 fill-amber-400' : ''}`} />
              {item.starred ? 'Убрать' : 'Важное'}
            </button>
          </div>

          {/* Metadata rows */}
          <dl className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            <Row
              label="Размер"
              value={
                item.type === 'folder'
                  ? `${formatBytes(item.size)} (${pluralize(item.childrenCount || 0, 'объект', 'объекта', 'объектов')})`
                  : formatBytes(item.size)
              }
            />
            {item.mimeType && <Row label="MIME-тип" value={item.mimeType} />}
            <Row label="Создан" value={formatDate(item.createdAt)} />
            <Row label="Изменён" value={formatDate(item.updatedAt)} />
            <Row
              label="Общий доступ"
              value={
                item.share ? (
                  <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                    <Link2 className="w-3.5 h-3.5" /> Активна ссылка
                  </span>
                ) : (
                  'Только для вас'
                )
              }
            />
          </dl>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="py-2.5 flex items-start justify-between gap-4">
      <dt className="text-zinc-500 shrink-0">{label}</dt>
      <dd className="text-zinc-800 dark:text-zinc-200 text-right break-all">{value}</dd>
    </div>
  );
}
