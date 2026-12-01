import React, { useState, useEffect, useMemo } from 'react';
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
  Search
} from 'lucide-react';
import {
  getTasks,
  addTask,
  toggleTask,
  deleteTask,
  getExpenses,
  addExpense,
  deleteExpense,
  EXPENSE_CATEGORIES,
  getHabits,
  addHabit,
  toggleHabitDate,
  deleteHabit,
  calcHabitStreak,
  getBookmarks,
  addBookmark,
  deleteBookmark
} from '../utils/organizerStore';

function getLast7Days() {
  const days = [];
  const names = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({
      key: d.toISOString().slice(0, 10),
      label: names[d.getDay()],
      num: d.getDate()
    });
  }
  return days;
}

export function OrganizerView({ onOpenRecorder, onOpenScanner, onOpenSketch, onOpenQr }) {
  const [tab, setTab] = useState('tasks');
  const [tasks, setTasks] = useState(getTasks);
  const [expenses, setExpenses] = useState(getExpenses);
  const [habits, setHabits] = useState(getHabits);
  const [bookmarks, setBookmarks] = useState(getBookmarks);

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskPriority, setTaskPriority] = useState('normal');
  const [taskFilter, setTaskFilter] = useState('all');

  // Expense form
  const [expType, setExpType] = useState('expense');
  const [expAmount, setExpAmount] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState('food');

  // Habit form
  const [habitName, setHabitName] = useState('');
  const [habitEmoji, setHabitEmoji] = useState('🔥');

  // Bookmark form
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmTag, setBmTag] = useState('Полезное');
  const [bmSearch, setBmSearch] = useState('');

  const syncAll = () => {
    setTasks(getTasks());
    setExpenses(getExpenses());
    setHabits(getHabits());
    setBookmarks(getBookmarks());
  };

  useEffect(() => {
    window.addEventListener('kira-organizer-updated', syncAll);
    return () => window.removeEventListener('kira-organizer-updated', syncAll);
  }, []);

  const last7 = useMemo(getLast7Days, []);

  // Finance stats for current month
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const monthExpenses = expenses.filter((e) => (e.date || '').startsWith(monthPrefix));
  const totalOut = monthExpenses.filter((e) => e.type !== 'income').reduce((s, e) => s + e.amount, 0);
  const totalIn = monthExpenses.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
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

  const tabs = [
    { id: 'tasks', label: 'Задачи', icon: CheckSquare, badge: tasks.filter((t) => !t.done).length },
    { id: 'finances', label: 'Финансы', icon: Wallet },
    { id: 'habits', label: 'Привычки', icon: Flame },
    { id: 'bookmarks', label: 'Закладки', icon: Bookmark },
    { id: 'tools', label: 'Инструменты', icon: Wrench }
  ];

  const filteredTasks = tasks.filter((t) =>
    taskFilter === 'active' ? !t.done : taskFilter === 'done' ? t.done : true
  );

  const filteredBookmarks = bookmarks.filter((b) => {
    const q = bmSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      b.title.toLowerCase().includes(q) ||
      b.url.toLowerCase().includes(q) ||
      (b.tag || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-10">
      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold transition ${
                active
                  ? 'bg-yd-yellow text-zinc-900 shadow-sm'
                  : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              {t.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-zinc-900/15 dark:bg-black/30">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== TASKS ==================== */}
      {tab === 'tasks' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              addTask({ title: taskTitle, dueDate: taskDate, priority: taskPriority });
              setTaskTitle('');
              setTaskDate('');
              syncAll();
            }}
            className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Новая задача (или скажите Кире в чате: «Добавь задачу...»)"
                className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
              >
                <Plus className="w-4 h-4" /> Добавить
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                <input
                  type="date"
                  value={taskDate}
                  onChange={(e) => setTaskDate(e.target.value)}
                  className="bg-transparent outline-none text-xs"
                />
              </label>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none text-xs"
              >
                <option value="high">🔴 Важная</option>
                <option value="normal">🟡 Обычная</option>
                <option value="low">🟢 Не срочно</option>
              </select>
              <div className="ml-auto flex gap-1">
                {[
                  { id: 'all', label: 'Все' },
                  { id: 'active', label: 'Активные' },
                  { id: 'done', label: 'Готовые' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTaskFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      taskFilter === f.id
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {filteredTasks.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-xs">
              Задач пока нет. Добавьте задачу выше или попросите Kira AI!
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTasks.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 transition ${
                    t.done ? 'opacity-60' : ''
                  }`}
                >
                  <button
                    onClick={() => {
                      toggleTask(t.id);
                      syncAll();
                    }}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                      t.done
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-zinc-300 dark:border-zinc-600 hover:border-amber-400'
                    }`}
                  >
                    {t.done && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${t.done ? 'line-through text-zinc-400' : ''}`}>
                      {t.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-zinc-400">
                      <span>
                        {t.priority === 'high' ? '🔴 Важная' : t.priority === 'low' ? '🟢 Не срочно' : '🟡 Обычная'}
                      </span>
                      {t.dueDate && <span>· до {t.dueDate}</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      deleteTask(t.id);
                      syncAll();
                    }}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== FINANCES ==================== */}
      {tab === 'finances' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5 text-red-500" /> Расходы за месяц
              </div>
              <div className="text-xl font-black mt-1 text-red-500">−{totalOut.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> Доходы за месяц
              </div>
              <div className="text-xl font-black mt-1 text-emerald-500">+{totalIn.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">Баланс месяца</div>
              <div className="text-xl font-black mt-1">
                {(totalIn - totalOut).toLocaleString('ru-RU')} ₽
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!expAmount) return;
              addExpense({
                amount: expAmount,
                title: expTitle,
                category: expType === 'income' ? 'income' : expCat,
                type: expType
              });
              setExpAmount('');
              setExpTitle('');
              syncAll();
            }}
            className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5"
          >
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setExpType('expense')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  expType === 'expense' ? 'bg-red-500 text-white' : 'bg-zinc-100 dark:bg-zinc-800'
                }`}
              >
                Расход
              </button>
              <button
                type="button"
                onClick={() => setExpType('income')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  expType === 'income' ? 'bg-emerald-500 text-white' : 'bg-zinc-100 dark:bg-zinc-800'
                }`}
              >
                Доход
              </button>
              <span className="ml-auto text-[11px] text-zinc-400 self-center hidden sm:inline">
                Можно диктовать Кире: «Потратил 850 на кофе»
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="number"
                step="any"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Сумма (₽)"
                className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
              <input
                type="text"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="На что (напр. Продукты)"
                className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
              {expType === 'expense' ? (
                <select
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
                >
                  {EXPENSE_CATEGORIES.filter((c) => c.id !== 'income').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 text-xs rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 flex items-center">
                  Категория: Доход
                </div>
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
              >
                Записать
              </button>
            </div>
          </form>

          {byCategory.length > 0 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="text-xs font-bold text-zinc-500">Расходы по категориям за месяц</div>
              {byCategory.map((c) => {
                const pct = totalOut > 0 ? Math.round((c.sum / totalOut) * 100) : 0;
                return (
                  <div key={c.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{c.label}</span>
                      <span className="font-bold">
                        {c.sum.toLocaleString('ru-RU')} ₽ ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: c.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5">
            {expenses.slice(0, 30).map((e) => {
              const cat = EXPENSE_CATEGORIES.find((c) => c.id === e.category);
              return (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat?.color || '#64748B' }}
                    />
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{e.title}</div>
                      <div className="text-[11px] text-zinc-400">
                        {cat?.label || e.category} · {e.date}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-bold ${e.type === 'income' ? 'text-emerald-500' : 'text-red-500'}`}>
                      {e.type === 'income' ? '+' : '−'}
                      {e.amount.toLocaleString('ru-RU')} ₽
                    </span>
                    <button
                      onClick={() => {
                        deleteExpense(e.id);
                        syncAll();
                      }}
                      className="text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== HABITS ==================== */}
      {tab === 'habits' && (
        <div className="space-y-4">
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
            <select
              value={habitEmoji}
              onChange={(e) => setHabitEmoji(e.target.value)}
              className="px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm"
            >
              {['🔥', '💪', '📚', '💧', '🧘', '💻', '🏃', '🎯'].map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={habitName}
              onChange={(e) => setHabitName(e.target.value)}
              placeholder="Новая привычка (например: 30 минут чтения)"
              className="flex-1 min-w-[180px] px-3.5 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Добавить
            </button>
          </form>

          {habits.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-xs">
              Добавьте первую привычку и отслеживайте ежедневную серию!
            </div>
          ) : (
            <div className="space-y-3">
              {habits.map((h) => {
                const streak = calcHabitStreak(h.dates);
                return (
                  <div
                    key={h.id}
                    className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <span>{h.emoji}</span>
                        <span>{h.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-xs font-bold">
                          🔥 {streak} дн.
                        </span>
                        <button
                          onClick={() => {
                            deleteHabit(h.id);
                            syncAll();
                          }}
                          className="text-zinc-400 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {last7.map((d) => {
                        const checked = (h.dates || []).includes(d.key);
                        return (
                          <button
                            key={d.key}
                            onClick={() => {
                              toggleHabitDate(h.id, d.key);
                              syncAll();
                            }}
                            className={`flex flex-col items-center py-2 rounded-xl border text-xs transition ${
                              checked
                                ? 'bg-yd-yellow border-amber-400 text-zinc-900 font-bold'
                                : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-500'
                            }`}
                          >
                            <span className="text-[10px]">{d.label}</span>
                            <span className="text-xs font-semibold">{d.num}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== BOOKMARKS ==================== */}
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
            <input
              type="text"
              value={bmTitle}
              onChange={(e) => setBmTitle(e.target.value)}
              placeholder="Название сайта"
              className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
            <input
              type="text"
              required
              value={bmUrl}
              onChange={(e) => setBmUrl(e.target.value)}
              placeholder="https://example.com"
              className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
            <input
              type="text"
              value={bmTag}
              onChange={(e) => setBmTag(e.target.value)}
              placeholder="Тег (Работа, Учёба...)"
              className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
            >
              Сохранить ссылку
            </button>
          </form>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={bmSearch}
              onChange={(e) => setBmSearch(e.target.value)}
              placeholder="Поиск по закладкам и тегам..."
              className="w-full pl-10 pr-3 py-2 text-xs rounded-xl bg-zinc-100 dark:bg-zinc-800 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredBookmarks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800"
              >
                <a href={b.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 group">
                  <div className="font-bold text-sm truncate group-hover:text-amber-500 flex items-center gap-1.5">
                    {b.title} <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">{b.url}</div>
                  {b.tag && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold">
                      #{b.tag}
                    </span>
                  )}
                </a>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onOpenQr?.(b.url, b.title)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                    title="Показать QR-код"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      deleteBookmark(b.id);
                      syncAll();
                    }}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TOOLS ==================== */}
      {tab === 'tools' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[
            {
              title: 'Диктофон + Whisper ИИ',
              desc: 'Запись голоса с автоматической расшифровкой через Groq Whisper Large v3 и сохранением на Диск.',
              icon: Mic,
              color: 'bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400',
              onClick: onOpenRecorder
            },
            {
              title: 'Скан документов с камеры',
              desc: 'Фотографирует документы с телефона, автоматически осветляет бумагу и усиливает контраст текста.',
              icon: ScanLine,
              color: 'bg-blue-100 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400',
              onClick: onOpenScanner
            },
            {
              title: 'Рисовалка и быстрые наброски',
              desc: 'Холст для схем, заметок от руки и подписей с сохранением в PNG прямо на Диск.',
              icon: PenTool,
              color: 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
              onClick: onOpenSketch
            },
            {
              title: 'Быстрый QR-перенос',
              desc: 'Мгновенная передача текста или ссылки с компьютера на телефон через QR-код.',
              icon: QrCode,
              color: 'bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
              onClick: () => onOpenQr?.('', 'Быстрый QR-перенос')
            }
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                onClick={tool.onClick}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 hover:border-amber-400 text-left transition shadow-sm"
              >
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${tool.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm">{tool.title}</div>
                  <div className="text-xs text-zinc-500 mt-1 leading-relaxed">{tool.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
