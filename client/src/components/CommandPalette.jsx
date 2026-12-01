import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Sparkles,
  FileText,
  CheckSquare,
  Bookmark,
  Copy,
  Mic,
  ScanLine,
  Languages,
  FileOutput,
  Video,
  Network,
  PenTool,
  QrCode,
  Loader2,
  X
} from 'lucide-react';
import { api } from '../api';
import { getTasks, getBookmarks, getSnippets } from '../utils/organizerStore';
import { searchDiskTextContent } from '../utils/aiProviders';

export function CommandPalette({
  open,
  onClose,
  allFiles = [],
  onOpenFile,
  onSelectView,
  onAskKira,
  onLaunchTool
}) {
  const [query, setQuery] = useState('');
  const [deepHits, setDeepHits] = useState([]);
  const [searchingDeep, setSearchingDeep] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setDeepHits([]);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
        else onLaunchTool('open-palette');
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onLaunchTool]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const tasks = getTasks().filter((t) => !q || t.title.toLowerCase().includes(q)).slice(0, 5);
  const bookmarks = getBookmarks()
    .filter((b) => !q || b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q))
    .slice(0, 4);
  const snippets = getSnippets()
    .filter((s) => !q || s.title.toLowerCase().includes(q) || s.content.toLowerCase().includes(q))
    .slice(0, 4);
  const files = allFiles.filter((f) => !q || f.name.toLowerCase().includes(q)).slice(0, 6);

  const tools = [
    { id: 'recorder', label: 'Диктофон + Whisper ИИ', icon: Mic },
    { id: 'translator', label: 'Живой голосовой переводчик', icon: Languages },
    { id: 'scanner', label: 'Скан документа + подпись', icon: ScanLine },
    { id: 'converter', label: 'Конвертер фото / Сборка PDF', icon: FileOutput },
    { id: 'video', label: 'Запись экрана / Видео-заметка', icon: Video },
    { id: 'sketch', label: 'Рисовалка и наброски', icon: PenTool },
    { id: 'graph', label: 'Граф знаний [[заметок]]', icon: Network },
    { id: 'qr', label: 'Быстрый QR-перенос', icon: QrCode }
  ].filter((t) => !q || t.label.toLowerCase().includes(q));

  const runDeepContentSearch = async () => {
    if (!query.trim() || searchingDeep) return;
    setSearchingDeep(true);
    try {
      const hits = await searchDiskTextContent(api, query.trim());
      setDeepHits(hits);
    } finally {
      setSearchingDeep(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[10vh] p-3" onClick={onClose}>
      <div
        className="w-full max-w-2xl bg-white dark:bg-zinc-950 rounded-3xl border border-zinc-200 dark:border-orange-500/30 shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-5 h-5 text-yd-yellow shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                runDeepContentSearch();
              }
            }}
            placeholder="Поиск файлов, текста внутри заметок, задач, инструментов или вопрос Кире..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          {query && (
            <button
              onClick={runDeepContentSearch}
              className="px-2.5 py-1 rounded-lg bg-yd-yellow/15 text-yd-yellow text-[11px] font-bold hover:bg-yd-yellow hover:text-zinc-950 transition shrink-0"
            >
              {searchingDeep ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Искать в тексте'}
            </button>
          )}
          <button onClick={onClose} className="p-1 rounded-lg text-zinc-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {query.trim() && (
            <button
              onClick={() => {
                onAskKira(query.trim());
                onClose();
              }}
              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-yd-yellow/15 hover:bg-yd-yellow/25 border border-yd-yellow/30 text-left transition"
            >
              <Sparkles className="w-5 h-5 text-yd-yellow shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-yd-yellow">Спросить Kira AI</div>
                <div className="text-xs truncate">«{query.trim()}»</div>
              </div>
            </button>
          )}

          {deepHits.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-yd-yellow px-2 mb-1.5">
                Найдено внутри текста файлов ({deepHits.length})
              </div>
              <div className="space-y-1">
                {deepHits.map((h) => (
                  <button
                    key={h.item.id}
                    onClick={() => {
                      onOpenFile(h.item);
                      onClose();
                    }}
                    className="w-full flex flex-col px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-left"
                  >
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-yd-yellow" /> {h.item.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 line-clamp-2 mt-0.5">{h.snippet}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {files.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 mb-1">Файлы</div>
              <div className="space-y-0.5">
                {files.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      onOpenFile(f);
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs text-left"
                  >
                    <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span className="truncate font-medium">{f.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tools.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 mb-1">Инструменты</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {tools.map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => {
                        onLaunchTool(t.id);
                        onClose();
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs text-left"
                    >
                      <Icon className="w-4 h-4 text-yd-yellow shrink-0" />
                      <span className="font-medium truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tasks.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 mb-1">Задачи</div>
              {tasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectView('organizer');
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs text-left"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-yd-yellow shrink-0" />
                  <span className={`truncate ${t.done ? 'line-through text-zinc-500' : ''}`}>{t.title}</span>
                </button>
              ))}
            </div>
          )}

          {snippets.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 mb-1">Сниппеты (копировать)</div>
              {snippets.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    navigator.clipboard?.writeText(s.content).catch(() => {});
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs text-left"
                >
                  <span className="truncate font-medium">{s.title}</span>
                  <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {bookmarks.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 mb-1">Закладки</div>
              {bookmarks.map((b) => (
                <a
                  key={b.id}
                  href={b.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={onClose}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs"
                >
                  <Bookmark className="w-3.5 h-3.5 text-yd-yellow shrink-0" />
                  <span className="truncate">{b.title}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
