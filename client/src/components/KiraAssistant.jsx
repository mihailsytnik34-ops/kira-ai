import React, { useState, useRef, useEffect } from 'react';
import { X, Sparkles, Send, Key, Loader2, Trash2, Check, FileText, HardDrive } from 'lucide-react';
import { api } from '../api';
import { formatBytes, CATEGORY_LABELS } from '../utils/format';

const API_KEY_STORAGE = 'kira_openrouter_api_key';
const MODEL_STORAGE = 'kira_openrouter_model';

const QUICK_PROMPTS = [
  'Статус диска и место',
  'Найди самые большие файлы',
  'Найди дубликаты',
  'Создай список дел'
];

export function KiraAssistant({ open, onClose, storage, items, onOpenItem, onCreateNote, onRefresh }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: '⬡ Kira AI на связи.\n▸ Помогу найти файлы, проверить место, найти дубликаты или создать заметку.\n✓ Для ответов нейросети OpenRouter нажми иконку ключа сверху.'
    }
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(API_KEY_STORAGE) || '');
  const [model, setModel] = useState(() => localStorage.getItem(MODEL_STORAGE) || 'google/gemma-2-9b-it:free');
  const [savedKey, setSavedKey] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  if (!open) return null;

  const saveConfig = (e) => {
    e.preventDefault();
    localStorage.setItem(API_KEY_STORAGE, apiKey.trim());
    localStorage.setItem(MODEL_STORAGE, model.trim() || 'google/gemma-2-9b-it:free');
    setSavedKey(true);
    setTimeout(() => {
      setSavedKey(false);
      setConfigOpen(false);
    }, 900);
  };

  const handleLocalIntelligence = async (q) => {
    const lower = q.toLowerCase();

    // 1. Storage status
    if (lower.includes('статус') || lower.includes('мест') || lower.includes('статист') || lower.includes('сколько')) {
      const used = formatBytes(storage?.usedBytes || 0);
      const quota = formatBytes(storage?.quotaBytes || 0, 0);
      const free = formatBytes(Math.max(0, (storage?.quotaBytes || 0) - (storage?.usedBytes || 0)), 0);
      const topCats = Object.entries(storage?.breakdown || {})
        .filter(([, b]) => b > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k, b]) => `  • ${CATEGORY_LABELS[k] || k}: ${formatBytes(b)}`)
        .join('\n');
      return `⬡ СТАТУС KIRA ДИСКА\n▸ Занято: ${used} из ${quota} (свободно ${free})\n▸ Файлов: ${storage?.totalFiles || 0} | Папок: ${storage?.totalFolders || 0}\n${topCats ? topCats + '\n' : ''}✓ Состояние: ОПТИМАЛЬНОЕ`;
    }

    // 2. Largest files
    if (lower.includes('больш') || lower.includes('крупн') || lower.includes('тяжел')) {
      const top = (storage?.largestFiles || []).slice(0, 5);
      if (!top.length) return '⬡ На диске пока нет файлов.';
      const lines = top.map((f, i) => `▸ ${i + 1}. ${f.name} — ${formatBytes(f.size)}`).join('\n');
      return `⬡ САМЫЕ КРУПНЫЕ ФАЙЛЫ:\n${lines}\n✓ Можно очистить лишнее в Настройках → Место на диске.`;
    }

    // 3. Duplicates
    if (lower.includes('дублик') || lower.includes('повтор') || lower.includes('копи')) {
      const res = await api.findDuplicates();
      const groups = res.groups || [];
      if (!groups.length) return '⬡ Проверка завершена.\n✓ Дубликатов не найдено — диск чистый!';
      const totalWaste = groups.reduce((s, g) => s + g.wastedBytes, 0);
      const lines = groups.slice(0, 5).map((g) => `▸ ${g.name} (${g.items.length} шт., лишних ${formatBytes(g.wastedBytes)})`).join('\n');
      return `⬡ НАЙДЕНО ДУБЛИКАТОВ: ${groups.length} групп\n${lines}\n▸ Можно освободить: ${formatBytes(totalWaste)}\n✓ Открой «Настройки → Место на диске», чтобы удалить копии в 1 клик.`;
    }

    // 4. Create checklist / note
    if (lower.includes('список дел') || lower.includes('заметк') || lower.includes('создай')) {
      const title = lower.includes('список дел')
        ? `Список дел ${new Date().toLocaleDateString('ru-RU')}.md`
        : `Заметка Kira ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-')}.md`;
      const body = lower.includes('список дел')
        ? `# Список дел\n\n- [ ] Разобрать загрузки на диске\n- [ ] Настроить Сейф и отпечаток пальца\n- [ ] Сделать зашифрованную резервную копию\n- [x] Запустить личный Kira Диск\n`
        : `# Новая заметка\n\nЗапрос: ${q}\n\n- [ ] Добавить детали\n`;
      const created = await onCreateNote(title, body);
      onRefresh?.();
      return {
        text: `⬡ Документ создан: «${created.name}»\n✓ Чекбоксы можно отмечать прямо в режиме просмотра!`,
        actionItem: created
      };
    }

    // 5. Search files on disk
    if (lower.includes('найд') || lower.includes('поиск') || lower.includes('где ')) {
      const term = q.replace(/^(найди|поиск|где|покажи)\s+/i, '').trim();
      if (term) {
        const res = await api.listFiles({ view: 'files', search: term });
        const found = res.items || [];
        if (found.length) {
          const lines = found.slice(0, 5).map((f) => `▸ ${f.name} (${f.type === 'folder' ? 'Папка' : formatBytes(f.size)})`).join('\n');
          return {
            text: `⬡ Найдено по запросу «${term}»: ${found.length}\n${lines}`,
            actionItem: found[0].type === 'file' ? found[0] : null
          };
        }
        return `⬡ По запросу «${term}» файлов на диске не найдено.`;
      }
    }

    return null;
  };

  const askOpenRouter = async (prompt) => {
    const key = apiKey.trim();
    if (!key) return null;

    const filesSummary = (items || [])
      .slice(0, 20)
      .map((i) => `${i.name} (${i.type === 'folder' ? 'папка' : formatBytes(i.size)})`)
      .join(', ');

    const systemPrompt = `Ты — KIRA AI, персональный ИИ-ассистент внутри облачного хранилища Kira Диск.
Твой стиль: краткий, по делу, как системный администратор. Используй символы ⬡ ▸ ✓.
Текущее состояние диска: занято ${formatBytes(storage?.usedBytes || 0)} из ${formatBytes(storage?.quotaBytes || 0, 0)}, файлов: ${storage?.totalFiles || 0}.
Видимые сейчас файлы: ${filesSummary || 'нет'}.
Отвечай на русском языке, кратко и понятно.`;

    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model.trim() || 'google/gemma-2-9b-it:free',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        max_tokens: 350
      })
    });

    if (!resp.ok) {
      throw new Error(`Ошибка OpenRouter API (${resp.status}). Проверьте API ключ.`);
    }
    const data = await resp.json();
    return data?.choices?.[0]?.message?.content || '⬡ Пустой ответ от модели.';
  };

  const sendMessage = async (textToSend) => {
    const q = (textToSend ?? input).trim();
    if (!q || thinking) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setThinking(true);

    try {
      const localResp = await handleLocalIntelligence(q);
      if (localResp) {
        const msg = typeof localResp === 'string' ? { role: 'assistant', text: localResp } : { role: 'assistant', ...localResp };
        setMessages((prev) => [...prev, msg]);
      } else if (apiKey.trim()) {
        const aiText = await askOpenRouter(q);
        setMessages((prev) => [...prev, { role: 'assistant', text: aiText }]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: '⬡ В автономном режиме я умею:\n▸ «Статус диска» — проверить место\n▸ «Самые большие файлы» / «Найди дубликаты»\n▸ «Найди <название>» — поиск по диску\n▸ «Создай список дел» — создать заметку с чекбоксами\n\nЧтобы общаться с нейросетью на любые темы (как в kira_brain.py), нажми на значок ключа 🔑 сверху и добавь бесплатный ключ OpenRouter.'
          }
        ]);
      }
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `⬡ Ошибка: ${err.message}` }]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-yd-darkCard border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-950 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-yd-yellow text-zinc-900 flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm flex items-center gap-1.5">
                <span>⬡ KIRA AI</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-yd-yellow font-semibold">
                  {apiKey.trim() ? 'OpenRouter' : 'Локальный'}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400">Ассистент личного диска</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setConfigOpen((v) => !v)}
              title="Настроить API ключ OpenRouter"
              className={`p-2 rounded-xl transition ${configOpen ? 'bg-yd-yellow text-zinc-900' : 'text-zinc-300 hover:bg-white/10'}`}
            >
              <Key className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                setMessages([
                  {
                    role: 'assistant',
                    text: '⬡ Чат очищен. Чем помочь с твоим диском?'
                  }
                ])
              }
              title="Очистить чат"
              className="p-2 rounded-xl text-zinc-300 hover:bg-white/10 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-2 rounded-xl text-zinc-300 hover:bg-white/10 transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional OpenRouter config */}
        {configOpen && (
          <form onSubmit={saveConfig} className="p-4 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 space-y-2.5">
            <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              Подключить нейросеть OpenRouter (как в kira_brain.py)
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-or-v1-... (бесплатный ключ на openrouter.ai)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
            />
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="google/gemma-2-9b-it:free"
              className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              {savedKey ? <Check className="w-3.5 h-3.5" /> : null}
              {savedKey ? 'Сохранено!' : 'Сохранить ключ в браузере'}
            </button>
          </form>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-yd-yellow text-zinc-900 font-medium rounded-br-md'
                    : 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-800 dark:text-zinc-100 rounded-bl-md'
                }`}
              >
                {m.text}
                {m.actionItem && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenItem(m.actionItem);
                    }}
                    className="mt-2 w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs font-semibold border border-zinc-200 dark:border-zinc-700 hover:border-amber-400 transition"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-500" />
                    <span className="truncate">Открыть «{m.actionItem.name}»</span>
                  </button>
                )}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex items-center gap-2 text-xs text-zinc-400 px-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
              <span>⬡ Kira думает...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick chips */}
        <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              onClick={() => sendMessage(qp)}
              className="px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap transition"
            >
              {qp}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Спроси Kira о файлах или создай заметку..."
            className="flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 outline-none focus:ring-2 focus:ring-amber-400/50"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="p-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 disabled:opacity-40 transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
