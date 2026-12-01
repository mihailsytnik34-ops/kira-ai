import React from 'react';
import {
  Search,
  X,
  LayoutGrid,
  List,
  ArrowUpDown,
  Sun,
  Moon,
  Menu,
  Settings,
  Lock,
  LogOut,
  Sparkles
} from 'lucide-react';

const FILTER_CHIPS = [
  { id: 'all', label: 'Все' },
  { id: 'smart_notes', label: '📝 Заметки' },
  { id: 'smart_large', label: '🔥 Крупные >10 МБ' },
  { id: 'image', label: 'Фото' },
  { id: 'video', label: 'Видео' },
  { id: 'document', label: 'Документы' },
  { id: 'audio', label: 'Аудио' },
  { id: 'archive', label: 'Архивы' }
];

const SORT_OPTIONS = [
  { id: 'name', label: 'По имени' },
  { id: 'date', label: 'По дате' },
  { id: 'size', label: 'По размеру' },
  { id: 'type', label: 'По типу' }
];

export function Topbar({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  displayMode,
  onDisplayModeChange,
  sortBy,
  sortDir,
  onSortChange,
  darkMode,
  onToggleDark,
  onOpenMobileMenu,
  onOpenSettings,
  onOpenKiraAI,
  onOpenCommandPalette,
  hasPassword,
  onLogout,
  activeView
}) {
  return (
    <header className="sticky top-0 z-20 bg-white/90 dark:bg-yd-darkBg/90 backdrop-blur-md border-b border-zinc-200/70 dark:border-zinc-800/80">
      <div className="flex items-center gap-3 px-4 lg:px-6 py-3">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          aria-label="Меню"
        >
          <Menu className="w-5 h-5" />
        </button>

          {/* Search bar */}
        <div className="relative flex-1 max-w-2xl">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Поиск файлов, тегов и заметок..."
            className="w-full pl-10 pr-16 py-2.5 text-sm rounded-xl bg-zinc-100/90 dark:bg-yd-darkCard border border-transparent focus:border-yd-yellow focus:bg-white dark:focus:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 outline-none transition"
          />
          {search ? (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Быстрая палитра команд (Ctrl+K)"
                className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 text-[10px] font-bold text-zinc-500 dark:text-zinc-400 hover:text-yd-yellow absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                Ctrl+K
              </button>
            )
          )}
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Sort */}
          {activeView !== 'photos' && (
            <div className="hidden sm:flex items-center bg-zinc-100 dark:bg-yd-darkCard rounded-xl p-0.5 border border-zinc-200/60 dark:border-zinc-700/60">
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value, sortDir)}
                className="bg-transparent text-xs font-medium text-zinc-700 dark:text-zinc-200 pl-2.5 pr-1 py-1.5 outline-none cursor-pointer"
                title="Сортировка"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id} className="bg-white dark:bg-zinc-900">
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => onSortChange(sortBy, sortDir === 'asc' ? 'desc' : 'asc')}
                title={sortDir === 'asc' ? 'По возрастанию' : 'По убыванию'}
                className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 transition"
              >
                <ArrowUpDown className={`w-3.5 h-3.5 transition-transform ${sortDir === 'desc' ? 'rotate-180' : ''}`} />
              </button>
            </div>
          )}

          {/* Grid / List toggle */}
          {activeView !== 'photos' && (
            <div className="flex items-center bg-zinc-100 dark:bg-yd-darkCard rounded-xl p-0.5 border border-zinc-200/60 dark:border-zinc-700/60">
              <button
                onClick={() => onDisplayModeChange('grid')}
                title="Плитка"
                className={`p-1.5 rounded-lg transition ${
                  displayMode === 'grid'
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDisplayModeChange('list')}
                title="Список"
                className={`p-1.5 rounded-lg transition ${
                  displayMode === 'list'
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Quick Kira AI button (1-tap on mobile & desktop) */}
          <button
            onClick={onOpenKiraAI}
            title="Открыть Kira AI"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-yd-yellow dark:hover:bg-yd-yellowHover text-white dark:text-zinc-900 text-xs font-semibold transition shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-yd-yellow dark:text-zinc-900" />
            <span className="hidden xs:inline sm:inline">Kira AI</span>
          </button>

          {/* Theme toggle */}
          <button
            onClick={onToggleDark}
            title={darkMode ? 'Светлая тема' : 'Тёмная тема'}
            className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            {darkMode ? <Sun className="w-4 h-4 text-yd-yellow" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            title="Настройки диска"
            className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Logout if password enabled */}
          {hasPassword && (
            <button
              onClick={onLogout}
              title="Заблокировать диск (выйти)"
              className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick filter chips when searching or in main files view */}
      {(activeView === 'files' || search) && (
        <div className="flex items-center gap-1.5 px-4 lg:px-6 pb-2.5 overflow-x-auto no-scrollbar">
          {FILTER_CHIPS.map((chip) => {
            const active = category === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => onCategoryChange(chip.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-yd-yellow dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 dark:bg-yd-darkCard dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
