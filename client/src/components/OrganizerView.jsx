import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CheckSquare,
  Wallet,
  Flame,
  Bookmark,
  Wrench,
  Plus,
  Trash2,
  Check,
  ExternalLink,
  QrCode,
  Mic,
  ScanLine,
  PenTool,
  Calendar,
  TrendingUp,
  TrendingDown,
  Search,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Droplets,
  Smile,
  Sparkles,
  BookOpen,
  Film,
  Copy,
  BarChart3,
  Languages,
  FileOutput,
  Video,
  Network,
  Loader2,
  Kanban,
  List
} from 'lucide-react';
import {
  getTasks,
  addTask,
  toggleTask,
  setTaskStatus,
  deleteTask,
  getExpenses,
  addExpense,
  deleteExpense,
  EXPENSE_CATEGORIES,
  getSubscriptions,
  addSubscription,
  deleteSubscription,
  getHabits,
  addHabit,
  toggleHabitDate,
  deleteHabit,
  calcHabitStreak,
  getHealthLogs,
  updateTodayHealth,
  getMoods,
  addMoodEntry,
  updateMoodReply,
  deleteMoodEntry,
  getFlashcardDecks,
  addFlashcardDeck,
  updateFlashcardDeck,
  deleteFlashcardDeck,
  getCollections,
  addCollectionItem,
  updateCollectionItem,
  deleteCollectionItem,
  getSnippets,
  addSnippet,
  deleteSnippet,
  getBookmarks,
  addBookmark,
  deleteBookmark
} from '../utils/organizerStore';
import { callAiProvider, loadAiConfig, generateFlashcardsWithAi } from '../utils/aiProviders';

function getLast7Days() {
  const days = [];
  const names = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ key: d.toISOString().slice(0, 10), label: names[d.getDay()], num: d.getDate() });
  }
  return days;
}

const MOOD_FACES = [
  { score: 1, emoji: '😞', label: 'Тяжело' },
  { score: 2, emoji: '😕', label: 'Так себе' },
  { score: 3, emoji: '😐', label: 'Нормально' },
  { score: 4, emoji: '🙂', label: 'Хорошо' },
  { score: 5, emoji: '🔥', label: 'Отлично!' }
];

export function OrganizerView({
  onOpenRecorder,
  onOpenScanner,
  onOpenSketch,
  onOpenQr,
  onOpenTranslator,
  onOpenConverter,
  onOpenVideoRecorder,
  onOpenGraph,
  onOpenDuplicates
}) {
  const [tab, setTab] = useState('tasks');
  const [tasks, setTasks] = useState(getTasks);
  const [expenses, setExpenses] = useState(getExpenses);
  const [subs, setSubs] = useState(getSubscriptions);
  const [habits, setHabits] = useState(getHabits);
  const [health, setHealth] = useState(getHealthLogs);
  const [moods, setMoods] = useState(getMoods);
  const [decks, setDecks] = useState(getFlashcardDecks);
  const [collections, setCollections] = useState(getCollections);
  const [snippets, setSnippets] = useState(getSnippets);
  const [bookmarks, setBookmarks] = useState(getBookmarks);

  // Tasks & Kanban & Pomodoro
  const [taskMode, setTaskMode] = useState('list'); // list | kanban
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskPriority, setTaskPriority] = useState('normal');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRun, setPomoRun] = useState(false);
  const [pomoBreak, setPomoBreak] = useState(false);
  const [noiseOn, setNoiseOn] = useState(false);
  const noiseCtxRef = useRef(null);

  // Finances & Subscriptions
  const [expType, setExpType] = useState('expense');
  const [expAmount, setExpAmount] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState('food');
  const [subName, setSubName] = useState('');
  const [subAmt, setSubAmt] = useState('');
  const [subCycle, setSubCycle] = useState('monthly');

  // Habits & Health
  const [habitName, setHabitName] = useState('');
  const [habitEmoji, setHabitEmoji] = useState('🔥');

  // Mood & Flashcards
  const [moodScore, setMoodScore] = useState(4);
  const [moodNote, setMoodNote] = useState('');
  const [moodBusyId, setMoodBusyId] = useState('');
  const [deckTopic, setDeckTopic] = useState('');
  const [deckBusy, setDeckBusy] = useState(false);
  const [activeDeckId, setActiveDeckId] = useState('');
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Collections & Snippets & Bookmarks
  const [colTitle, setColTitle] = useState('');
  const [colKind, setColKind] = useState('movie');
  const [snipTitle, setSnipTitle] = useState('');
  const [snipContent, setSnipContent] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmTag, setBmTag] = useState('Полезное');
  const [bmSearch, setBmSearch] = useState('');

  const syncAll = () => {
    setTasks(getTasks());
    setExpenses(getExpenses());
    setSubs(getSubscriptions());
    setHabits(getHabits());
    setHealth(getHealthLogs());
    setMoods(getMoods());
    setDecks(getFlashcardDecks());
    setCollections(getCollections());
    setSnippets(getSnippets());
    setBookmarks(getBookmarks());
  };

  useEffect(() => {
    window.addEventListener('kira-organizer-updated', syncAll);
    return () => window.removeEventListener('kira-organizer-updated', syncAll);
  }, []);

  // Pomodoro tick
  useEffect(() => {
    if (!pomoRun) return;
    const t = setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          const nextBreak = !pomoBreak;
          setPomoBreak(nextBreak);
          setPomoRun(false);
          return nextBreak ? 5 * 60 : 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [pomoRun, pomoBreak]);

  // Ambient focus brown/rain noise via Web Audio API
  const toggleFocusNoise = () => {
    if (noiseOn) {
      noiseCtxRef.current?.close?.().catch(() => {});
      noiseCtxRef.current = null;
      setNoiseOn(false);
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const out = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = out[i];
        out[i] *= 2.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.08;
      src.connect(gain).connect(ctx.destination);
      src.start();
      noiseCtxRef.current = ctx;
      setNoiseOn(true);
    } catch {}
  };

  useEffect(() => () => { noiseCtxRef.current?.close?.().catch(() => {}); }, []);

  const last7 = useMemo(getLast7Days, []);
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayHealth = health[todayKey] || { water: 0, sleep: '', weight: '' };

  const monthPrefix = todayKey.slice(0, 7);
  const monthExpenses = expenses.filter((e) => (e.date || '').startsWith(monthPrefix));
  const totalOut = monthExpenses.filter((e) => e.type !== 'income').reduce((s, e) => s + e.amount, 0);
  const totalIn = monthExpenses.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const subsPerMonth = subs.reduce((s, x) => s + (x.cycle === 'yearly' ? x.amount / 12 : x.amount), 0);

  const byCategory = useMemo(() => {
    const map = {};
    for (const e of monthExpenses) {
      if (e.type === 'income') continue;
      map[e.category] = (map[e.category] || 0) + e.amount;
    }
    return Object.entries(map)
      .map(([id, sum]) => ({
        ...(EXPENSE_CATEGORIES.find((c) => c.id === id) || { id, label: id, color: '#64748B' }),
        sum
      }))
      .sort((a, b) => b.sum - a.sum);
  }, [monthExpenses]);

  // Calendar days for current month
  const calDays = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const first = new Date(y, m, 1);
    const total = new Date(y, m + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7; // Mon=0
    const arr = Array(offset).fill(null);
    for (let d = 1; d <= total; d++) {
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      arr.push({ day: d, key });
    }
    return arr;
  }, []);

  const tabs = [
    { id: 'tasks', label: 'Задачи и Помодоро', icon: CheckSquare, badge: tasks.filter((t) => !t.done).length },
    { id: 'calendar', label: 'Календарь', icon: Calendar },
    { id: 'finances', label: 'Финансы и подписки', icon: Wallet },
    { id: 'habits', label: 'Привычки и здоровье', icon: Flame },
    { id: 'mood', label: 'Дневник и карточки', icon: Smile },
    { id: 'lists', label: 'Коллекции · Сниппеты', icon: Film },
    { id: 'bookmarks', label: 'Закладки', icon: Bookmark },
    { id: 'stats', label: 'Итоги', icon: BarChart3 },
    { id: 'tools', label: 'Инструменты', icon: Wrench }
  ];

  const activeDeck = decks.find((d) => d.id === activeDeckId) || decks[0];

  const askMoodReflection = async (entry) => {
    setMoodBusyId(entry.id);
    try {
      const reply = await callAiProvider({
        config: loadAiConfig(),
        history: [],
        userMessage: `Моя запись в дневнике настроения (оценка ${entry.score}/5): «${entry.note || 'без комментария'}». Дай тёплый, искренний и короткий (2-3 предложения) поддерживающий отклик.`,
        diskContext: 'Дневник настроения'
      });
      updateMoodReply(entry.id, reply);
      syncAll();
    } catch {} finally {
      setMoodBusyId('');
    }
  };

  const handleGenerateDeck = async (e) => {
    e.preventDefault();
    if (!deckTopic.trim() || deckBusy) return;
    setDeckBusy(true);
    try {
      const cards = await generateFlashcardsWithAi({ topic: deckTopic.trim(), count: 6 });
      const created = addFlashcardDeck({ title: deckTopic.trim().slice(0, 42), cards });
      setActiveDeckId(created.id);
      setCardIdx(0);
      setCardFlipped(false);
      setDeckTopic('');
      syncAll();
    } catch (err) {
      alert(err.message);
    } finally {
      setDeckBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold transition ${
                active
                  ? 'bg-yd-yellow text-zinc-950 shadow-sm'
                  : 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-yd-yellow/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
              {t.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-black/15">{t.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== 1. TASKS + KANBAN + POMODORO ==================== */}
      {tab === 'tasks' && (
        <div className="space-y-4">
          {/* Pomodoro Focus Bar */}
          <div className="p-4 rounded-2xl bg-zinc-950 text-white border border-orange-500/25 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yd-yellow/15 text-yd-yellow flex items-center justify-center">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-yd-yellow">
                  Помодоро · {pomoBreak ? 'Отдых (5 мин)' : 'Фокус (25 мин)'}
                </div>
                <div className="text-2xl font-mono font-black leading-none mt-0.5">
                  {String(Math.floor(pomoSec / 60)).padStart(2, '0')}:{String(pomoSec % 60).padStart(2, '0')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPomoRun((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold"
              >
                {pomoRun ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {pomoRun ? 'Пауза' : 'Старт'}
              </button>
              <button
                onClick={() => {
                  setPomoRun(false);
                  setPomoBreak(false);
                  setPomoSec(25 * 60);
                }}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15"
                title="Сброс"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={toggleFocusNoise}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                  noiseOn ? 'bg-yd-yellow/25 text-yd-yellow border border-yd-yellow/40' : 'bg-white/10'
                }`}
                title="Фоновый шум дождя для концентрации"
              >
                {noiseOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                Шум дождя
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              addTask({ title: taskTitle, dueDate: taskDate, priority: taskPriority });
              setTaskTitle('');
              setTaskDate('');
              syncAll();
            }}
            className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Новая задача..."
                className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-yd-yellow"
              />
              <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">
                <Plus className="w-4 h-4" /> Добавить
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs"
              >
                <option value="high">🔴 Важная</option>
                <option value="normal">🟠 Обычная</option>
                <option value="low">🟢 Не срочно</option>
              </select>
              <div className="ml-auto flex gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTaskMode('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    taskMode === 'list' ? 'bg-yd-yellow text-zinc-950' : 'text-zinc-500'
                  }`}
                >
                  <List className="w-3.5 h-3.5" /> Список
                </button>
                <button
                  type="button"
                  onClick={() => setTaskMode('kanban')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    taskMode === 'kanban' ? 'bg-yd-yellow text-zinc-950' : 'text-zinc-500'
                  }`}
                >
                  <Kanban className="w-3.5 h-3.5" /> Канбан
                </button>
              </div>
            </div>
          </form>

          {taskMode === 'kanban' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { id: 'todo', label: 'Сделать' },
                { id: 'doing', label: 'В работе 🔥' },
                { id: 'done', label: 'Готово ✓' }
              ].map((col) => {
                const list = tasks.filter((t) => t.status === col.id);
                return (
                  <div key={col.id} className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-2">
                    <div className="text-xs font-bold flex justify-between">
                      <span>{col.label}</span>
                      <span className="text-yd-yellow">{list.length}</span>
                    </div>
                    {list.map((t) => (
                      <div key={t.id} className="p-3 rounded-xl bg-white dark:bg-yd-darkCard border border-zinc-200/80 dark:border-zinc-800 space-y-2 text-xs">
                        <div className="font-semibold">{t.title}</div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex gap-1">
                            {['todo', 'doing', 'done']
                              .filter((s) => s !== col.id)
                              .map((target) => (
                                <button
                                  key={target}
                                  onClick={() => {
                                    setTaskStatus(t.id, target);
                                    syncAll();
                                  }}
                                  className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] hover:bg-yd-yellow hover:text-zinc-950"
                                >
                                  → {target === 'todo' ? 'Сделать' : target === 'doing' ? 'В работе' : 'Готово'}
                                </button>
                              ))}
                          </div>
                          <button onClick={() => { deleteTask(t.id); syncAll(); }} className="text-zinc-400 hover:text-red-500">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 ${
                    t.done ? 'opacity-60' : ''
                  }`}
                >
                  <button
                    onClick={() => {
                      toggleTask(t.id);
                      syncAll();
                    }}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      t.done ? 'bg-yd-yellow border-yd-yellow text-zinc-950' : 'border-zinc-400 dark:border-zinc-600'
                    }`}
                  >
                    {t.done && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${t.done ? 'line-through text-zinc-500' : ''}`}>{t.title}</div>
                    {t.dueDate && <div className="text-[11px] text-zinc-400">до {t.dueDate}</div>}
                  </div>
                  <button onClick={() => { deleteTask(t.id); syncAll(); }} className="p-1.5 text-zinc-400 hover:text-red-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. CALENDAR ==================== */}
      {tab === 'calendar' && (
        <div className="p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="text-sm font-bold capitalize">
            {new Date().toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-zinc-500">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calDays.map((cell, i) => {
              if (!cell) return <div key={i} />;
              const dayTasks = tasks.filter((t) => t.dueDate === cell.key);
              const dayExp = expenses.filter((e) => e.date === cell.key && e.type !== 'income');
              const isToday = cell.key === todayKey;
              return (
                <div
                  key={cell.key}
                  className={`min-h-[68px] p-1.5 rounded-xl border text-xs flex flex-col justify-between ${
                    isToday
                      ? 'border-yd-yellow bg-yd-yellow/10'
                      : 'border-zinc-200/70 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60'
                  }`}
                >
                  <div className={`font-bold text-[11px] ${isToday ? 'text-yd-yellow' : ''}`}>{cell.day}</div>
                  <div className="space-y-0.5">
                    {dayTasks.length > 0 && (
                      <div className="text-[9px] px-1 rounded bg-yd-yellow text-zinc-950 font-bold truncate">
                        ✓ {dayTasks.length} зад.
                      </div>
                    )}
                    {dayExp.length > 0 && (
                      <div className="text-[9px] text-red-400 font-semibold truncate">
                        −{dayExp.reduce((s, e) => s + e.amount, 0)}₽
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 3. FINANCES + SUBSCRIPTIONS ==================== */}
      {tab === 'finances' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 flex items-center gap-1"><TrendingDown className="w-3.5 h-3.5 text-red-500" /> Расходы</div>
              <div className="text-xl font-black text-red-500 mt-1">−{totalOut.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> Доходы</div>
              <div className="text-xl font-black text-emerald-500 mt-1">+{totalIn.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">Подписки в год</div>
              <div className="text-xl font-black text-yd-yellow mt-1">{Math.round(subsPerMonth * 12).toLocaleString('ru-RU')} ₽</div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!expAmount) return;
              addExpense({ amount: expAmount, title: expTitle, category: expType === 'income' ? 'income' : expCat, type: expType });
              setExpAmount('');
              setExpTitle('');
              syncAll();
            }}
            className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5"
          >
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setExpType('expense')} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${expType === 'expense' ? 'bg-red-500 text-white' : 'bg-zinc-100 dark:bg-zinc-800'}`}>Расход</button>
              <button type="button" onClick={() => setExpType('income')} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${expType === 'income' ? 'bg-emerald-500 text-white' : 'bg-zinc-100 dark:bg-zinc-800'}`}>Доход</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input type="number" step="any" required value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Сумма (₽)" className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none" />
              <input type="text" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Комментарий" className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none" />
              <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                {EXPENSE_CATEGORIES.filter((c) => c.id !== 'income').map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">Записать</button>
            </div>
          </form>

          {byCategory.length > 0 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2">
              {byCategory.map((c) => {
                const pct = totalOut > 0 ? Math.round((c.sum / totalOut) * 100) : 0;
                return (
                  <div key={c.id} className="space-y-1 text-xs">
                    <div className="flex justify-between"><span>{c.label}</span><b>{c.sum.toLocaleString('ru-RU')} ₽ ({pct}%)</b></div>
                    <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: c.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Subscriptions tracker */}
          <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="text-xs font-bold text-yd-yellow">Трекер подписок (~{Math.round(subsPerMonth).toLocaleString('ru-RU')} ₽/мес)</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!subName.trim() || !subAmt) return;
                addSubscription({ name: subName, amount: subAmt, cycle: subCycle });
                setSubName('');
                setSubAmt('');
                syncAll();
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2"
            >
              <input type="text" required value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Сервис (Яндекс+, Связь...)" className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" />
              <input type="number" required value={subAmt} onChange={(e) => setSubAmt(e.target.value)} placeholder="Цена (₽)" className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" />
              <select value={subCycle} onChange={(e) => setSubCycle(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <option value="monthly">В месяц</option>
                <option value="yearly">В год</option>
              </select>
              <button type="submit" className="px-3 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">+ Подписка</button>
            </form>
            <div className="space-y-1.5">
              {subs.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs">
                  <span className="font-semibold">{s.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-yd-yellow font-bold">{s.amount} ₽ / {s.cycle === 'yearly' ? 'год' : 'мес'}</span>
                    <button onClick={() => { deleteSubscription(s.id); syncAll(); }} className="text-zinc-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. HABITS + HEALTH ==================== */}
      {tab === 'habits' && (
        <div className="space-y-4">
          {/* Health mini-tracker */}
          <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-zinc-500">Вода сегодня</div>
                <div className="text-lg font-black text-sky-400">{todayHealth.water || 0} / 8 ст.</div>
              </div>
              <button
                onClick={() => { updateTodayHealth({ water: (todayHealth.water || 0) + 1 }); syncAll(); }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500/20 text-sky-400 text-xs font-bold"
              >
                <Droplets className="w-3.5 h-3.5" /> +1
              </button>
            </div>
            <label className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs space-y-1">
              <div className="text-[11px] text-zinc-500">Сон (часов)</div>
              <input
                type="number"
                step="0.5"
                value={todayHealth.sleep || ''}
                onChange={(e) => { updateTodayHealth({ sleep: e.target.value }); syncAll(); }}
                placeholder="Напр. 7.5"
                className="w-full bg-transparent font-bold text-base outline-none"
              />
            </label>
            <label className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs space-y-1">
              <div className="text-[11px] text-zinc-500">Вес (кг)</div>
              <input
                type="number"
                step="0.1"
                value={todayHealth.weight || ''}
                onChange={(e) => { updateTodayHealth({ weight: e.target.value }); syncAll(); }}
                placeholder="Напр. 74.5"
                className="w-full bg-transparent font-bold text-base outline-none"
              />
            </label>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!habitName.trim()) return;
              addHabit({ name: habitName, emoji: habitEmoji });
              setHabitName('');
              syncAll();
            }}
            className="flex flex-wrap gap-2 p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800"
          >
            <select value={habitEmoji} onChange={(e) => setHabitEmoji(e.target.value)} className="px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm">
              {['🔥', '💪', '📚', '💧', '🧘', '💻', '🏃', '🎯'].map((em) => <option key={em} value={em}>{em}</option>)}
            </select>
            <input type="text" value={habitName} onChange={(e) => setHabitName(e.target.value)} placeholder="Новая привычка..." className="flex-1 min-w-[180px] px-3.5 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">+ Добавить</button>
          </form>

          {habits.map((h) => (
            <div key={h.id} className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm">{h.emoji} {h.name}</div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-yd-yellow/15 text-yd-yellow text-xs font-bold">🔥 {calcHabitStreak(h.dates)} дн.</span>
                  <button onClick={() => { deleteHabit(h.id); syncAll(); }} className="text-zinc-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {last7.map((d) => {
                  const checked = (h.dates || []).includes(d.key);
                  return (
                    <button
                      key={d.key}
                      onClick={() => { toggleHabitDate(h.id, d.key); syncAll(); }}
                      className={`flex flex-col items-center py-2 rounded-xl border text-xs ${
                        checked ? 'bg-yd-yellow border-yd-yellow text-zinc-950 font-bold' : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-500'
                      }`}
                    >
                      <span className="text-[10px]">{d.label}</span>
                      <span>{d.num}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== 5. MOOD DIARY + AI FLASHCARDS ==================== */}
      {tab === 'mood' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Mood Diary */}
          <div className="p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="font-bold text-sm flex items-center gap-2">
              <Smile className="w-4 h-4 text-yd-yellow" /> Дневник настроения с Кирой
            </div>
            <div className="flex justify-between gap-1">
              {MOOD_FACES.map((m) => (
                <button
                  key={m.score}
                  onClick={() => setMoodScore(m.score)}
                  className={`flex-1 py-2 rounded-xl border text-center transition ${
                    moodScore === m.score ? 'bg-yd-yellow/20 border-yd-yellow' : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-lg">{m.emoji}</div>
                  <div className="text-[10px] text-zinc-400">{m.label}</div>
                </button>
              ))}
            </div>
            <textarea
              value={moodNote}
              onChange={(e) => setMoodNote(e.target.value)}
              rows={2}
              placeholder="Как прошёл день? Пара строк для себя..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none resize-none"
            />
            <button
              onClick={() => {
                addMoodEntry({ score: moodScore, note: moodNote });
                setMoodNote('');
                syncAll();
              }}
              className="w-full py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold"
            >
              Сохранить запись
            </button>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {moods.slice(0, 10).map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold">{MOOD_FACES.find((x) => x.score === m.score)?.emoji} {m.date} · {m.time}</span>
                    <div className="flex gap-1.5">
                      {!m.kiraReply && (
                        <button
                          onClick={() => askMoodReflection(m)}
                          disabled={moodBusyId === m.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-yd-yellow/20 text-yd-yellow text-[10px] font-bold"
                        >
                          {moodBusyId === m.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                          Отклик Киры
                        </button>
                      )}
                      <button onClick={() => { deleteMoodEntry(m.id); syncAll(); }} className="text-zinc-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  {m.note && <div className="text-zinc-300">{m.note}</div>}
                  {m.kiraReply && (
                    <div className="p-2 rounded-lg bg-yd-yellow/10 border border-yd-yellow/25 text-[11px] text-orange-200">
                      ⬡ Кира: {m.kiraReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* AI Flashcards (Anki) */}
          <div className="p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="font-bold text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-yd-yellow" /> ИИ-карточки для учёбы (Anki)
            </div>
            <form onSubmit={handleGenerateDeck} className="flex gap-2">
              <input
                type="text"
                value={deckTopic}
                onChange={(e) => setDeckTopic(e.target.value)}
                placeholder="Тема или текст (напр. Английские фразы, Python)..."
                className="flex-1 px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
              />
              <button type="submit" disabled={deckBusy} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold shrink-0">
                {deckBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Создать
              </button>
            </form>

            {decks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {decks.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => { setActiveDeckId(d.id); setCardIdx(0); setCardFlipped(false); }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      activeDeck?.id === d.id ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800'
                    }`}
                  >
                    {d.title} ({d.cards.length})
                  </button>
                ))}
              </div>
            )}

            {activeDeck && activeDeck.cards[cardIdx] ? (
              <div className="space-y-2.5">
                <button
                  onClick={() => setCardFlipped((v) => !v)}
                  className="w-full min-h-[140px] p-5 rounded-2xl bg-zinc-950 border border-orange-500/30 text-white flex flex-col items-center justify-center text-center transition hover:border-yd-yellow"
                >
                  <div className="text-[10px] uppercase tracking-wider text-yd-yellow mb-2">
                    {cardFlipped ? 'Ответ' : 'Вопрос'} ({cardIdx + 1}/{activeDeck.cards.length})
                  </div>
                  <div className="text-sm font-semibold">
                    {cardFlipped ? activeDeck.cards[cardIdx].back : activeDeck.cards[cardIdx].front}
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-3">Нажми, чтобы перевернуть</div>
                </button>
                <div className="flex justify-between gap-2">
                  <button
                    onClick={() => {
                      setCardFlipped(false);
                      setCardIdx((i) => (i + 1) % activeDeck.cards.length);
                    }}
                    className="flex-1 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
                  >
                    Повторить позже →
                  </button>
                  <button
                    onClick={() => {
                      const curId = activeDeck.cards[cardIdx].id;
                      updateFlashcardDeck(activeDeck.id, (d) => ({
                        ...d,
                        cards: d.cards.map((c) => (c.id === curId ? { ...c, known: true } : c))
                      }));
                      setCardFlipped(false);
                      setCardIdx((i) => (i + 1) % activeDeck.cards.length);
                      syncAll();
                    }}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold"
                  >
                    ✓ Знаю!
                  </button>
                  <button
                    onClick={() => { deleteFlashcardDeck(activeDeck.id); syncAll(); }}
                    className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-zinc-500">
                Введите любую тему — Kira AI мгновенно создаст колоду флеш-карточек для запоминания!
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 6. COLLECTIONS & SNIPPETS ==================== */}
      {tab === 'lists' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Collections */}
          <div className="p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="font-bold text-sm">🎬 Коллекции (Фильмы · Книги · Игры · Желания)</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!colTitle.trim()) return;
                addCollectionItem({ title: colTitle, kind: colKind });
                setColTitle('');
                syncAll();
              }}
              className="flex gap-2"
            >
              <select value={colKind} onChange={(e) => setColKind(e.target.value)} className="px-2.5 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <option value="movie">🎬 Фильм</option>
                <option value="book">📚 Книга</option>
                <option value="game">🎮 Игра</option>
                <option value="wish">🎁 Желание</option>
              </select>
              <input type="text" value={colTitle} onChange={(e) => setColTitle(e.target.value)} placeholder="Название..." className="flex-1 px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none" />
              <button type="submit" className="px-3 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">+</button>
            </form>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {collections.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs">
                  <span className="truncate font-semibold">
                    {c.kind === 'movie' ? '🎬' : c.kind === 'book' ? '📚' : c.kind === 'game' ? '🎮' : '🎁'} {c.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        const nextSt = c.status === 'want' ? 'doing' : c.status === 'doing' ? 'done' : 'want';
                        updateCollectionItem(c.id, { status: nextSt });
                        syncAll();
                      }}
                      className="px-2 py-0.5 rounded bg-yd-yellow/20 text-yd-yellow text-[10px] font-bold"
                    >
                      {c.status === 'want' ? 'Хочу' : c.status === 'doing' ? 'В процессе' : 'Готово ✓'}
                    </button>
                    <button onClick={() => { deleteCollectionItem(c.id); syncAll(); }} className="text-zinc-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Snippets */}
          <div className="p-4 rounded-3xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="font-bold text-sm">📋 Быстрые сниппеты и шаблоны текста</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!snipTitle.trim() || !snipContent.trim()) return;
                addSnippet({ title: snipTitle, content: snipContent });
                setSnipTitle('');
                setSnipContent('');
                syncAll();
              }}
              className="space-y-2"
            >
              <input type="text" value={snipTitle} onChange={(e) => setSnipTitle(e.target.value)} placeholder="Название (напр. Мои реквизиты / Промпт)" className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none" />
              <textarea value={snipContent} onChange={(e) => setSnipContent(e.target.value)} rows={2} placeholder="Текст для быстрого копирования..." className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none resize-none" />
              <button type="submit" className="w-full py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">Сохранить сниппет</button>
            </form>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {snippets.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{s.title}</div>
                    <div className="text-[11px] text-zinc-400 truncate">{s.content}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(s.content).catch(() => {});
                        setCopiedId(s.id);
                        setTimeout(() => setCopiedId(''), 1400);
                      }}
                      className="p-1.5 rounded-lg bg-yd-yellow/20 text-yd-yellow"
                    >
                      {copiedId === s.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => { deleteSnippet(s.id); syncAll(); }} className="text-zinc-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 7. BOOKMARKS ==================== */}
      {tab === 'bookmarks' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!bmUrl.trim()) return;
              addBookmark({ title: bmTitle, url: bmUrl, tag: bmTag });
              setBmTitle('');
              setBmUrl('');
              syncAll();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800"
          >
            <input type="text" value={bmTitle} onChange={(e) => setBmTitle(e.target.value)} placeholder="Название сайта" className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" />
            <input type="text" required value={bmUrl} onChange={(e) => setBmUrl(e.target.value)} placeholder="https://..." className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" />
            <input type="text" value={bmTag} onChange={(e) => setBmTag(e.target.value)} placeholder="Тег" className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">Сохранить</button>
          </form>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={bmSearch} onChange={(e) => setBmSearch(e.target.value)} placeholder="Поиск по закладкам..." className="w-full pl-10 pr-3 py-2 text-xs rounded-xl bg-zinc-100 dark:bg-zinc-900 outline-none" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {bookmarks
              .filter((b) => !bmSearch.trim() || `${b.title} ${b.url} ${b.tag}`.toLowerCase().includes(bmSearch.toLowerCase()))
              .map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
                  <a href={b.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 group">
                    <div className="font-bold text-sm truncate group-hover:text-yd-yellow flex items-center gap-1.5">
                      {b.title} <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">{b.url}</div>
                  </a>
                  <button onClick={() => onOpenQr?.(b.url, b.title)} className="p-1.5 text-zinc-400 hover:text-yd-yellow"><QrCode className="w-4 h-4" /></button>
                  <button onClick={() => { deleteBookmark(b.id); syncAll(); }} className="p-1.5 text-zinc-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ==================== 8. MONTHLY STATS ==================== */}
      {tab === 'stats' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Задач выполнено', val: tasks.filter((t) => t.done).length },
            { label: 'Лучшая серия привычек', val: `${Math.max(0, ...habits.map((h) => calcHabitStreak(h.dates)))} дн.` },
            { label: 'Записей настроения', val: moods.length },
            { label: 'Колод карточек', val: decks.length },
            { label: 'Расходы за месяц', val: `${totalOut.toLocaleString('ru-RU')} ₽` },
            { label: 'Подписок в месяц', val: `${Math.round(subsPerMonth).toLocaleString('ru-RU')} ₽` },
            { label: 'В коллекциях', val: collections.length },
            { label: 'Закладок и сниппетов', val: bookmarks.length + snippets.length }
          ].map((s) => (
            <div key={s.label} className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] text-zinc-500">{s.label}</div>
              <div className="text-xl font-black text-yd-yellow mt-1">{s.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== 9. POWER TOOLS ==================== */}
      {tab === 'tools' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { title: 'Поиск дубликатов', desc: 'Сравнение содержимого файлов по SHA-256 без автоматического удаления.', icon: Copy, onClick: onOpenDuplicates },
            { title: 'Диктофон + Whisper ИИ', desc: 'Запись голоса и точная расшифровка через Groq Whisper Large v3.', icon: Mic, onClick: onOpenRecorder },
            { title: 'Живой голосовой переводчик', desc: 'Мгновенный перевод речи RU ↔ EN/DE/ES/TR/FR/ZH с озвучкой.', icon: Languages, onClick: onOpenTranslator },
            { title: 'Скан документов + подпись', desc: 'Скан с камеры с осветлением и наложением личной подписи.', icon: ScanLine, onClick: onOpenScanner },
            { title: 'Фото → PDF + Конвертер + EXIF', desc: 'Сборка нескольких фото в один PDF, PNG/JPG/WebP и очистка GPS.', icon: FileOutput, onClick: onOpenConverter },
            { title: 'Запись экрана и видео-заметки', desc: 'Запись камеры или экрана ПК с сохранением прямо на Диск.', icon: Video, onClick: onOpenVideoRecorder },
            { title: 'Рисовалка и подпись', desc: 'Холст для схем, рисунков и создания личной подписи.', icon: PenTool, onClick: onOpenSketch },
            { title: 'Граф знаний [[заметок]]', desc: 'Интерактивная карта связей между всеми твоими заметками.', icon: Network, onClick: onOpenGraph },
            { title: 'Быстрый QR-перенос', desc: 'Мгновенная передача ссылок и заметок с ПК на телефон.', icon: QrCode, onClick: () => onOpenQr?.('', 'Быстрый QR-перенос') }
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                onClick={tool.onClick}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 hover:border-yd-yellow text-left transition"
              >
                <div className="w-11 h-11 rounded-2xl bg-yd-yellow/15 text-yd-yellow flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm">{tool.title}</div>
                  <div className="text-xs text-zinc-500 mt-1">{tool.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
