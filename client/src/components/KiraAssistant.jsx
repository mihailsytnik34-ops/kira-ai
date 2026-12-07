import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Sparkles,
  Send,
  Settings2,
  Loader2,
  Trash2,
  Check,
  FileText,
  Paperclip,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Copy,
  Save,
  Plus,
  ExternalLink,
  Maximize2,
  Minimize2,
  MessageSquare,
  Image as ImageIcon,
  Eye,
  EyeOff,
  PhoneCall,
  Brain,
  FolderKanban
} from 'lucide-react';
import { api } from '../api';
import { formatBytes, CATEGORY_LABELS } from '../utils/format';
import {
  AI_PROVIDERS,
  AI_PERSONAS,
  loadAiConfig,
  saveAiConfig,
  callAiProvider,
  extractActionFromReply,
  detectProviderFromKey,
  fetchLiveGroqModels,
  fetchLiveCerebrasModels,
  buildLocalOrganizationPlan,
  searchDiskTextContent
} from '../utils/aiProviders';
import {
  getKiraMemory,
  addKiraMemory,
  removeKiraMemory,
  clearKiraMemory,
  addTask,
  addExpense,
  getCustomAgents,
  addCustomAgent,
  deleteCustomAgent
} from '../utils/organizerStore';
import { extractTextFromPdfBlob } from '../utils/pdfReader';
import { VoiceCallModal } from './VoiceCallModal';

const CHATS_STORAGE_KEY = 'kira_ai_chats_v1';

const WELCOME_MSG = {
  role: 'assistant',
  text:
    'Привет! Я **Кира (Kira AI)** — твой личный ИИ-помощник.\n\n' +
    'Могу **общаться на любые темы** (советы, идеи, код, учёба, тексты, переводы), слушать тебя **голосом** 🎤, анализировать **файлы и фото с твоего Диска** 📎 и сама сохранять заметки прямо в облако.\n\n' +
    'Если ключ ещё не подключён — нажми сверху кнопку **«Ключ / ИИ»** (покажу, где за 1 минуту взять бесплатный ключ Groq, Gemini или OpenRouter).'
};

function createNewChat() {
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'Новый чат',
    updatedAt: Date.now(),
    messages: [WELCOME_MSG]
  };
}

function loadChats() {
  try {
    const raw = localStorage.getItem(CHATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [createNewChat()];
}

function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const cleaned = String(text || '')
      .replace(/```[\s\S]*?```/g, ' блок кода ')
      .replace(/[#*_`⬡▸✓]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);
    if (!cleaned) return;
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'ru-RU';
    utter.rate = 1.04;
    window.speechSynthesis.speak(utter);
  } catch {}
}

function stopSpeaking() {
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}

// Lightweight safe chat markdown renderer
function ChatMessageBody({ text }) {
  const blocks = String(text || '').split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_+-]*\n/, '');
          return (
            <div key={bIdx} className="relative group/code">
              <pre className="p-3 rounded-xl bg-zinc-950 text-amber-200 font-mono text-[11.5px] overflow-x-auto border border-white/10">
                {inner}
              </pre>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(inner)}
                className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-[10px] text-white opacity-0 group-hover/code:opacity-100 transition"
              >
                Копировать
              </button>
            </div>
          );
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              if (!line.trim()) return <div key={lIdx} className="h-1" />;
              const renderParts = (str) =>
                str.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
                  if (p.startsWith('**') && p.endsWith('**')) {
                    return <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>;
                  }
                  if (p.startsWith('`') && p.endsWith('`')) {
                    return (
                      <code key={i} className="px-1 py-0.5 rounded bg-black/15 dark:bg-white/10 font-mono text-[11.5px]">
                        {p.slice(1, -1)}
                      </code>
                    );
                  }
                  return p;
                });

              if (line.startsWith('### ')) {
                return <div key={lIdx} className="font-bold text-sm pt-1">{renderParts(line.slice(4))}</div>;
              }
              if (line.startsWith('## ')) {
                return <div key={lIdx} className="font-bold text-[15px] pt-1">{renderParts(line.slice(3))}</div>;
              }
              if (line.startsWith('# ')) {
                return <div key={lIdx} className="font-bold text-base pt-1">{renderParts(line.slice(2))}</div>;
              }
              return <div key={lIdx}>{renderParts(line)}</div>;
            })}
          </div>
        );
      })}
    </div>
  );
}

const QUICK_PROMPTS = [
  'Привет! Расскажи, что ты умеешь',
  'Наведи порядок в этой папке',
  'Добавь задачу на завтра',
  'Статус диска и место'
];

export function KiraAssistant({
  open,
  onClose,
  storage,
  items,
  currentFolderId,
  initialPrompt,
  onClearInitialPrompt,
  onOpenItem,
  onCreateNote,
  onCreateFolder,
  onRefresh
}) {
  const [config, setConfig] = useState(loadAiConfig);
  const [chats, setChats] = useState(loadChats);
  const [activeChatId, setActiveChatId] = useState(() => loadChats()[0].id);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [liveGroqModels, setLiveGroqModels] = useState([]);
  const [liveCerebrasModels, setLiveCerebrasModels] = useState([]);
  const [searchAllDisk, setSearchAllDisk] = useState(false);
  const [agents, setAgents] = useState(getCustomAgents);
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentPrompt, setNewAgentPrompt] = useState('');
  const [chatsMenuOpen, setChatsMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerFiles, setPickerFiles] = useState([]);
  const [attachment, setAttachment] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [listening, setListening] = useState(false);
  const [testStatus, setTestStatus] = useState(null);
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [memoryItems, setMemoryItems] = useState(getKiraMemory);
  const [newMemoryText, setNewMemoryText] = useState('');
  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [orgPlan, setOrgPlan] = useState(null);
  const [orgBusy, setOrgBusy] = useState(false);

  const endRef = useRef(null);
  const recognitionRef = useRef(null);

  const activeChat = chats.find((c) => c.id === activeChatId) || chats[0];
  const messages = activeChat?.messages || [WELCOME_MSG];

  useEffect(() => {
    try {
      localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(chats.slice(0, 15)));
    } catch {}
  }, [chats]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, thinking, open]);

  useEffect(() => {
    if (open) {
      setConfig(loadAiConfig());
      setMemoryItems(getKiraMemory());
    } else {
      stopSpeaking();
      recognitionRef.current?.stop?.();
      setListening(false);
    }
  }, [open]);

  useEffect(() => {
    if (open && initialPrompt) {
      const p = initialPrompt;
      onClearInitialPrompt?.();
      setTimeout(() => sendMessage(p), 120);
    }
  }, [open, initialPrompt]);

  useEffect(() => {
    if (open && configOpen && config.provider === 'groq' && (config.apiKey || '').trim().length > 20) {
      fetchLiveGroqModels(config.apiKey)
        .then((list) => {
          if (list.length) setLiveGroqModels(list);
        })
        .catch(() => {});
    }
    if (open && configOpen && config.provider === 'cerebras' && (config.apiKey || '').trim().length > 15) {
      fetchLiveCerebrasModels(config.apiKey)
        .then((list) => {
          if (list.length) setLiveCerebrasModels(list);
        })
        .catch(() => {});
    }
  }, [open, configOpen, config.provider, config.apiKey]);

  const updateActiveMessages = useCallback(
    (updater, maybeTitle) => {
      setChats((prev) =>
        prev.map((ch) => {
          if (ch.id !== activeChat.id) return ch;
          const nextMsgs = typeof updater === 'function' ? updater(ch.messages) : updater;
          return {
            ...ch,
            title: maybeTitle && ch.title === 'Новый чат' ? maybeTitle.slice(0, 34) : ch.title,
            updatedAt: Date.now(),
            messages: nextMsgs
          };
        })
      );
    },
    [activeChat?.id]
  );

  if (!open) return null;

  const currentProvider = AI_PROVIDERS.find((p) => p.id === config.provider) || AI_PROVIDERS[0];
  const hasRealAi = config.provider === 'custom' || Boolean((config.apiKey || '').trim());

  const handleProviderChange = (providerId) => {
    const prov = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
    const next = { ...config, provider: prov.id, model: prov.defaultModel };
    setConfig(next);
    saveAiConfig(next);
    setTestStatus(null);
  };

  const handleSaveConfig = (e) => {
    e?.preventDefault?.();
    saveAiConfig(config);
    setTestStatus({ ok: true, msg: 'Настройки сохранены' });
  };

  const handleTestKey = async () => {
    saveAiConfig(config);
    setTestStatus({ ok: null, msg: 'Проверка подключения...' });
    try {
      const reply = await callAiProvider({
        config,
        history: [],
        userMessage: 'Ответь одним коротким предложением: Привет, я Кира, всё работает!',
        diskContext: 'Тест связи',
        onModelAutoUpdated: (newModel, list) => {
          setConfig((prev) => ({ ...prev, model: newModel }));
          if (list?.length) setLiveGroqModels(list);
        }
      });
      setTestStatus({ ok: true, msg: `✓ Работает! Ответ: «${reply.slice(0, 70)}»` });
    } catch (err) {
      setTestStatus({
        ok: false,
        msg: err.message === 'NO_KEY' ? 'Сначала вставьте API-ключ' : err.message
      });
    }
  };

  const openFilePicker = async () => {
    setPickerOpen((v) => !v);
    if (!pickerOpen) {
      try {
        const res = await api.listFiles({ view: 'recent' });
        const eligible = (res.items || []).filter(
          (f) =>
            f.type === 'file' &&
            (f.editable ||
              f.category === 'image' ||
              f.mimeType === 'application/pdf' ||
              /\.pdf$/i.test(f.name) ||
              /\.(csv|json|xml|tsv|log|md|txt)$/i.test(f.name))
        );
        setPickerFiles(eligible);
      } catch {}
    }
  };

  const handleAttachFile = async (fileItem) => {
    setPickerOpen(false);
    try {
      const isPdf = fileItem.mimeType === 'application/pdf' || /\.pdf$/i.test(fileItem.name);
      if (isPdf) {
        const url = await api.resolveFileUrl(fileItem);
        const resp = await fetch(url);
        const blob = await resp.blob();
        const extracted = await extractTextFromPdfBlob(blob);
        setAttachment({
          id: fileItem.id,
          name: fileItem.name,
          kind: 'text',
          textContent: extracted
        });
      } else if (fileItem.category === 'image') {
        const url = await api.resolveFileUrl(fileItem);
        const resp = await fetch(url);
        const blob = await resp.blob();
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          setAttachment({
            id: fileItem.id,
            name: fileItem.name,
            kind: 'image',
            mimeType: blob.type || fileItem.mimeType || 'image/png',
            imageBase64: base64
          });
        };
        reader.readAsDataURL(blob);
      } else {
        const res = await api.getTextContent(fileItem.id);
        setAttachment({
          id: fileItem.id,
          name: fileItem.name,
          kind: 'text',
          textContent: res.content || ''
        });
      }
    } catch (err) {
      updateActiveMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Не удалось прочитать файл «${fileItem.name}»: ${err.message}` }
      ]);
    }
  };

  const toggleVoiceInput = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      updateActiveMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Голосовой ввод не поддерживается в этом браузере. Попробуйте Chrome на Android или ПК.' }
      ]);
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'ru-RU';
    rec.interimResults = true;
    rec.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map((r) => r[0]?.transcript || '')
        .join('');
      setInput(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const buildDiskContextString = () => {
    const used = formatBytes(storage?.usedBytes || 0);
    const quota = formatBytes(storage?.quotaBytes || 0, 0);
    const list = (items || [])
      .slice(0, 25)
      .map((i) => `${i.name} (${i.type === 'folder' ? 'папка' : formatBytes(i.size)})`)
      .join(', ');
    return `Занято: ${used} из ${quota}. Файлов: ${storage?.totalFiles || 0}, папок: ${storage?.totalFolders || 0}. Текущая папка содержит: ${list || 'пусто'}.`;
  };

  const handleLocalOfflineCommand = async (q) => {
    const lower = q.toLowerCase();

    if (lower.includes('статус') || lower.includes('сколько мест') || lower.includes('свободно мест')) {
      const used = formatBytes(storage?.usedBytes || 0);
      const quota = formatBytes(storage?.quotaBytes || 0, 0);
      const free = formatBytes(Math.max(0, (storage?.quotaBytes || 0) - (storage?.usedBytes || 0)), 0);
      const topCats = Object.entries(storage?.breakdown || {})
        .filter(([, b]) => b > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k, b]) => `• ${CATEGORY_LABELS[k] || k}: **${formatBytes(b)}**`)
        .join('\n');
      return `⬡ **Статус Kira Диска**\n▸ Занято: **${used}** из **${quota}** (свободно ${free})\n▸ Файлов: ${storage?.totalFiles || 0} | Папок: ${storage?.totalFolders || 0}\n${topCats ? topCats + '\n' : ''}✓ Состояние: оптимальное`;
    }

    if (lower.includes('дублик')) {
      const res = await api.findDuplicates();
      const groups = res.groups || [];
      if (!groups.length) return '⬡ Проверка завершена: **дубликатов не найдено** — на диске порядок!';
      const totalWaste = groups.reduce((s, g) => s + g.wastedBytes, 0);
      const lines = groups.slice(0, 5).map((g) => `▸ ${g.name} (${g.items.length} шт., лишних ${formatBytes(g.wastedBytes)})`).join('\n');
      return `⬡ Найдено групп дубликатов: **${groups.length}**\n${lines}\n▸ Можно освободить: **${formatBytes(totalWaste)}** (Настройки → Место на диске).`;
    }

    if (lower.includes('самые больш') || lower.includes('крупные файл')) {
      const top = (storage?.largestFiles || []).slice(0, 5);
      if (!top.length) return 'На диске пока нет файлов.';
      return `⬡ **Самые крупные файлы:**\n` + top.map((f, i) => `${i + 1}. **${f.name}** — ${formatBytes(f.size)}`).join('\n');
    }

    if (!hasRealAi && (lower.includes('список дел') || lower.startsWith('создай заметк'))) {
      const title = lower.includes('список дел')
        ? `Список дел ${new Date().toLocaleDateString('ru-RU')}.md`
        : `Заметка ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-')}.md`;
      const body = `# Список дел\n\n- [ ] Разобрать важные файлы\n- [ ] Подключить бесплатный ИИ-ключ Groq или Gemini\n- [ ] Сделать резервную копию .kiravault\n`;
      const created = await onCreateNote(title, body);
      onRefresh?.();
      return {
        text: `Готово! Создала документ **«${created.name}»** с интерактивными галочками.`,
        actionItem: created
      };
    }

    return null;
  };

  const sendMessage = async (textOverride) => {
    const q = (textOverride ?? input).trim();
    if (!q || thinking) return;

    // Auto-detect API key pasted directly into chat (never echo secret into chat history)
    const keyCandidate = q.split(/\s+/).find((tok) => detectProviderFromKey(tok));
    const detectedKey = detectProviderFromKey(q) || (keyCandidate ? detectProviderFromKey(keyCandidate) : null);
    if (detectedKey && q.length < 180) {
      setInput('');
      const nextCfg = {
        ...config,
        provider: detectedKey.provider,
        model: detectedKey.model,
        apiKey: detectedKey.apiKey
      };
      setConfig(nextCfg);
      saveAiConfig(nextCfg);
      const provName = AI_PROVIDERS.find((p) => p.id === detectedKey.provider)?.name || detectedKey.provider;
      updateActiveMessages((prev) => [
        ...prev,
        { role: 'user', text: '🔑 [API-ключ скрыт в целях безопасности]' }
      ]);
      setThinking(true);
      try {
        const reply = await callAiProvider({
          config: nextCfg,
          history: [],
          userMessage: 'Поздоровайся по-живому одним коротким предложением и скажи, что ты подключена и готова общаться на любые темы.',
          diskContext: buildDiskContextString(),
          onModelAutoUpdated: (newModel, list) => {
            setConfig((prev) => ({ ...prev, model: newModel }));
            if (list?.length) setLiveGroqModels(list);
          }
        });
        updateActiveMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `✓ **Ключ ${provName} сохранён локально на этом устройстве и проверен!**\n\n${reply}` }
        ]);
      } catch (err) {
        updateActiveMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `Ключ **${provName}** сохранён, но проверка вернула ошибку: ${err.message}\nПроверьте ключ в настройках ⚙️ (возможно, он был отозван или содержит опечатку).` }
        ]);
      } finally {
        setThinking(false);
      }
      return;
    }

    const currentAttach = attachment;
    setInput('');
    setAttachment(null);
    stopSpeaking();

    const displayUserText = currentAttach ? `${q}\n📎 ${currentAttach.name}` : q;
    const prevHistory = [...messages];
    updateActiveMessages((prev) => [...prev, { role: 'user', text: displayUserText }], q);
    setThinking(true);

    try {
      // Quick local disk commands when user asks specifically about disk stats/duplicates/cleanup
      const lowerQ = q.toLowerCase();
      if (!currentAttach && (lowerQ.includes('наведи порядок') || lowerQ.includes('навести порядок') || lowerQ.includes('разложи файл'))) {
        const plan = buildLocalOrganizationPlan(items);
        if (!plan.length) {
          updateActiveMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'В текущей папке нет разбросанных файлов — тут уже идеальный порядок! ✓' }
          ]);
        } else {
          setOrgPlan(plan);
          const summary = plan
            .map((g) => `• **${g.folderName}** (#${g.tag}) — ${g.fileIds.length} ф.: ${g.fileNames.slice(0, 4).join(', ')}${g.fileNames.length > 4 ? '…' : ''}`)
            .join('\n');
          updateActiveMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: `⬡ Я подготовила план уборки для текущей папки:\n\n${summary}\n\nНажми кнопку **«Применить уборку»** ниже — я создам цветные папки, проставлю теги и разложу файлы.`
            }
          ]);
        }
        return;
      }

      if (!currentAttach && (lowerQ.includes('дублик') || lowerQ.includes('статус диска'))) {
        const localRes = await handleLocalOfflineCommand(q);
        if (localRes) {
          const msgObj = typeof localRes === 'string' ? { role: 'assistant', text: localRes } : { role: 'assistant', ...localRes };
          updateActiveMessages((prev) => [...prev, msgObj]);
          if (config.autoSpeak) speakText(msgObj.text);
          return;
        }
      }

      const executeActions = async (actionsList) => {
        let createdItem = null;
        const notes = [];
        for (const action of actionsList || []) {
          if (action?.type === 'create_file' && action.name) {
            try {
              createdItem = await onCreateNote(action.name, action.content || '');
              onRefresh?.();
              notes.push(`📄 Создан файл «${createdItem.name}»`);
            } catch {}
          } else if (action?.type === 'create_folder' && action.name && onCreateFolder) {
            try {
              createdItem = await onCreateFolder(action.name);
              onRefresh?.();
              notes.push(`📁 Создана папка «${createdItem.name}»`);
            } catch {}
          } else if (action?.type === 'add_task' && action.title) {
            addTask({
              title: action.title,
              dueDate: action.dueDate || '',
              priority: action.priority || 'normal'
            });
            notes.push(`✅ Задача добавлена: «${action.title}»`);
          } else if (action?.type === 'add_expense' && action.amount) {
            const added = addExpense({
              amount: action.amount,
              category: action.category || 'other',
              title: action.title || 'Трата',
              type: action.expenseType || (action.category === 'income' ? 'income' : 'expense')
            });
            if (added) notes.push(`💰 Записано в финансы: ${added.amount} ₽ (${added.title})`);
          } else if (action?.type === 'remember' && action.fact) {
            setMemoryItems(addKiraMemory(action.fact));
            notes.push(`🧠 Запомнила: «${action.fact}»`);
          }
        }
        return { createdItem, notes };
      };

      if (hasRealAi) {
        let ragContext = '';
        if (searchAllDisk) {
          try {
            const hits = await searchDiskTextContent(api, q);
            if (hits.length) {
              ragContext =
                '\n\nНАЙДЕНО В ТЕКСТОВЫХ ФАЙЛАХ (не включая Сейф и корзину) (используй в ответе):\n' +
                hits.map((h) => `• Файл «${h.item.name}»: ${h.snippet}`).join('\n');
            }
          } catch (err) {
            throw new Error(`Поиск по диску не удался: ${err.message}`);
          }
        }

        const rawReply = await callAiProvider({
          config,
          history: prevHistory,
          userMessage: q,
          attachment: currentAttach,
          diskContext: buildDiskContextString() + ragContext,
          onModelAutoUpdated: (newModel, list) => {
            setConfig((prev) => ({ ...prev, model: newModel }));
            if (config.provider === 'cerebras' && list?.length) setLiveCerebrasModels(list);
            else if (list?.length) setLiveGroqModels(list);
          }
        });

        const { cleanText, actions } = extractActionFromReply(rawReply);
        const { createdItem, notes } = await executeActions(actions);
        const finalText = notes.length ? `${cleanText}\n\n${notes.join('\n')}` : cleanText;

        updateActiveMessages((prev) => [...prev, { role: 'assistant', text: finalText, actionItem: createdItem }]);
        if (config.autoSpeak) speakText(cleanText);
      } else {
        const localRes = await handleLocalOfflineCommand(q);
        if (localRes) {
          const msgObj = typeof localRes === 'string' ? { role: 'assistant', text: localRes } : { role: 'assistant', ...localRes };
          updateActiveMessages((prev) => [...prev, msgObj]);
          if (config.autoSpeak) speakText(msgObj.text);
        } else {
          updateActiveMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text:
                'Чтобы я могла **живо общаться на любые темы** (как полноценная нейросеть), подключи бесплатный API-ключ — это занимает 1 минуту и не требует карты!\n\n' +
                'Нажми сверху **«Ключ / ИИ»** → выбери **Groq** (рекомендуем, очень быстрый и бесплатный) или **Google Gemini** → перейди по ссылке за ключом и вставь его туда.'
            }
          ]);
          setConfigOpen(true);
        }
      }
    } catch (err) {
      updateActiveMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `⚠️ Не получилось получить ответ: ${err.message}\n\nПроверьте ключ или модель в меню **«Ключ / ИИ»** сверху.`
        }
      ]);
    } finally {
      setThinking(false);
    }
  };

  const handleSaveReplyToDisk = async (text) => {
    const title = `Ответ Kira ${new Date().toLocaleDateString('ru-RU')} ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-')}.md`;
    const created = await onCreateNote(title, text);
    onRefresh?.();
    updateActiveMessages((prev) => [
      ...prev,
      { role: 'assistant', text: `Сохранила ответ на Диск: **«${created.name}»**`, actionItem: created }
    ]);
  };

  const startNewChat = () => {
    const nc = createNewChat();
    setChats((prev) => [nc, ...prev].slice(0, 15));
    setActiveChatId(nc.id);
    setChatsMenuOpen(false);
  };

  const applyOrganizationPlan = async () => {
    if (!orgPlan?.length || orgBusy) return;
    setOrgBusy(true);
    try {
      let movedCount = 0;
      const existingFolders = (items || []).filter((i) => i.type === 'folder');
      for (const grp of orgPlan) {
        let folder = existingFolders.find((f) => f.name.toLowerCase() === grp.folderName.toLowerCase());
        if (!folder) {
          const created = await api.createFolder(grp.folderName, currentFolderId || null);
          folder = created.item;
        }
        await api.updateItemMeta(folder.id, { color: grp.color, tags: [grp.tag] }).catch(() => {});
        await api.moveItems(grp.fileIds, folder.id);
        for (const fid of grp.fileIds) {
          await api.updateItemMeta(fid, { tags: [grp.tag] }).catch(() => {});
          movedCount += 1;
        }
      }
      setOrgPlan(null);
      onRefresh?.();
      updateActiveMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `✓ **Уборка завершена!** Разложила **${movedCount}** файлов по тематическим цветным папкам с тегами.` }
      ]);
    } catch (err) {
      updateActiveMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `⚠️ Не удалось завершить уборку: ${err.message}` }
      ]);
    } finally {
      setOrgBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`h-full bg-white dark:bg-yd-darkCard border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col transition-all duration-200 ${
          expanded ? 'w-full max-w-4xl' : 'w-full max-w-lg'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 bg-zinc-950 text-white border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-yd-yellow text-zinc-900 flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm flex items-center gap-1.5">
                <span>⬡ Kira AI</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    hasRealAi
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-400/20 text-yd-yellow'
                  }`}
                >
                  {hasRealAi ? currentProvider.name.split(' ')[0] : 'Нужен ключ'}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {AI_PERSONAS.find((p) => p.id === config.persona)?.label || 'Живой собеседник'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => {
                if (!hasRealAi) {
                  setConfigOpen(true);
                  return;
                }
                stopSpeaking();
                setVoiceCallOpen(true);
              }}
              title="Голосовой диалог (Hands-Free)"
              className="p-2 rounded-xl text-emerald-400 hover:bg-emerald-500/20 transition"
            >
              <PhoneCall className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                const next = { ...config, autoSpeak: !config.autoSpeak };
                setConfig(next);
                saveAiConfig(next);
                if (!next.autoSpeak) stopSpeaking();
              }}
              title={config.autoSpeak ? 'Выключить авто-озвучку' : 'Озвучивать ответы голосом'}
              className={`p-2 rounded-xl transition ${config.autoSpeak ? 'bg-yd-yellow text-zinc-900' : 'text-zinc-300 hover:bg-white/10'}`}
            >
              {config.autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setChatsMenuOpen((v) => !v)}
              title="История чатов"
              className={`p-2 rounded-xl transition ${chatsMenuOpen ? 'bg-white/20 text-white' : 'text-zinc-300 hover:bg-white/10'}`}
            >
              <MessageSquare className="w-4 h-4" />
            </button>
            <button
              onClick={() => setConfigOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                configOpen || !hasRealAi
                  ? 'bg-yd-yellow text-zinc-900'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ключ / ИИ</span>
            </button>
            <button
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Свернуть' : 'На весь экран'}
              className="hidden sm:flex p-2 rounded-xl text-zinc-300 hover:bg-white/10 transition"
            >
              {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button onClick={onClose} className="p-2 rounded-xl text-zinc-300 hover:bg-white/10 transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Bar: Fast / Deep Think / Web Search + Full-Disk RAG + Agent Selector */}
        <div className="px-3 py-2 bg-zinc-950/90 border-b border-white/10 flex flex-wrap items-center gap-1.5 text-[11px]">
          {[
            { id: 'fast', label: '⚡ Быстро' },
            { id: 'deep', label: '🧠 Глубоко' },
            { id: 'web', label: '🌐 Веб-поиск' }
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                const next = { ...config, thinkMode: m.id };
                setConfig(next);
                saveAiConfig(next);
              }}
              className={`px-2 py-1 rounded-lg font-bold transition ${
                (config.thinkMode || 'fast') === m.id
                  ? 'bg-yd-yellow text-zinc-950'
                  : 'bg-white/10 text-zinc-300 hover:bg-white/15'
              }`}
            >
              {m.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              if (!searchAllDisk && !window.confirm('Найденные фрагменты текстовых файлов могут быть отправлены выбранному ИИ-провайдеру вместе с запросом. Сейф и корзина не просматриваются. Включить поиск?')) return;
              setSearchAllDisk((v) => !v);
            }}
            title="Искать текстовые файлы до 1 МБ во всех обычных папках. Найденные фрагменты отправляются выбранному ИИ-провайдеру. Сейф и корзина исключены."
            className={`px-2 py-1 rounded-lg font-semibold transition ${
              searchAllDisk ? 'bg-orange-500/30 border border-yd-yellow text-yd-yellow' : 'bg-white/10 text-zinc-300'
            }`}
          >
            🔍 По всему Диску
          </button>
          <select
            value={config.activeAgentId || ''}
            onChange={(e) => {
              const next = { ...config, activeAgentId: e.target.value };
              setConfig(next);
              saveAiConfig(next);
            }}
            className="ml-auto px-2 py-1 rounded-lg bg-zinc-900 border border-white/15 text-zinc-200 outline-none text-[11px]"
          >
            <option value="">⬡ Стандартная Кира</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
        </div>

        {/* Chats Switcher Drawer */}
        {chatsMenuOpen && (
          <div className="p-3 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 space-y-2 max-h-56 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Твои диалоги</span>
              <button
                onClick={startNewChat}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yd-yellow text-zinc-900 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Новый чат
              </button>
            </div>
            <div className="space-y-1">
              {chats.map((ch) => (
                <div
                  key={ch.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition ${
                    ch.id === activeChat.id
                      ? 'bg-amber-100 dark:bg-amber-950/50 text-zinc-900 dark:text-white font-semibold'
                      : 'hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                  }`}
                  onClick={() => {
                    setActiveChatId(ch.id);
                    setChatsMenuOpen(false);
                  }}
                >
                  <span className="truncate">{ch.title}</span>
                  {chats.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = chats.filter((x) => x.id !== ch.id);
                        setChats(next);
                        if (ch.id === activeChat.id && next[0]) setActiveChatId(next[0].id);
                      }}
                      className="text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Provider & Free Key Config Panel */}
        {configOpen && (
          <form
            onSubmit={handleSaveConfig}
            className="p-4 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 space-y-3 max-h-[65vh] overflow-y-auto"
          >
            <div>
              <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-2">
                1. Выбери бесплатного провайдера ИИ:
              </div>
              <div className="grid grid-cols-2 gap-2">
                {AI_PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleProviderChange(p.id)}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      config.provider === p.id
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40'
                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/60'
                    }`}
                  >
                    <div className="text-xs font-bold text-zinc-900 dark:text-white">{p.name}</div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">{p.badge}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-800 dark:text-zinc-100">2. Бесплатный API-ключ:</span>
                <a
                  href={currentProvider.keyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                >
                  Получить бесплатно <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-[11px] text-zinc-500">{currentProvider.hint}</p>

              {config.provider === 'custom' && (
                <input
                  type="url"
                  value={config.customUrl}
                  onChange={(e) => setConfig({ ...config, customUrl: e.target.value })}
                  placeholder="http://localhost:11434/v1/chat/completions"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                />
              )}

              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={config.apiKey}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const detected = detectProviderFromKey(raw);
                    if (detected && config.provider !== 'custom') {
                      setConfig({
                        ...config,
                        provider: detected.provider,
                        model: detected.provider === config.provider ? config.model : detected.model,
                        apiKey: detected.apiKey
                      });
                    } else {
                      setConfig({ ...config, apiKey: raw });
                    }
                    setTestStatus(null);
                  }}
                  placeholder={currentProvider.keyPlaceholder}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full pl-3 pr-9 py-2 text-xs font-mono rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  title={showKey ? 'Скрыть ключ' : 'Показать ключ'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {currentProvider.models.length > 0 ? (
                <select
                  value={config.model}
                  onChange={(e) => setConfig({ ...config, model: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                >
                  {(config.provider === 'groq' && liveGroqModels.length > 0
                    ? liveGroqModels
                    : config.provider === 'cerebras' && liveCerebrasModels.length > 0
                    ? liveCerebrasModels
                    : currentProvider.models
                  ).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={config.model}
                  onChange={(e) => setConfig({ ...config, model: e.target.value })}
                  placeholder="Имя модели (например, llama3.2)"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                />
              )}
            </div>

            <div>
              <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-1.5">3. Стиль общения Киры:</div>
              <div className="flex flex-wrap gap-1.5">
                {AI_PERSONAS.map((per) => (
                  <button
                    key={per.id}
                    type="button"
                    onClick={() => {
                      const next = { ...config, persona: per.id };
                      setConfig(next);
                      saveAiConfig(next);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                      config.persona === per.id
                        ? 'bg-yd-yellow text-zinc-900'
                        : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {per.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Long-Term Memory */}
            <div className="p-3 rounded-xl bg-white dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-amber-500" />
                  4. Память Киры о тебе ({memoryItems.length})
                </span>
                {memoryItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMemoryItems(clearKiraMemory())}
                    className="text-[10px] text-red-500 hover:underline"
                  >
                    Очистить
                  </button>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newMemoryText}
                  onChange={(e) => setNewMemoryText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newMemoryText.trim()) {
                        setMemoryItems(addKiraMemory(newMemoryText));
                        setNewMemoryText('');
                      }
                    }
                  }}
                  placeholder="Напр.: Меня зовут Михаил, люблю краткие ответы"
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newMemoryText.trim()) {
                      setMemoryItems(addKiraMemory(newMemoryText));
                      setNewMemoryText('');
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-yd-yellow text-zinc-900 text-xs font-bold"
                >
                  +
                </button>
              </div>
              {memoryItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
                  {memoryItems.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-900 text-[11px]"
                    >
                      <span className="max-w-[200px] truncate">{m.text}</span>
                      <button
                        type="button"
                        onClick={() => setMemoryItems(removeKiraMemory(m.id))}
                        className="text-zinc-400 hover:text-red-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 5. Custom AI Agents Builder */}
            <div className="p-3 rounded-xl bg-white dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700 space-y-2">
              <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                5. Свои ИИ-агенты ({agents.length})
              </div>
              <div className="flex flex-wrap gap-1">
                {agents.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-900 text-[11px]">
                    {a.emoji} {a.name}
                    <button
                      type="button"
                      onClick={() => setAgents(deleteCustomAgent(a.id))}
                      className="text-zinc-400 hover:text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={newAgentName}
                  onChange={(e) => setNewAgentName(e.target.value)}
                  placeholder="Имя (напр. Маркетолог)"
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
                />
                <input
                  type="text"
                  value={newAgentPrompt}
                  onChange={(e) => setNewAgentPrompt(e.target.value)}
                  placeholder="Роль / инструкция..."
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newAgentName.trim() || !newAgentPrompt.trim()) return;
                    addCustomAgent({ name: newAgentName, prompt: newAgentPrompt, emoji: '⚡' });
                    setAgents(getCustomAgents());
                    setNewAgentName('');
                    setNewAgentPrompt('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-yd-yellow text-zinc-950 text-xs font-bold"
                >
                  + Создать агента
                </button>
              </div>
            </div>

            {testStatus && (
              <div
                className={`text-xs px-3 py-2 rounded-xl ${
                  testStatus.ok === true
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : testStatus.ok === false
                    ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400'
                    : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {testStatus.msg}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-xs transition"
              >
                Сохранить
              </button>
              <button
                type="button"
                onClick={handleTestKey}
                className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-700 hover:bg-zinc-800 text-white font-semibold text-xs transition"
              >
                Проверить ключ
              </button>
            </div>
          </form>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {messages.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-[13.5px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-yd-yellow text-zinc-900 font-medium rounded-br-md'
                    : 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-800 dark:text-zinc-100 rounded-bl-md'
                }`}
              >
                <ChatMessageBody text={m.text} />

                {m.actionItem && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenItem(m.actionItem);
                    }}
                    className="mt-2.5 w-full flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs font-semibold border border-zinc-200 dark:border-zinc-700 hover:border-amber-400 transition"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">Открыть «{m.actionItem.name}»</span>
                  </button>
                )}
              </div>

              {m.role === 'assistant' && i > 0 && (
                <div className="flex items-center gap-1 mt-1 px-1">
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(m.text);
                      setCopiedIdx(i);
                      setTimeout(() => setCopiedIdx(-1), 1500);
                    }}
                    title="Копировать"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {copiedIdx === i ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedIdx === i ? 'Скопировано' : 'Копия'}</span>
                  </button>
                  <button
                    onClick={() => speakText(m.text)}
                    title="Озвучить ответ"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Озвучить</span>
                  </button>
                  <button
                    onClick={() => handleSaveReplyToDisk(m.text)}
                    title="Сохранить ответ как файл на Диск"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-zinc-400 hover:text-amber-600 dark:hover:text-yd-yellow hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Save className="w-3 h-3" />
                    <span>На Диск</span>
                  </button>
                </div>
              )}
            </div>
          ))}

          {thinking && (
            <div className="flex items-center gap-2 text-xs text-zinc-400 px-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
              <span>⬡ Кира печатает...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Smart Disk Auto-Organizer confirmation banner */}
        {orgPlan && (
          <div className="mx-3 mb-2 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <FolderKanban className="w-4 h-4 shrink-0" />
              <span>Папок к созданию: {orgPlan.length}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setOrgPlan(null)}
                className="px-2.5 py-1 rounded-lg text-xs bg-white dark:bg-zinc-800"
              >
                Отмена
              </button>
              <button
                onClick={applyOrganizationPlan}
                disabled={orgBusy}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
              >
                {orgBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                Применить уборку
              </button>
            </div>
          </div>
        )}

        {/* File picker popup */}
        {pickerOpen && (
          <div className="mx-3 mb-2 p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 max-h-44 overflow-y-auto space-y-1">
            <div className="flex items-center justify-between px-1.5 pb-1">
              <span className="text-[11px] font-bold text-zinc-500">Прикрепить файл с Диска (PDF, CSV, текст, код, фото):</span>
              <button onClick={() => setPickerOpen(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {pickerFiles.length === 0 ? (
              <div className="text-xs text-zinc-400 py-3 text-center">Нет текстовых файлов или фото</div>
            ) : (
              pickerFiles.map((f) => (
                <button
                  key={f.id}
                  onClick={() => handleAttachFile(f)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-xs text-left"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {f.category === 'image' ? (
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    )}
                    <span className="truncate">{f.name}</span>
                  </span>
                  <span className="text-[10px] text-zinc-400 shrink-0">{formatBytes(f.size)}</span>
                </button>
              ))
            )}
          </div>
        )}

        {/* Quick chips */}
        {messages.length <= 2 && (
          <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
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
        )}

        {/* Active attachment pill */}
        {attachment && (
          <div className="mx-3 mb-1.5 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 dark:border-amber-700/60 text-xs">
            <span className="flex items-center gap-1.5 truncate font-medium text-amber-900 dark:text-amber-200">
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{attachment.name}</span>
            </span>
            <button onClick={() => setAttachment(null)} className="text-zinc-500 hover:text-red-500">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={openFilePicker}
            title="Прикрепить файл или фото с Диска"
            className={`p-2.5 rounded-xl transition shrink-0 ${
              pickerOpen ? 'bg-yd-yellow text-zinc-900' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleVoiceInput}
            title={listening ? 'Остановить запись' : 'Голосовой ввод'}
            className={`p-2.5 rounded-xl transition shrink-0 ${
              listening
                ? 'bg-red-500 text-white animate-pulse'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? 'Говорите...' : 'Напиши Кире о чём угодно...'}
            className="flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 outline-none focus:ring-2 focus:ring-amber-400/50 min-w-0"
          />

          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="p-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 disabled:opacity-40 transition shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      <VoiceCallModal
        open={voiceCallOpen}
        config={config}
        diskContext={buildDiskContextString()}
        onExecuteActions={async (actions) => {
          for (const action of actions || []) {
            if (action?.type === 'add_task' && action.title) {
              addTask({ title: action.title, dueDate: action.dueDate || '', priority: action.priority || 'normal' });
            } else if (action?.type === 'add_expense' && action.amount) {
              addExpense({
                amount: action.amount,
                category: action.category || 'other',
                title: action.title || 'Трата',
                type: action.expenseType || (action.category === 'income' ? 'income' : 'expense')
              });
            } else if (action?.type === 'remember' && action.fact) {
              setMemoryItems(addKiraMemory(action.fact));
            } else if (action?.type === 'create_file' && action.name) {
              await onCreateNote(action.name, action.content || '').catch(() => {});
              onRefresh?.();
            } else if (action?.type === 'create_folder' && action.name && onCreateFolder) {
              await onCreateFolder(action.name).catch(() => {});
              onRefresh?.();
            }
          }
        }}
        onLogExchange={(q, reply) => {
          updateActiveMessages((prev) => [
            ...prev,
            { role: 'user', text: `🎤 ${q}` },
            { role: 'assistant', text: reply }
          ], q);
        }}
        onClose={() => setVoiceCallOpen(false)}
      />
    </div>
  );
}
