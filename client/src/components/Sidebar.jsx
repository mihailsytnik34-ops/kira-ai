import React, { useState, useRef, useEffect } from 'react';
import {
  Cloud,
  Upload,
  Plus,
  HardDrive,
  Clock,
  Image as ImageIcon,
  Music,
  Star,
  Shield,
  Link2,
  Trash2,
  FolderPlus,
  FilePlus2,
  FolderUp,
  Settings,
  Sparkles,
  X,
  LayoutGrid,
  Mic,
  ScanLine,
  PenTool,
  Home
} from 'lucide-react';
import { formatBytes, CATEGORY_COLORS } from '../utils/format';

const NAV_ITEMS = [
  { id: 'home', label: 'Главная', icon: Home },
  { id: 'files', label: 'Файлы', icon: HardDrive },
  { id: 'recent', label: 'Последние', icon: Clock },
  { id: 'photos', label: 'Фото', icon: ImageIcon },
  { id: 'music', label: 'Музыка', icon: Music },
  { id: 'organizer', label: 'Органайзер', icon: LayoutGrid },
  { id: 'starred', label: 'Избранное', icon: Star },
  { id: 'vault', label: 'Сейф', icon: Shield },
  { id: 'shared', label: 'Общий доступ', icon: Link2 },
  { id: 'trash', label: 'Корзина', icon: Trash2 }
];

export function Sidebar({
  activeView,
  onSelectView,
  storage,
  settings,
  onUploadFilesClick,
  onUploadFolderClick,
  onCreateFolderClick,
  onCreateDocClick,
  onOpenRecorder,
  onOpenScanner,
  onOpenSketch,
  onOpenSettings,
  onOpenKiraAI,
  mobileOpen,
  onCloseMobile
}) {
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [uploadMenuOpen, setUploadMenuOpen] = useState(false);
  const createRef = useRef(null);
  const uploadRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (createRef.current && !createRef.current.contains(e.target)) setCreateMenuOpen(false);
      if (uploadRef.current && !uploadRef.current.contains(e.target)) setUploadMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const usedBytes = storage?.usedBytes || 0;
  const quotaBytes = storage?.quotaBytes || 2048 * 1024 ** 3;
  const percentUsed = Math.min(100, quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0);

  const segments = ['image', 'video', 'document', 'audio', 'archive', 'code', 'other', 'trash']
    .map((key) => ({
      key,
      bytes: storage?.breakdown?.[key] || 0,
      color: CATEGORY_COLORS[key]
    }))
    .filter((s) => s.bytes > 0);

  const sidebarBody = (
    <aside className="flex flex-col h-full w-64 bg-yd-sidebar dark:bg-yd-darkSidebar border-r border-zinc-200/80 dark:border-zinc-800/80 select-none">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <button
          onClick={() => {
            onSelectView('files');
            onCloseMobile?.();
          }}
          className="flex items-center gap-2.5 group text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-yd-yellow flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Cloud className="w-5 h-5 text-zinc-900 fill-zinc-900" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[17px] leading-tight tracking-tight text-zinc-900 dark:text-white truncate">
              {settings?.diskName || 'Kira Диск'}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate flex items-center gap-1">
              {settings?.encryptionEnabled && (
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Шифрование AES-256-GCM активно" />
              )}
              <span className="truncate">
                {settings?.encryptionEnabled ? 'AES-256 защита' : settings?.ownerName || 'Личное хранилище'}
              </span>
            </div>
          </div>
        </button>
        {mobileOpen && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Primary CTA buttons (Yandex Disk signature yellow + white buttons) */}
      <div className="px-4 space-y-2 mb-4">
        <div className="relative" ref={uploadRef}>
          <div className="flex rounded-xl overflow-hidden shadow-sm">
            <button
              onClick={() => {
                onUploadFilesClick();
                onCloseMobile?.();
              }}
              className="flex-1 flex items-center justify-center gap-2 bg-yd-yellow hover:bg-yd-yellowHover active:scale-[0.99] text-zinc-900 font-semibold text-sm py-2.5 px-3 transition"
            >
              <Upload className="w-4 h-4 stroke-[2.3]" />
              <span>Загрузить</span>
            </button>
            <button
              onClick={() => setUploadMenuOpen((v) => !v)}
              title="Варианты загрузки"
              className="bg-yd-yellow hover:bg-yd-yellowHover border-l border-amber-500/25 px-2.5 text-zinc-900 transition flex items-center"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
          {uploadMenuOpen && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-yd-darkCard rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-700 py-1.5 z-30">
              <button
                onClick={() => {
                  setUploadMenuOpen(false);
                  onUploadFilesClick();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Upload className="w-4 h-4 text-amber-500" />
                Загрузить файлы
              </button>
              <button
                onClick={() => {
                  setUploadMenuOpen(false);
                  onUploadFolderClick();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <FolderUp className="w-4 h-4 text-blue-500" />
                Загрузить папку целиком
              </button>
            </div>
          )}
        </div>

        <div className="relative" ref={createRef}>
          <button
            onClick={() => setCreateMenuOpen((v) => !v)}
            className="w-full flex items-center justify-center gap-2 bg-white dark:bg-yd-darkCard hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 font-medium text-sm py-2.5 px-4 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 shadow-xs transition"
          >
            <Plus className="w-4 h-4 stroke-[2.2]" />
            <span>Создать</span>
          </button>

          {createMenuOpen && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-yd-darkCard rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-700 py-1.5 z-30">
              <button
                onClick={() => {
                  setCreateMenuOpen(false);
                  onCreateFolderClick();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <FolderPlus className="w-4 h-4 text-amber-500" />
                Новую папку
              </button>
              <button
                onClick={() => {
                  setCreateMenuOpen(false);
                  onCreateDocClick();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <FilePlus2 className="w-4 h-4 text-blue-500" />
                Текстовый документ
              </button>
              <div className="my-1 border-t border-zinc-200/70 dark:border-zinc-700/70" />
              <button
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenScanner?.();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <ScanLine className="w-4 h-4 text-cyan-500" />
                Скан документа
              </button>
              <button
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenRecorder?.();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Mic className="w-4 h-4 text-rose-500" />
                Диктофон (Whisper)
              </button>
              <button
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenSketch?.();
                  onCloseMobile?.();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <PenTool className="w-4 h-4 text-emerald-500" />
                Рисунок / набросок
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const badge =
            item.id === 'trash' && storage?.trashCount > 0
              ? storage.trashCount
              : item.id === 'shared' && storage?.sharedCount > 0
              ? storage.sharedCount
              : null;

          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile?.();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                active
                  ? 'bg-zinc-900/8 dark:bg-white/10 text-zinc-950 dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-[18px] h-[18px] ${
                    active ? 'text-amber-500 dark:text-yd-yellow' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                />
                {item.label}
              </span>
              {badge !== null && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Kira AI button + Storage usage card */}
      <div className="p-4 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5">
        <button
          onClick={() => {
            onOpenKiraAI?.();
            onCloseMobile?.();
          }}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-yd-yellow dark:hover:bg-yd-yellowHover text-white dark:text-zinc-900 font-semibold text-xs shadow-sm transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-yd-yellow dark:text-zinc-900" />
          <span>⬡ Спросить Kira AI</span>
        </button>

        <div className="bg-white dark:bg-yd-darkCard rounded-2xl p-3.5 border border-zinc-200/80 dark:border-zinc-700/70">
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
              {formatBytes(usedBytes)}
            </span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              из {formatBytes(quotaBytes, 0)}
            </span>
          </div>

          {/* Segmented progress bar */}
          <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex mb-2.5">
            {usedBytes > 0 ? (
              segments.map((seg) => {
                const widthPct = Math.max(2, (seg.bytes / quotaBytes) * 100);
                return (
                  <div
                    key={seg.key}
                    style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  />
                );
              })
            ) : (
              <div className="w-0 h-full bg-yd-yellow" />
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mb-2.5">
            <span>Свободно {formatBytes(Math.max(0, quotaBytes - usedBytes), 0)}</span>
            <span>{percentUsed < 0.1 && usedBytes > 0 ? '<0.1%' : `${percentUsed.toFixed(1)}%`}</span>
          </div>

          <button
            onClick={() => {
              onOpenSettings();
              onCloseMobile?.();
            }}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Место и настройки</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarBody}</div>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
