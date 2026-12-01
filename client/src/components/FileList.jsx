import React, { useState } from 'react';
import { Star, Link2, Check, MoreVertical, Download, Share2 } from 'lucide-react';
import { FileIcon } from './FileIcon';
import { api } from '../api';
import { formatBytes, formatDate, pluralize } from '../utils/format';

export function FileList({
  items,
  selectedIds,
  onSelect,
  onOpen,
  onContextMenu,
  onDropMove,
  onToggleStar,
  onShare,
  onDownloadItem,
  isTrashView
}) {
  const [dragOverFolderId, setDragOverFolderId] = useState(null);

  return (
    <div className="px-4 lg:px-6 py-3">
      <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden bg-white dark:bg-yd-darkCard">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200/80 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-zinc-900/40">
              <th className="w-10 pl-4 py-2.5" />
              <th className="py-2.5 pr-3">Название</th>
              <th className="hidden md:table-cell py-2.5 px-3 w-44">Изменён</th>
              <th className="hidden sm:table-cell py-2.5 px-3 w-28 text-right">Размер</th>
              <th className="py-2.5 pr-4 w-28 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {items.map((item) => {
              const selected = selectedIds.has(item.id);
              const isDropTarget = dragOverFolderId === item.id;
              const isImage = item.type === 'file' && item.category === 'image';

              return (
                <tr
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
                  onClick={(e) => onSelect(item, e)}
                  onDoubleClick={() => onOpen(item)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onContextMenu(e, item);
                  }}
                  className={`group cursor-pointer select-none transition-colors ${
                    isDropTarget
                      ? 'bg-amber-100/70 dark:bg-amber-900/30'
                      : selected
                      ? 'bg-amber-50/70 dark:bg-amber-950/25'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <td className="pl-4 py-2.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(item, { ...e, forceToggle: true });
                      }}
                      className={`w-4 h-4 rounded border flex items-center justify-center transition ${
                        selected
                          ? 'bg-yd-yellow border-amber-500 text-zinc-900'
                          : 'border-zinc-300 dark:border-zinc-600 opacity-50 group-hover:opacity-100'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {isImage ? (
                        <img
                          src={api.rawUrl(item)}
                          alt=""
                          loading="lazy"
                          className="w-8 h-8 rounded-lg object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                        />
                      ) : (
                        <div className="w-8 h-8 flex items-center justify-center shrink-0">
                          <FileIcon item={item} size="sm" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100 truncate">
                            {item.name}
                          </span>
                          {item.share && (
                            <span title="Общий доступ" className="text-blue-500 shrink-0">
                              <Link2 className="w-3.5 h-3.5" />
                            </span>
                          )}
                          {Array.isArray(item.tags) &&
                            item.tags.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-medium shrink-0"
                              >
                                #{t}
                              </span>
                            ))}
                        </div>
                        {item.locationPath && item.locationPath !== '/' && (
                          <div className="text-[11px] text-zinc-400 truncate">{item.locationPath}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="hidden md:table-cell py-2.5 px-3 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    {formatDate(item.updatedAt)}
                  </td>
                  <td className="hidden sm:table-cell py-2.5 px-3 text-xs text-zinc-500 dark:text-zinc-400 text-right whitespace-nowrap">
                    {item.type === 'folder'
                      ? pluralize(item.childrenCount || 0, 'файл', 'файла', 'файлов')
                      : formatBytes(item.size)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center justify-end gap-1">
                      {!isTrashView && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleStar(item);
                            }}
                            title={item.starred ? 'Убрать из избранного' : 'В избранное'}
                            className={`p-1.5 rounded-lg transition ${
                              item.starred
                                ? 'text-amber-500'
                                : 'text-zinc-400 opacity-0 group-hover:opacity-100 hover:text-amber-500'
                            }`}
                          >
                            <Star className={`w-4 h-4 ${item.starred ? 'fill-amber-400' : ''}`} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onShare(item);
                            }}
                            title="Поделиться"
                            className="p-1.5 rounded-lg text-zinc-400 opacity-0 group-hover:opacity-100 hover:text-blue-500 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDownloadItem(item);
                            }}
                            title="Скачать"
                            className="p-1.5 rounded-lg text-zinc-400 opacity-0 group-hover:opacity-100 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-700 transition"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onContextMenu(e, item);
                        }}
                        title="Меню"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-700 transition"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
