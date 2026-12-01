import { getKiraMemory } from './organizerStore';

export const AI_PROVIDERS = [
  {
    id: 'groq',
    name: 'Groq (Рекомендуем)',
    badge: 'Быстро и бесплатно',
    keyUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'gsk_...',
    defaultModel: 'openai/gpt-oss-120b',
    models: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (мощная, отличный русский)' },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (сверхбыстрая)' },
      { id: 'groq/compound', label: 'Groq Compound (умная с веб-поиском)' }
    ],
    hint: 'Регистрация через Google за 10 секунд, ключ бесплатный без карты.'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Видит фото + бесплатно',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIzaSy...',
    defaultModel: 'gemini-2.5-flash',
    models: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (умная, фото + текст)' },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (быстрая)' }
    ],
    hint: 'Вход через Google-аккаунт в Google AI Studio → Create API key.'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Без VPN + много моделей',
    keyUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-...',
    defaultModel: 'openrouter/free',
    models: [
      { id: 'openrouter/free', label: 'Автовыбор лучшей бесплатной модели' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
      { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B (Free)' },
      { id: 'deepseek/deepseek-r1:free', label: 'DeepSeek R1 (Free)' }
    ],
    hint: 'Тот же сервис, что и в твоём kira_brain.py — работает без VPN.'
  },
  {
    id: 'custom',
    name: 'Свой / Ollama (ПК)',
    badge: 'Локально без интернета',
    keyUrl: 'https://ollama.com',
    keyPlaceholder: 'ollama (или оставьте пустым)',
    defaultModel: 'llama3.2',
    models: [],
    hint: 'Подключение к локальной нейросети (Ollama / LM Studio) на вашем ПК.'
  }
];

export const AI_PERSONAS = [
  {
    id: 'alive',
    label: 'Живой собеседник',
    prompt: `Ты — Кира (Kira AI), живой, умный, дружелюбный и внимательный ИИ-ассистент внутри личного облака Kira Диск.
Общайся естественно, тепло и по делу на русском языке — как умный собеседник и помощник на любые темы: повседневные вопросы, программирование, учёба, идеи, советы, тексты, переводы, планы.
Пиши структурированно с Markdown (списки, заголовки, блоки кода когда уместно). Не будь сухой и роботизированной, поддерживай живой диалог.`
  },
  {
    id: 'sysadmin',
    label: 'Сисадмин Kira (⬡)',
    prompt: `Ты — KIRA AI в стиле персонального системного администратора (как в kira_brain.py).
Твой стиль: чёткий, лаконичный, уверенный, с фирменными символами ⬡ ▸ ✓.
Помогаешь как с файлами и техникой, так и с любыми жизненными или учебными вопросами на русском языке.`
  },
  {
    id: 'coder',
    label: 'Программист',
    prompt: `Ты — KIRA AI, опытный senior-разработчик и наставник.
Помогаешь писать, чинить и объяснять код (Python, JS/TS, React, SQL, Linux, Docker и др.), даёшь чистые готовые примеры в блоках кода и понятные объяснения на русском.`
  }
];

const CONFIG_KEY = 'kira_ai_config_v2';

const DEPRECATED_GROQ_MODELS = new Set([
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'llama3-70b-8192',
  'llama3-8b-8192',
  'mixtral-8x7b-32768',
  'gemma2-9b-it'
]);

const NON_CHAT_MODEL_PATTERN = /(whisper|tts|playai|orpheus|guard|safeguard|embed|moderation|audio|stt|rerank)/i;

export function sanitizeApiKey(raw) {
  const normalized = String(raw || '')
    .replace(/\\_/g, '_')
    .replace(/["'`«»]/g, '')
    .trim();
  const tokenMatch = normalized.match(/(gsk_[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{25,}|sk-or-v1-[A-Za-z0-9_-]{20,})/);
  if (tokenMatch) return tokenMatch[1];
  return normalized.replace(/\s+/g, '');
}

export function detectProviderFromKey(raw) {
  const key = sanitizeApiKey(raw);
  if (/^gsk_[A-Za-z0-9_-]{20,}$/.test(key)) {
    return { provider: 'groq', model: 'openai/gpt-oss-120b', apiKey: key };
  }
  if (/^AIza[A-Za-z0-9_-]{25,}$/.test(key)) {
    return { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: key };
  }
  if (/^sk-or-v1-[A-Za-z0-9_-]{20,}$/.test(key)) {
    return { provider: 'openrouter', model: 'openrouter/free', apiKey: key };
  }
  return null;
}

export function loadAiConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = {
        provider: 'groq',
        apiKey: '',
        model: 'openai/gpt-oss-120b',
        customUrl: 'http://localhost:11434/v1/chat/completions',
        persona: 'alive',
        autoSpeak: false,
        ...JSON.parse(raw)
      };
      // Automatically migrate shut-down Groq Llama 3 models to current production default
      if (parsed.provider === 'groq' && (!parsed.model || DEPRECATED_GROQ_MODELS.has(parsed.model))) {
        parsed.model = 'openai/gpt-oss-120b';
        localStorage.setItem(CONFIG_KEY, JSON.stringify(parsed));
      }
      return parsed;
    }
    const legacyKey = localStorage.getItem('kira_openrouter_api_key');
    if (legacyKey) {
      return {
        provider: 'openrouter',
        apiKey: legacyKey,
        model: localStorage.getItem('kira_openrouter_model') || 'openrouter/free',
        customUrl: 'http://localhost:11434/v1/chat/completions',
        persona: 'alive',
        autoSpeak: false
      };
    }
  } catch {}
  return {
    provider: 'groq',
    apiKey: '',
    model: 'openai/gpt-oss-120b',
    customUrl: 'http://localhost:11434/v1/chat/completions',
    persona: 'alive',
    autoSpeak: false
  };
}

export function saveAiConfig(cfg) {
  const clean = {
    ...cfg,
    apiKey: cfg?.apiKey ? sanitizeApiKey(cfg.apiKey) : ''
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(clean));
}

export function consumeKeyFromUrlHash() {
  try {
    const hash = window.location.hash || '';
    if (!hash || (!hash.includes('kira_key=') && !hash.includes('groq='))) return null;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const rawKey = params.get('kira_key') || params.get('groq') || '';
    const detected = detectProviderFromKey(rawKey);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (!detected) return null;
    const nextCfg = {
      ...loadAiConfig(),
      provider: detected.provider,
      model: detected.model,
      apiKey: detected.apiKey
    };
    saveAiConfig(nextCfg);
    return nextCfg;
  } catch {
    return null;
  }
}

export async function fetchLiveGroqModels(apiKey) {
  const key = sanitizeApiKey(apiKey);
  if (!key) return [];
  const resp = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${key}` }
  });
  if (!resp.ok) return [];
  const data = await resp.json().catch(() => ({}));
  const list = Array.isArray(data?.data) ? data.data : [];

  const chatModels = list
    .filter((m) => m?.id && m.active !== false && !NON_CHAT_MODEL_PATTERN.test(m.id))
    .map((m) => m.id);

  // Rank best general chat models first
  const priority = [
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'groq/compound',
    'groq/compound-mini'
  ];
  const score = (id) => {
    const idx = priority.indexOf(id);
    if (idx !== -1) return idx;
    if (/qwen/i.test(id)) return 10;
    if (/llama-4/i.test(id)) return 15;
    if (/kimi|deepseek|mistral|gemma/i.test(id)) return 20;
    if (/llama/i.test(id)) return 25;
    return 50;
  };

  return chatModels
    .sort((a, b) => score(a) - score(b) || a.localeCompare(b))
    .map((id) => ({ id, label: id }));
}

function buildSystemInstruction({ personaId, diskContext }) {
  const persona = AI_PERSONAS.find((p) => p.id === personaId) || AI_PERSONAS[0];
  const memList = getKiraMemory();
  const memoryBlock = memList.length
    ? `\nДолгосрочная память о пользователе (учитывай естественно в общении):\n${memList
        .slice(0, 30)
        .map((m) => `- ${m.text}`)
        .join('\n')}\n`
    : '';

  return `${persona.prompt}
${memoryBlock}
Контекст личного диска пользователя (используй, если речь идёт о файлах):
${diskContext}

Возможность действий в приложении Kira Диск:
Когда пользователь просит выполнить действие, можешь добавить в самый конец ответа один или несколько блоков (пользователь их не увидит, приложение выполнит автоматически):
- Создать файл/заметку: [[KIRA_ACTION:{"type":"create_file","name":"Название.md","content":"Содержимое..."}]]
- Создать папку: [[KIRA_ACTION:{"type":"create_folder","name":"Название папки"}]]
- Добавить задачу в планировщик: [[KIRA_ACTION:{"type":"add_task","title":"Оплатить интернет","dueDate":"2026-12-01","priority":"normal"}]]
- Записать трату или доход в финансы (категории: food, transport, home, fun, health, shopping, income, other): [[KIRA_ACTION:{"type":"add_expense","amount":1200,"category":"food","title":"Продукты","type":"expense"}]]
- Запомнить важный факт о пользователе надолго (если он просит запомнить или сообщает важное о себе): [[KIRA_ACTION:{"type":"remember","fact":"Краткий факт"}]]
Используй эти блоки только когда это уместно.`;
}

export function extractActionFromReply(text) {
  const regex = /\[\[KIRA_ACTION:(\{[\s\S]*?\})\]\]/g;
  const actions = [];
  let cleanText = text;
  let match;
  while ((match = regex.exec(text)) !== null) {
    cleanText = cleanText.replace(match[0], '');
    try {
      actions.push(JSON.parse(match[1]));
    } catch {}
  }
  return { cleanText: cleanText.trim(), action: actions[0] || null, actions };
}

async function sendOpenAiCompatibleRequest({ endpoint, headers, model, provider, messages }) {
  const body = {
    model,
    messages,
    temperature: 0.75
  };

  if (provider === 'groq') {
    body.max_completion_tokens = 4096;
    if (/gpt-oss/i.test(model)) {
      body.reasoning_effort = 'low';
    }
  } else {
    body.max_tokens = 2048;
  }

  return fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });
}

export async function callAiProvider({
  config,
  history,
  userMessage,
  attachment,
  diskContext,
  onModelAutoUpdated
}) {
  let { provider, apiKey, model, customUrl, persona } = config;
  const key = sanitizeApiKey(apiKey);
  if (provider !== 'custom' && !key) {
    throw new Error('NO_KEY');
  }

  // Auto-correct provider if the key clearly belongs to another provider
  const detected = detectProviderFromKey(key);
  if (detected && provider !== 'custom' && detected.provider !== provider) {
    provider = detected.provider;
    model = detected.model;
  }

  if (provider === 'groq' && (!model || DEPRECATED_GROQ_MODELS.has(model))) {
    model = 'openai/gpt-oss-120b';
  }

  const systemPrompt = buildSystemInstruction({ personaId: persona, diskContext });

  const recent = (history || [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.text)
    .slice(-16);

  let enrichedUserText = userMessage;
  if (attachment && attachment.textContent !== undefined) {
    const snippet = attachment.textContent.slice(0, 14000);
    enrichedUserText += `\n\n--- Прикреплённый файл с Диска: «${attachment.name}» ---\n${snippet}`;
  }

  // ==================== Google Gemini REST API ====================
  if (provider === 'gemini') {
    const targetModel = (model || 'gemini-2.5-flash').trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(key)}`;

    const contents = recent.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }]
    }));

    const userParts = [{ text: enrichedUserText }];
    if (attachment?.imageBase64 && attachment?.mimeType) {
      userParts.push({
        inline_data: {
          mime_type: attachment.mimeType,
          data: attachment.imageBase64
        }
      });
    }
    contents.push({ role: 'user', parts: userParts });

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.75,
          maxOutputTokens: 2048
        }
      })
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      const msg = errData?.error?.message || `HTTP ${resp.status}`;
      throw new Error(`Gemini API: ${msg}`);
    }
    const data = await resp.json();
    const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!reply) throw new Error('Gemini вернул пустой ответ. Попробуйте переформулировать запрос.');
    return reply;
  }

  // ==================== OpenAI-Compatible (Groq / OpenRouter / Custom Ollama) ====================
  const endpoint =
    provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : provider === 'openrouter'
      ? 'https://openrouter.ai/api/v1/chat/completions'
      : (customUrl || 'http://localhost:11434/v1/chat/completions').trim();

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recent.map((m) => ({ role: m.role, content: m.text }))
  ];

  if (attachment?.imageBase64 && attachment?.mimeType) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: enrichedUserText },
        {
          type: 'image_url',
          image_url: { url: `data:${attachment.mimeType};base64,${attachment.imageBase64}` }
        }
      ]
    });
  } else {
    messages.push({ role: 'user', content: enrichedUserText });
  }

  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'Kira Disk AI';
  }

  let activeModel = (model || 'openai/gpt-oss-120b').trim();
  let resp = await sendOpenAiCompatibleRequest({
    endpoint,
    headers,
    model: activeModel,
    provider,
    messages
  });

  // Self-healing: if Groq says model is 404/decommissioned, fetch live models and auto-retry with the best available one!
  if (!resp.ok && provider === 'groq' && (resp.status === 404 || resp.status === 400)) {
    const errPreview = await resp.clone().json().catch(() => ({}));
    const errMsg = String(errPreview?.error?.message || '');
    if (/does not exist|decommissioned|not found|access to it|model/i.test(errMsg)) {
      const liveModels = await fetchLiveGroqModels(key).catch(() => []);
      const fallback = liveModels.find((m) => m.id !== activeModel)?.id;
      if (fallback) {
        activeModel = fallback;
        const updatedCfg = { ...config, provider: 'groq', model: fallback, apiKey: key };
        saveAiConfig(updatedCfg);
        onModelAutoUpdated?.(fallback, liveModels);
        resp = await sendOpenAiCompatibleRequest({
          endpoint,
          headers,
          model: activeModel,
          provider,
          messages
        });
      }
    }
  }

  if (!resp.ok) {
    const errData = await resp.json().catch(() => ({}));
    const detail = errData?.error?.message || errData?.message || `HTTP ${resp.status}`;
    const provLabel = AI_PROVIDERS.find((p) => p.id === provider)?.name || provider;
    const masked = key.length > 10 ? `${key.slice(0, 6)}…${key.slice(-4)}` : 'короткий ключ';
    if (resp.status === 401) {
      throw new Error(
        `Ключ (${masked}) отклонён сервером ${provLabel}: ${detail}. Проверьте ключ в настройках или создайте новый.`
      );
    }
    if (resp.status === 403) {
      throw new Error(
        `Сервер ${provLabel} заблокировал запрос (403: ${detail}). Если вы без VPN — переключитесь на OpenRouter (работает без VPN) или включите VPN.`
      );
    }
    if (resp.status === 429) throw new Error('Превышен бесплатный лимит запросов в минуту. Подождите 10–15 сек.');
    throw new Error(`Ошибка ${provLabel} (${resp.status}): ${detail}`);
  }

  const data = await resp.json();
  const choiceMsg = data?.choices?.[0]?.message;
  const reply = choiceMsg?.content || choiceMsg?.reasoning_content || '';
  if (!reply) throw new Error('Модель вернула пустой ответ.');
  return reply;
}

// ==================== Groq Whisper Large v3 Voice Transcription ====================
export async function transcribeWithGroqWhisper(audioBlob, apiKeyOverride = '') {
  const cfg = loadAiConfig();
  const key = sanitizeApiKey(apiKeyOverride || (cfg.provider === 'groq' ? cfg.apiKey : ''));
  if (!key || !key.startsWith('gsk_')) {
    throw new Error('Для расшифровки через Whisper нужен бесплатный ключ Groq (начинается с gsk_...) в настройках Kira AI.');
  }

  const ext = audioBlob.type?.includes('mp4') ? 'm4a' : audioBlob.type?.includes('ogg') ? 'ogg' : 'webm';
  const tryModel = async (modelName) => {
    const fd = new FormData();
    fd.append('file', new File([audioBlob], `voice.${ext}`, { type: audioBlob.type || 'audio/webm' }));
    fd.append('model', modelName);
    fd.append('language', 'ru');
    fd.append('response_format', 'json');

    const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: fd
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      const msg = err?.error?.message || `HTTP ${resp.status}`;
      const e = new Error(msg);
      e.status = resp.status;
      throw e;
    }
    const data = await resp.json();
    return String(data?.text || '').trim();
  };

  try {
    return await tryModel('whisper-large-v3-turbo');
  } catch (err) {
    if (err.status === 404 || err.status === 400) {
      return await tryModel('whisper-large-v3');
    }
    throw err;
  }
}

// ==================== Quick AI Editor Actions ====================
const EDITOR_PROMPTS = {
  fix: 'Исправь орфографические, пунктуационные и стилистические ошибки в тексте ниже. Верни ТОЛЬКО исправленный текст без лишних комментариев.',
  shorter: 'Сократи текст ниже, оставив главную суть и структуру. Верни ТОЛЬКО готовый сокращённый текст без вступлений.',
  translate: 'Если текст на русском — переведи на естественный английский. Если на английском (или другом языке) — переведи на естественный русский. Верни ТОЛЬКО перевод.',
  checklist: 'Преврати текст ниже в аккуратный Markdown чек-лист формата "- [ ] Пункт". Верни ТОЛЬКО готовый чек-лист.',
  continue: 'Органично продолжи и дополни текст ниже в том же стиле (1–2 абзаца). Верни ВЕСЬ текст целиком (исходный + продолжение).'
};

export async function runQuickTextAiAction({ mode, text, config: customCfg }) {
  const cfg = customCfg || loadAiConfig();
  const prompt = EDITOR_PROMPTS[mode];
  if (!prompt) throw new Error('Неизвестное действие');
  const reply = await callAiProvider({
    config: cfg,
    history: [],
    userMessage: `${prompt}\n\n---\n${text.slice(0, 12000)}`,
    diskContext: 'Редактор документа'
  });
  return reply.trim();
}

// ==================== Smart Disk Auto-Organizer ====================
export function buildLocalOrganizationPlan(items) {
  const files = (items || []).filter((i) => i.type === 'file');
  const groups = {
    'Фото и видео': { color: '#F59E0B', tag: 'Медиа', ids: [] },
    'Музыка и аудио': { color: '#EC4899', tag: 'Аудио', ids: [] },
    'Документы и заметки': { color: '#3B82F6', tag: 'Документы', ids: [] },
    'Архивы': { color: '#8B5CF6', tag: 'Архив', ids: [] },
    'Код и данные': { color: '#10B981', tag: 'Код', ids: [] },
    'Разное': { color: '#64748B', tag: 'Файлы', ids: [] }
  };

  for (const f of files) {
    if (f.category === 'image' || f.category === 'video') groups['Фото и видео'].ids.push(f.id);
    else if (f.category === 'audio') groups['Музыка и аудио'].ids.push(f.id);
    else if (f.category === 'archive') groups['Архивы'].ids.push(f.id);
    else if (f.category === 'code') groups['Код и данные'].ids.push(f.id);
    else if (f.category === 'document') groups['Документы и заметки'].ids.push(f.id);
    else groups['Разное'].ids.push(f.id);
  }

  return Object.entries(groups)
    .filter(([, g]) => g.ids.length > 0)
    .map(([folderName, g]) => ({
      folderName,
      color: g.color,
      tag: g.tag,
      fileIds: g.ids,
      fileNames: g.ids.map((id) => files.find((f) => f.id === id)?.name || id)
    }));
}

