import React, { useState } from 'react';
import { X, Tag, Palette, Plus } from 'lucide-react';
import { api } from '../api';

export const FOLDER_COLORS = [
  { id: 'amber', label: 'Жёлтый', dot: 'bg-amber-400', iconClass: 'text-amber-400 fill-amber-400/90' },
  { id: 'blue', label: 'Синий', dot: 'bg-blue-500', iconClass: 'text-blue-500 fill-blue-500/85' },
  { id: 'emerald', label: 'Зелёный', dot: 'bg-emerald-500', iconClass: 'text-emerald-500 fill-emerald-500/85' },
  { id: 'violet', label: 'Фиолетовый', dot: 'bg-violet-500', iconClass: 'text-violet-500 fill-violet-500/85' },
  { id: 'rose', label: 'Красный', dot: 'bg-rose-500', iconClass: 'text-rose-500 fill-rose-500/85' },
  { id: 'pink', label: 'Розовый', dot: 'bg-pink-500', iconClass: 'text-pink-500 fill-pink-500/85' },
  { id: 'zinc', label: 'Графит', dot: 'bg-zinc-500', iconClass: 'text-zinc-500 fill-zinc-500/85' }
];

const SUGGESTED_TAGS = ['Важное', 'Работа', 'Личное', 'Документы', 'Учёба', 'Бэкап'];

export function TagsColorModal({ item, onClose, onSaved }) {
  const [color, setColor] = useState(item?.color || 'amber');
  const [tags, setTags] = useState(Array.isArray(item?.tags) ? item.tags : []);
  const [tagInput, setTagInput] = useState('');
  const [busy, setBusy] = useState(false);

  if (!item) return null;

  const addTag = (raw) => {
    const clean = String(raw || '').trim().slice(0, 24);
    if (!clean) return;
    if (!tags.includes(clean)) setTags([...tags, clean]);
    setTagInput('');
  };

  const removeTag = (t) => setTags(tags.filter((x) => x !== t));

  const handleSave = async () => {
    setBusy(true);
    try {
      const res = await api.updateItemMeta(item.id, {
        color: item.type === 'folder' ? color : item.color,
        tags
      });
      onSaved(res.item);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              {item.type === 'folder' ? 'Цвет папки и теги' : 'Теги файла'}
            </h2>
            <p className="text-xs text-zinc-500 truncate">{item.name}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {item.type === 'folder' && (
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-2.5">
                <Palette className="w-3.5 h-3.5" />
                Цвет папки
              </label>
              <div className="flex flex-wrap gap-2.5">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    title={c.label}
                    className={`w-9 h-9 rounded-full ${c.dot} flex items-center justify-center transition ${
                      color === c.id ? 'ring-3 ring-offset-2 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-900 scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-2">
              <Tag className="w-3.5 h-3.5" />
              Теги (по ним работает поиск)
            </label>

            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="Добавить тег..."
                className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => addTag(tagInput)}
                className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200"
                  >
                    #{t}
                    <button onClick={() => removeTag(t)} className="hover:text-red-500">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addTag(s)}
                  className="px-2.5 py-1 rounded-full text-[11px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Отмена
          </button>
          <button
            onClick={handleSave}
            disabled={busy}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 transition"
          >
            {busy ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  );
}
