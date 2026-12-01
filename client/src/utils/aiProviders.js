export const AI_PROVIDERS = [
  {
    id: 'groq',
    name: 'Groq (Рекомендуем)',
    badge: 'Быстро и бесплатно',
    keyUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'gsk_...',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (умная, отлично знает русский)' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B (мгновенная)' },
      { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout (новая + фото)' }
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
    badge: 'Десятки бесплатных моделей',
    keyUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-...',
    defaultModel: 'openrouter/free',
    models: [
      { id: 'openrouter/free', label: 'Автовыбор лучшей бесплатной модели' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
      { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B (Free)' },
      { id: 'deepseek/deepseek-r1:free', label: 'DeepSeek R1 (Free)' }
    ],
    hint: 'Тот же сервис, что и в твоём kira_brain.py — подходит любой бесплатный ключ.'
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

export function loadAiConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      return {
        provider: 'groq',
        apiKey: '',
        model: 'llama-3.3-70b-versatile',
        customUrl: 'http://localhost:11434/v1/chat/completions',
        persona: 'alive',
        autoSpeak: false,
        ...JSON.parse(raw)
      };
    }
    // Migrate old OpenRouter key if user already saved one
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
    model: 'llama-3.3-70b-versatile',
    customUrl: 'http://localhost:11434/v1/chat/completions',
    persona: 'alive',
    autoSpeak: false
  };
}

export function sanitizeApiKey(raw) {
  const normalized = String(raw || '')
    .replace(/\\_/g, '_')
    .replace(/["'`«»]/g, '')
    .trim();
  // If user pasted a phrase like "gsk_xxx ключ" or "Key: AIza...", extract the key token
  const tokenMatch = normalized.match(/(gsk_[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{25,}|sk-or-v1-[A-Za-z0-9_-]{20,})/);
  if (tokenMatch) return tokenMatch[1];
  return normalized.replace(/\s+/g, '');
}

export function detectProviderFromKey(raw) {
  const key = sanitizeApiKey(raw);
  if (/^gsk_[A-Za-z0-9_-]{20,}$/.test(key)) {
    return { provider: 'groq', model: 'llama-3.3-70b-versatile', apiKey: key };
  }
  if (/^AIza[A-Za-z0-9_-]{25,}$/.test(key)) {
    return { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: key };
  }
  if (/^sk-or-v1-[A-Za-z0-9_-]{20,}$/.test(key)) {
    return { provider: 'openrouter', model: 'openrouter/free', apiKey: key };
  }
  return null;
}

export function consumeKeyFromUrlHash() {
  try {
    const hash = window.location.hash || '';
    if (!hash || (!hash.includes('kira_key=') && !hash.includes('groq='))) return null;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const rawKey = params.get('kira_key') || params.get('groq') || '';
    const detected = detectProviderFromKey(rawKey);
    // Always wipe the hash from the address bar immediately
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

export function saveAiConfig(cfg) {
  const clean = {
    ...cfg,
    apiKey: cfg?.apiKey ? sanitizeApiKey(cfg.apiKey) : ''
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(clean));
}

function buildSystemInstruction({ personaId, diskContext }) {
  const persona = AI_PERSONAS.find((p) => p.id === personaId) || AI_PERSONAS[0];
  return `${persona.prompt}

Контекст личного диска пользователя (используй, если речь идёт о файлах):
${diskContext}

Возможность действий с Диском:
Если пользователь прямо просит СОЗДАТЬ файл/заметку/список дел на Диске или СОЗДАТЬ папку, ты можешь добавить в самый конец ответа специальный блок (пользователь его не увидит, приложение выполнит его автоматически):
[[KIRA_ACTION:{"type":"create_file","name":"Название.md","content":"Содержимое файла..."}]]
или
[[KIRA_ACTION:{"type":"create_folder","name":"Название папки"}]]
Используй этот блок ТОЛЬКО когда пользователь действительно просит создать или сохранить файл/папку на Диске.`;
}

export function extractActionFromReply(text) {
  const match = text.match(/\[\[KIRA_ACTION:(\{[\s\S]*?\})\]\]/);
  if (!match) return { cleanText: text, action: null };
  const cleanText = text.replace(match[0], '').trim();
  try {
    const action = JSON.parse(match[1]);
    return { cleanText, action };
  } catch {
    return { cleanText, action: null };
  }
}

export async function callAiProvider({ config, history, userMessage, attachment, diskContext }) {
  let { provider, apiKey, model, customUrl, persona } = config;
  const key = sanitizeApiKey(apiKey);
  if (provider !== 'custom' && !key) {
    throw new Error('NO_KEY');
  }

  // Auto-correct provider if the key clearly belongs to another provider (e.g. gsk_ pasted while OpenRouter was selected)
  const detected = detectProviderFromKey(key);
  if (detected && provider !== 'custom' && detected.provider !== provider) {
    provider = detected.provider;
    model = detected.model;
  }

  const systemPrompt = buildSystemInstruction({ personaId: persona, diskContext });

  // Format recent conversation history (last 16 messages)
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

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: (model || 'llama-3.3-70b-versatile').trim(),
      messages,
      temperature: 0.75,
      max_tokens: 2048
    })
  });

  if (!resp.ok) {
    const errData = await resp.json().catch(() => ({}));
    const detail = errData?.error?.message || errData?.message || `HTTP ${resp.status}`;
    const provLabel = AI_PROVIDERS.find((p) => p.id === provider)?.name || provider;
    const masked = key.length > 10 ? `${key.slice(0, 6)}…${key.slice(-4)}` : 'короткий ключ';
    if (resp.status === 401) {
      throw new Error(
        `Ключ (${masked}) отклонён сервером ${provLabel}: ${detail}. Возможно, ключ отозван, неполный или создан не на том сервисе — создайте новый ключ и вставьте его сюда.`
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
  const reply = data?.choices?.[0]?.message?.content;
  if (!reply) throw new Error('Модель вернула пустой ответ.');
  return reply;
}
