import React, { useState, useEffect, useRef } from 'react';
import { X, FolderPlus, FilePlus2, Pencil } from 'lucide-react';

export function CreateModal({ mode, initialValue = '', onClose, onSubmit }) {
  const [value, setValue] = useState(initialValue);
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    setValue(initialValue);
    setContent('');
    setError('');
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        if (mode === 'rename') {
          const dot = initialValue.lastIndexOf('.');
          inputRef.current.setSelectionRange(0, dot > 0 ? dot : initialValue.length);
        } else {
          inputRef.current.select();
        }
      }
    }, 30);
  }, [mode, initialValue]);

  if (!mode) return null;

  const titles = {
    folder: 'Новая папка',
    doc: 'Новый текстовый документ',
    rename: 'Переименовать'
  };

  const Icon = mode === 'folder' ? FolderPlus : mode === 'doc' ? FilePlus2 : Pencil;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!value.trim()) {
      setError('Введите название');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(value.trim(), content);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-yd-yellow flex items-center justify-center">
              <Icon className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">{titles[mode]}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              Название
            </label>
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={mode === 'folder' ? 'Например, Фото 2026' : 'Например, заметки.md'}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
            />
          </div>

          {mode === 'doc' && (
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                Содержимое (необязательно)
              </label>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Начните писать текст или заметку..."
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400 resize-none"
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 transition disabled:opacity-50"
          >
            {busy ? 'Сохранение...' : mode === 'rename' ? 'Сохранить' : 'Создать'}
          </button>
        </div>
      </form>
    </div>
  );
}
