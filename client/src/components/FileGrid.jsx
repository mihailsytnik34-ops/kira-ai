import React, { useState } from 'react';
import { Star, Link2, Check, MoreVertical, Play } from 'lucide-react';
import { FileIcon } from './FileIcon';
import { api } from '../api';
import { formatBytes, pluralize } from '../utils/format';

export function FileGrid({
  items,
  selectedIds,
  onSelect,
  onOpen,
  onContextMenu,
  onDropMove,
  onToggleStar,
  isTrashView
}) {
  const [dragOverFolderId, setDragOverFolderId] = useState(null);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5 p-4 lg:px-6">
      {items.map((item) => {
        const selected = selectedIds.has(item.id);
        const isImage = item.type === 'file' && item.category === 'image';
        const isVideo = item.type === 'file' && item.category === 'video';
        const isDropTarget = dragOverFolderId === item.id;

        return (
          <div
            key={item.id}
            draggable={!isTrashView}
            onDragStart={(e) => {
              const idsToMove = selected ? Array.from(selectedIds) : [item.id];
              e.dataTransfer.setData('application/x-kira-ids', JSON.stringify(idsToMove));
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              if (item.type === 'folder' && !isTrashView && e.dataTransfer.types.includes('application/x-kira-ids')) {
                e.preventDefault();
                e.stopPropagation();
                setDragOverFolderId(item.id);
              }
            }}
            onDragLeave={() => {
              if (dragOverFolderId === item.id) setDragOverFolderId(null);
            }}
            onDrop={(e) => {
              if (item.type === 'folder' && !isTrashView) {
                const raw = e.dataTransfer.getData('application/x-kira-ids');
                if (raw) {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverFolderId(null);
                  try {
                    const ids = JSON.parse(raw);
                    if (Array.isArray(ids) && !ids.includes(item.id)) {
                      onDropMove(ids, item.id);
                    }
                  } catch {}
                }
              }
            }}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) {
                onSelect(item, e);
              } else {
                onSelect(item, e);
              }
            }}
            onDoubleClick={() => onOpen(item)}
            onContextMenu={(e) => {
              e.preventDefault();
              onContextMenu(e, item);
            }}
            className={`group relative flex flex-col rounded-2xl border transition-all cursor-pointer select-none overflow-hidden file-card-shadow ${
              isDropTarget
                ? 'border-amber-400 ring-2 ring-amber-400/50 bg-amber-50/70 dark:bg-amber-950/30 scale-[1.02]'
                : selected
                ? 'border-amber-400 ring-2 ring-amber-400/40 bg-amber-50/40 dark:bg-amber-950/20'
                : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-yd-darkCard hover:border-zinc-300 dark:hover:border-zinc-700'
            }`}
          >
            {/* Preview thumbnail area */}
            <div className="relative aspect-[4/3] w-full bg-zinc-50 dark:bg-zinc-900/60 flex items-center justify-center overflow-hidden">
              {isImage ? (
                <img
                  src={api.rawUrl(item)}
                  alt={item.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="group-hover:scale-105 transition-transform duration-200">
                  <FileIcon item={item} size="lg" />
                </div>
              )}

              {isVideo && (
                <div className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center backdrop-blur-xs">
                  <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                </div>
              )}

              {/* Selection checkbox */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(item, { ...e, forceToggle: true });
                }}
                className={`absolute top-2.5 left-2.5 w-5 h-5 rounded-md border flex items-center justify-center transition ${
                  selected
                    ? 'bg-yd-yellow border-amber-500 text-zinc-900 opacity-100'
                    : 'bg-white/90 dark:bg-zinc-900/90 border-zinc-300 dark:border-zinc-600 opacity-0 group-hover:opacity-100'
                }`}
                title="Выбрать"
              >
                {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </button>

              {/* Top-right badges / menu */}
              <div className="absolute top-2 right-2 flex items-center gap-1">
                {item.share && (
                  <span
                    title="Открыт общий доступ по ссылке"
                    className="w-6 h-6 rounded-lg bg-blue-500/90 text-white flex items-center justify-center shadow-xs"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </span>
                )}
                {!isTrashView && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleStar(item);
                    }}
                    title={item.starred ? 'Убрать из избранного' : 'В избранное'}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition ${
                      item.starred
                        ? 'bg-amber-400/95 text-zinc-900 opacity-100 shadow-xs'
                        : 'bg-white/85 dark:bg-zinc-900/85 text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-amber-500'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${item.starred ? 'fill-zinc-900' : ''}`} />
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onContextMenu(e, item);
                  }}
                  title="Действия"
                  className="w-6 h-6 rounded-lg bg-white/85 dark:bg-zinc-900/85 text-zinc-600 dark:text-zinc-300 opacity-0 group-hover:opacity-100 hover:bg-white dark:hover:bg-zinc-800 flex items-center justify-center transition"
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Footer info */}
            <div className="px-3 py-2.5 flex flex-col gap-0.5">
              <div
                className="text-[13px] font-medium text-zinc-800 dark:text-zinc-100 truncate"
                title={item.name}
              >
                {item.name}
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>
                  {item.type === 'folder'
                    ? pluralize(item.childrenCount || 0, 'файл', 'файла', 'файлов')
                    : formatBytes(item.size)}
                </span>
                {item.locationPath && item.locationPath !== '/' && (
                  <span className="truncate max-w-[90px] ml-2 opacity-75" title={item.locationPath}>
                    {item.locationPath}
                  </span>
                )}
              </div>
              {Array.isArray(item.tags) && item.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {item.tags.slice(0, 2).map((t) => (
                    <span
                      key={t}
                      className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-medium truncate max-w-[80px]"
                    >
                      #{t}
                    </span>
                  ))}
                  {item.tags.length > 2 && (
                    <span className="text-[10px] text-zinc-400">+{item.tags.length - 2}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
