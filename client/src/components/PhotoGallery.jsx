import React, { useMemo, useState, useEffect } from 'react';
import { Play, Star, Check, SlidersHorizontal, Calendar } from 'lucide-react';
import { api } from '../api';
import { formatDayGroup, formatBytes } from '../utils/format';

function PhotoThumb({ item }) {
  const [url, setUrl] = useState(() => api.rawUrl(item) || '');
  useEffect(() => {
    let active = true;
    api.resolveFileUrl(item).then((u) => {
      if (active && u) setUrl(u);
    });
    return () => {
      active = false;
    };
  }, [item.id]);

  if (!url) return <div className="w-full h-full bg-zinc-200 dark:bg-zinc-800 animate-pulse" />;
  return (
    <img
      src={url}
      alt={item.name}
      loading="lazy"
      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
    />
  );
}

function formatMonthGroup(ts) {
  if (!ts) return 'Без даты';
  return new Date(ts).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
}

export function PhotoGallery({ items, selectedIds, onSelect, onOpen, onContextMenu, onEditPhoto }) {
  const [groupMode, setGroupMode] = useState('day'); // day | month

  const groups = useMemo(() => {
    const map = new Map();
    const sorted = [...items].sort((a, b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0));
    for (const item of sorted) {
      const ts = item.createdAt || item.updatedAt;
      const label = groupMode === 'month' ? formatMonthGroup(ts) : formatDayGroup(ts);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(item);
    }
    return Array.from(map.entries());
  }, [items, groupMode]);

  return (
    <div className="p-4 lg:px-6 space-y-6">
      {/* Timeline mode bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          <Calendar className="w-4 h-4 text-amber-500" />
          <span>Лента медиа: {items.length}</span>
        </div>
        <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl text-xs">
          <button
            onClick={() => setGroupMode('day')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
              groupMode === 'day' ? 'bg-yd-yellow text-zinc-900' : 'text-zinc-500'
            }`}
          >
            По дням
          </button>
          <button
            onClick={() => setGroupMode('month')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
              groupMode === 'month' ? 'bg-yd-yellow text-zinc-900' : 'text-zinc-500'
            }`}
          >
            По месяцам
          </button>
        </div>
      </div>

      {groups.map(([groupLabel, groupItems]) => (
        <section key={groupLabel}>
          <h3 className="text-sm font-bold text-zinc-700 dark:text-zinc-300 mb-3 flex items-center gap-2 capitalize">
            <span>{groupLabel}</span>
            <span className="text-xs font-normal text-zinc-400">{groupItems.length}</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {groupItems.map((item) => {
              const selected = selectedIds.has(item.id);
              const isVideo = item.category === 'video';
              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || selectedIds.size > 0) {
                      onSelect(item, e);
                    } else {
                      onOpen(item);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onContextMenu(e, item);
                  }}
                  className={`group relative aspect-square rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 cursor-pointer transition ${
                    selected ? 'ring-3 ring-yd-yellow scale-[0.97]' : ''
                  }`}
                >
                  {isVideo ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 text-white p-4 text-center">
                      <div className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-xs flex items-center justify-center mb-2">
                        <Play className="w-6 h-6 fill-white ml-0.5" />
                      </div>
                      <span className="text-xs font-medium truncate max-w-full">{item.name}</span>
                      <span className="text-[11px] text-zinc-400 mt-0.5">{formatBytes(item.size)}</span>
                    </div>
                  ) : (
                    <PhotoThumb item={item} />
                  )}

                  <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition flex items-end justify-between p-2.5 gap-1">
                    <span className="text-xs text-white font-medium truncate">{item.name}</span>
                    {!isVideo && onEditPhoto && (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          const u = await api.resolveFileUrl(item);
                          onEditPhoto(item, u);
                        }}
                        title="Редактировать фото"
                        className="p-1.5 rounded-lg bg-yd-yellow text-zinc-900 shrink-0 hover:scale-105 transition"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(item, { ...e, forceToggle: true });
                    }}
                    className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${
                      selected
                        ? 'bg-yd-yellow border-yd-yellow text-zinc-900 opacity-100'
                        : 'border-white/90 bg-black/25 opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>

                  {item.starred && (
                    <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/45 flex items-center justify-center">
                      <Star className="w-3.5 h-3.5 text-yd-yellow fill-yd-yellow" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
