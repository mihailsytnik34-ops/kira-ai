import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  CheckSquare,
  Check,
  Wallet,
  Flame,
  Droplets,
  HardDrive,
  Mic,
  ScanLine,
  Languages,
  FileOutput,
  Video,
  Network,
  Command,
  ArrowRight,
  Clock,
  Shield
} from 'lucide-react';
import { formatBytes } from '../utils/format';
import {
  getTasks,
  toggleTask,
  getExpenses,
  getSubscriptions,
  getHabits,
  toggleHabitDate,
  calcHabitStreak,
  getHealthLogs,
  updateTodayHealth
} from '../utils/organizerStore';
import { FileIcon } from './FileIcon';

export function HomeDashboard({
  settings,
  storage,
  recentItems = [],
  onOpenItem,
  onSelectView,
  onOpenKira,
  onAskKira,
  onOpenPalette,
  onDailyNote,
  onOpenRecorder,
  onOpenScanner,
  onOpenTranslator,
  onOpenConverter,
  onOpenVideoRecorder,
  onOpenGraph
}) {
  const [quickAsk, setQuickAsk] = useState('');
  const [tasks, setTasks] = useState(getTasks);
  const [expenses, setExpenses] = useState(getExpenses);
  const [subs, setSubs] = useState(getSubscriptions);
  const [habits, setHabits] = useState(getHabits);
  const [health, setHealth] = useState(getHealthLogs);

  const sync = () => {
    setTasks(getTasks());
    setExpenses(getExpenses());
    setSubs(getSubscriptions());
    setHabits(getHabits());
    setHealth(getHealthLogs());
  };

  useEffect(() => {
    window.addEventListener('kira-organizer-updated', sync);
    return () => window.removeEventListener('kira-organizer-updated', sync);
  }, []);

  const todayKey = new Date().toISOString().slice(0, 10);
  const hour = new Date().getHours();
  const greeting =
    hour < 6 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';

  const activeTasks = tasks.filter((t) => !t.done);
  const monthPrefix = todayKey.slice(0, 7);
  const monthOut = expenses
    .filter((e) => (e.date || '').startsWith(monthPrefix) && e.type !== 'income')
    .reduce((s, e) => s + e.amount, 0);
  const monthIn = expenses
    .filter((e) => (e.date || '').startsWith(monthPrefix) && e.type === 'income')
    .reduce((s, e) => s + e.amount, 0);
  const subsMonthly = useMemo(
    () => subs.reduce((s, x) => s + (x.cycle === 'yearly' ? x.amount / 12 : x.amount), 0),
    [subs]
  );

  const todayHealth = health[todayKey] || { water: 0, sleep: '', weight: '' };
  const usedBytes = storage?.usedBytes || 0;
  const quotaBytes = storage?.quotaBytes || 2048 * 1024 ** 3;
  const pct = Math.min(100, quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0);

  const handlePlanDay = () => {
    const taskLines = activeTasks.slice(0, 8).map((t) => `- ${t.title}${t.dueDate ? ` (до ${t.dueDate})` : ''}`).join('\n');
    const habitLines = habits.map((h) => `- ${h.emoji} ${h.name}`).join('\n');
    onAskKira(
      `Составь для меня чёткий, мотивирующий план дня на сегодня (${new Date().toLocaleDateString('ru-RU')}) с учётом моих активных задач и привычек.\n\nЗадачи:\n${taskLines || '(пока нет)'}\n\nПривычки:\n${habitLines || '(пока нет)'}`
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-4 lg:px-6 space-y-5 pb-12">
      {/* Hero Banner — Black & Molten Orange Kira OS */}
      <div className="relative overflow-hidden rounded-3xl bg-zinc-950 border border-orange-500/25 p-5 sm:p-6 text-white shadow-xl kira-glow">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-yd-yellow/15 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-yd-yellow/15 border border-yd-yellow/30 text-yd-yellow text-[11px] font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5" /> KIRA OS · КОМАНДНЫЙ ЦЕНТР
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              {greeting}{settings?.ownerName ? `, ${settings.ownerName}` : ''}!
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              {new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })} · Активных задач: {activeTasks.length} · Файлов: {storage?.totalFiles || 0}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handlePlanDay}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-extrabold shadow-lg transition active:scale-95"
            >
              <Sparkles className="w-4 h-4" /> План дня от Киры
            </button>
            <button onClick={onDailyNote} className="px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold transition">
              📝 Заметка дня
            </button>
            <button
              onClick={onOpenPalette}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold transition"
            >
              <Command className="w-3.5 h-3.5 text-yd-yellow" /> Поиск Ctrl+K
            </button>
          </div>
        </div>

        {/* Instant Kira prompt bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickAsk.trim()) {
              onOpenKira();
              return;
            }
            onAskKira(quickAsk.trim());
            setQuickAsk('');
          }}
          className="relative mt-4 flex gap-2"
        >
          <input
            type="text"
            value={quickAsk}
            onChange={(e) => setQuickAsk(e.target.value)}
            placeholder="Спроси Киру о чём угодно, диктуй задачу или трату..."
            className="flex-1 px-4 py-3 text-sm rounded-2xl bg-white/5 border border-white/10 focus:border-yd-yellow outline-none text-white placeholder-zinc-500"
          />
          <button
            type="submit"
            className="px-4 py-3 rounded-2xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 font-bold text-xs shrink-0 transition"
          >
            Спросить
          </button>
        </form>
      </div>

      {/* Quick Tools Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
        {[
          { label: 'Диктофон', icon: Mic, onClick: onOpenRecorder },
          { label: 'Переводчик', icon: Languages, onClick: onOpenTranslator },
          { label: 'Скан + подпись', icon: ScanLine, onClick: onOpenScanner },
          { label: 'Фото → PDF', icon: FileOutput, onClick: onOpenConverter },
          { label: 'Видео / Экран', icon: Video, onClick: onOpenVideoRecorder },
          { label: 'Граф знаний', icon: Network, onClick: onOpenGraph }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.label}
              onClick={t.onClick}
              className="kira-card group flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800 hover:border-yd-yellow/70 transition text-center"
            >
              <div className="w-9 h-9 rounded-xl bg-yd-yellow/15 text-yd-yellow group-hover:bg-yd-yellow group-hover:text-zinc-950 flex items-center justify-center transition">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-semibold truncate max-w-full">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Bento 1: Tasks */}
        <div className="kira-card p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckSquare className="w-4 h-4 text-yd-yellow" />
                Задачи ({activeTasks.length})
              </div>
              <button
                onClick={() => onSelectView('organizer')}
                className="text-[11px] text-yd-yellow font-semibold inline-flex items-center gap-0.5 hover:underline"
              >
                Все <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {activeTasks.length === 0 ? (
              <div className="text-xs text-zinc-500 py-6 text-center">Все задачи выполнены! 🎉</div>
            ) : (
              <div className="space-y-1.5">
                {activeTasks.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      toggleTask(t.id);
                      sync();
                    }}
                    className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/80 text-left text-xs transition"
                  >
                    <span className="w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 flex items-center justify-center shrink-0">
                      {t.done && <Check className="w-3 h-3 text-yd-yellow" />}
                    </span>
                    <span className="truncate flex-1 font-medium">{t.title}</span>
                    {t.dueDate && <span className="text-[10px] text-zinc-400 shrink-0">{t.dueDate.slice(5)}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bento 2: Finances & Subscriptions */}
        <div className="kira-card p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Wallet className="w-4 h-4 text-yd-yellow" />
              Финансы месяца
            </div>
            <button
              onClick={() => onSelectView('organizer')}
              className="text-[11px] text-yd-yellow font-semibold inline-flex items-center gap-0.5 hover:underline"
            >
              Подробнее <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/60 dark:border-zinc-800">
              <div className="text-[10px] text-zinc-500">Расходы</div>
              <div className="text-base font-black text-red-500 mt-0.5">−{monthOut.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/60 dark:border-zinc-800">
              <div className="text-[10px] text-zinc-500">Доходы</div>
              <div className="text-base font-black text-emerald-500 mt-0.5">+{monthIn.toLocaleString('ru-RU')} ₽</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs px-1 pt-1 border-t border-zinc-200/60 dark:border-zinc-800">
            <span className="text-zinc-500">Подписки ({subs.length}):</span>
            <span className="font-bold text-yd-yellow">~{Math.round(subsMonthly).toLocaleString('ru-RU')} ₽/мес</span>
          </div>
        </div>

        {/* Bento 3: Habits & Water Health */}
        <div className="kira-card p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Flame className="w-4 h-4 text-yd-yellow" />
              Привычки и вода
            </div>
            <button
              onClick={() => {
                updateTodayHealth({ water: (todayHealth.water || 0) + 1 });
                sync();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 text-xs font-bold transition"
            >
              <Droplets className="w-3.5 h-3.5" /> +1 ({todayHealth.water || 0}/8)
            </button>
          </div>
          {habits.length === 0 ? (
            <div className="text-xs text-zinc-500 py-4 text-center">
              Добавьте привычки в Органайзере для отслеживания серий 🔥
            </div>
          ) : (
            <div className="space-y-1.5">
              {habits.slice(0, 3).map((h) => {
                const doneToday = (h.dates || []).includes(todayKey);
                const streak = calcHabitStreak(h.dates);
                return (
                  <button
                    key={h.id}
                    onClick={() => {
                      toggleHabitDate(h.id, todayKey);
                      sync();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition ${
                      doneToday
                        ? 'bg-yd-yellow/20 border border-yd-yellow/40 font-bold'
                        : 'bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/60 dark:border-zinc-800'
                    }`}
                  >
                    <span className="truncate">
                      {h.emoji} {h.name}
                    </span>
                    <span className="text-[11px] font-bold text-yd-yellow shrink-0">🔥 {streak}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bento 4: Recent Files (span 2 on lg) */}
        <div className="kira-card md:col-span-2 p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Clock className="w-4 h-4 text-yd-yellow" />
              Недавние файлы
            </div>
            <button
              onClick={() => onSelectView('files')}
              className="text-[11px] text-yd-yellow font-semibold inline-flex items-center gap-0.5 hover:underline"
            >
              Открыть Диск <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentItems.length === 0 ? (
            <div className="text-xs text-zinc-500 py-6 text-center">Загрузите первые файлы на Kira Диск</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recentItems.slice(0, 6).map((f) => (
                <button
                  key={f.id}
                  onClick={() => onOpenItem(f)}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/50 dark:border-zinc-800 text-left transition"
                >
                  <FileIcon item={f} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{f.name}</div>
                    <div className="text-[10px] text-zinc-400">{formatBytes(f.size)}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bento 5: Storage & Security Vault */}
        <div className="kira-card p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm">
              <HardDrive className="w-4 h-4 text-yd-yellow" />
              Хранилище и Сейф
            </div>
            <button
              onClick={() => onSelectView('vault')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-zinc-900 dark:bg-white/10 text-white text-[11px] font-semibold"
            >
              <Shield className="w-3 h-3 text-yd-yellow" /> Сейф
            </button>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-bold">{formatBytes(usedBytes)}</span>
              <span className="text-zinc-400">из {formatBytes(quotaBytes, 0)}</span>
            </div>
            <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-600 via-yd-yellow to-amber-400"
                style={{ width: `${Math.max(pct, usedBytes > 0 ? 3 : 0)}%` }}
              />
            </div>
            <div className="text-[11px] text-zinc-500 mt-2">
              {settings?.encryptionEnabled ? '🔒 AES-256-GCM активно' : '💡 Можно включить шифрование в Настройках'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
