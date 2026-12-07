// Unified local store for Kira AI Memory, Custom Agents, Organizer (Tasks/Kanban, Finances,
// Subscriptions, Habits, Health, Mood Diary, Flashcards, Collections, Snippets, Bookmarks),
// Vault Password Manager, 2FA TOTP, Decoy PIN, File Versions, TTLs, Signature, Playlists.
// All included in next-gen .kiravault v2 encrypted backups!

const KEYS = {
  memory: 'kira_ai_memory_v1',
  agents: 'kira_ai_agents_v1',
  tasks: 'kira_org_tasks_v1',
  expenses: 'kira_org_expenses_v1',
  subscriptions: 'kira_org_subscriptions_v1',
  habits: 'kira_org_habits_v1',
  health: 'kira_org_health_v1',
  moods: 'kira_org_moods_v1',
  flashcards: 'kira_org_flashcards_v1',
  collections: 'kira_org_collections_v1',
  snippets: 'kira_org_snippets_v1',
  bookmarks: 'kira_org_bookmarks_v1',
  passwords: 'kira_vault_passwords_v1',
  totp: 'kira_vault_totp_v1',
  decoyPin: 'kira_vault_decoy_pin_v1',
  versions: 'kira_file_versions_v1',
  ttls: 'kira_file_ttls_v1',
  signature: 'kira_user_signature_v1',
  playlists: 'kira_music_playlists_v1',
  chats: 'kira_ai_chats_v1',
  accent: 'kira_accent_theme_v2',
  style: 'kira_visual_style_v1'
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('kira-organizer-updated', { detail: { key } }));
  } catch {}
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ==================== 1. Kira AI Long-Term Memory ====================
export function getKiraMemory() {
  return readJson(KEYS.memory, []);
}

export function addKiraMemory(fact) {
  const clean = String(fact || '').trim();
  if (!clean) return getKiraMemory();
  const list = getKiraMemory();
  if (list.some((m) => m.text.toLowerCase() === clean.toLowerCase())) return list;
  const next = [{ id: uid('mem'), text: clean, createdAt: new Date().toISOString() }, ...list].slice(0, 80);
  writeJson(KEYS.memory, next);
  return next;
}

export function removeKiraMemory(id) {
  const next = getKiraMemory().filter((m) => m.id !== id);
  writeJson(KEYS.memory, next);
  return next;
}

export function clearKiraMemory() {
  writeJson(KEYS.memory, []);
  return [];
}

// ==================== 2. Custom AI Agents ====================
export function getCustomAgents() {
  return readJson(KEYS.agents, []);
}

export function addCustomAgent({ name, emoji = '🤖', prompt }) {
  if (!String(name || '').trim() || !String(prompt || '').trim()) return null;
  const item = {
    id: uid('agent'),
    label: `${emoji || '🤖'} ${String(name).trim()}`,
    name: String(name).trim(),
    emoji: emoji || '🤖',
    prompt: String(prompt).trim(),
    custom: true
  };
  writeJson(KEYS.agents, [item, ...getCustomAgents()]);
  return item;
}

export function deleteCustomAgent(id) {
  const next = getCustomAgents().filter((a) => a.id !== id);
  writeJson(KEYS.agents, next);
  return next;
}

// ==================== 3. Tasks / Kanban Planner ====================
export function getTasks() {
  return readJson(KEYS.tasks, []).map((t) => ({
    ...t,
    status: t.status || (t.done ? 'done' : 'todo')
  }));
}

export function addTask({ title, dueDate = '', priority = 'normal', notes = '', status = 'todo' }) {
  const clean = String(title || '').trim();
  if (!clean) return null;
  const item = {
    id: uid('task'),
    title: clean,
    dueDate: dueDate || '',
    priority: ['high', 'normal', 'low'].includes(priority) ? priority : 'normal',
    notes: notes || '',
    status: ['todo', 'doing', 'done'].includes(status) ? status : 'todo',
    done: status === 'done',
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.tasks, [item, ...getTasks()]);
  return item;
}

export function toggleTask(id) {
  const next = getTasks().map((t) => {
    if (t.id !== id) return t;
    const done = !t.done;
    return { ...t, done, status: done ? 'done' : 'todo' };
  });
  writeJson(KEYS.tasks, next);
  return next;
}

export function setTaskStatus(id, status) {
  const next = getTasks().map((t) =>
    t.id === id ? { ...t, status, done: status === 'done' } : t
  );
  writeJson(KEYS.tasks, next);
  return next;
}

export function deleteTask(id) {
  const next = getTasks().filter((t) => t.id !== id);
  writeJson(KEYS.tasks, next);
  return next;
}

// ==================== 4. Finances / Expenses & Subscriptions ====================
export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Продукты', color: '#10B981' },
  { id: 'transport', label: 'Транспорт', color: '#3B82F6' },
  { id: 'home', label: 'Дом и связь', color: '#FF6B00' },
  { id: 'fun', label: 'Развлечения', color: '#EC4899' },
  { id: 'health', label: 'Здоровье', color: '#EF4444' },
  { id: 'shopping', label: 'Покупки', color: '#8B5CF6' },
  { id: 'income', label: 'Доход', color: '#22C55E' },
  { id: 'other', label: 'Другое', color: '#64748B' }
];

export function getExpenses() {
  return readJson(KEYS.expenses, []);
}

export function addExpense({ amount, category = 'other', title = '', type = 'expense', date = '' }) {
  const num = Number(String(amount).replace(',', '.').replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return null;
  const item = {
    id: uid('exp'),
    amount: Math.round(num * 100) / 100,
    category: EXPENSE_CATEGORIES.some((c) => c.id === category) ? category : type === 'income' ? 'income' : 'other',
    title: String(title || '').trim() || (type === 'income' ? 'Поступление' : 'Трата'),
    type: type === 'income' ? 'income' : 'expense',
    date: date || new Date().toISOString().slice(0, 10),
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.expenses, [item, ...getExpenses()]);
  return item;
}

export function deleteExpense(id) {
  const next = getExpenses().filter((e) => e.id !== id);
  writeJson(KEYS.expenses, next);
  return next;
}

export function getSubscriptions() {
  return readJson(KEYS.subscriptions, []);
}

export function addSubscription({ name, amount, cycle = 'monthly', nextDate = '' }) {
  const num = Number(String(amount).replace(',', '.'));
  if (!String(name || '').trim() || !Number.isFinite(num) || num <= 0) return null;
  const item = {
    id: uid('sub'),
    name: String(name).trim(),
    amount: num,
    cycle: cycle === 'yearly' ? 'yearly' : 'monthly',
    nextDate: nextDate || new Date().toISOString().slice(0, 10)
  };
  writeJson(KEYS.subscriptions, [item, ...getSubscriptions()]);
  return item;
}

export function deleteSubscription(id) {
  const next = getSubscriptions().filter((s) => s.id !== id);
  writeJson(KEYS.subscriptions, next);
  return next;
}

// ==================== 5. Habits & Health Tracker ====================
export function getHabits() {
  return readJson(KEYS.habits, []);
}

export function addHabit({ name, emoji = '🔥' }) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const item = { id: uid('hab'), name: clean, emoji: emoji || '🔥', dates: [], createdAt: new Date().toISOString() };
  writeJson(KEYS.habits, [...getHabits(), item]);
  return item;
}

export function toggleHabitDate(id, dateStr) {
  const day = dateStr || new Date().toISOString().slice(0, 10);
  const next = getHabits().map((h) => {
    if (h.id !== id) return h;
    const exists = (h.dates || []).includes(day);
    return { ...h, dates: exists ? h.dates.filter((d) => d !== day) : [...(h.dates || []), day] };
  });
  writeJson(KEYS.habits, next);
  return next;
}

export function deleteHabit(id) {
  const next = getHabits().filter((h) => h.id !== id);
  writeJson(KEYS.habits, next);
  return next;
}

export function calcHabitStreak(dates = []) {
  const set = new Set(dates);
  let streak = 0;
  const cur = new Date();
  if (!set.has(cur.toISOString().slice(0, 10))) cur.setDate(cur.getDate() - 1);
  while (set.has(cur.toISOString().slice(0, 10))) {
    streak += 1;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

export function getHealthLogs() {
  return readJson(KEYS.health, {});
}

export function updateTodayHealth(patch) {
  const day = new Date().toISOString().slice(0, 10);
  const all = getHealthLogs();
  const prev = all[day] || { water: 0, sleep: '', weight: '' };
  const next = { ...all, [day]: { ...prev, ...patch } };
  writeJson(KEYS.health, next);
  return next;
}

// ==================== 6. Mood Diary ====================
export function getMoods() {
  return readJson(KEYS.moods, []);
}

export function addMoodEntry({ score = 4, note = '', kiraReply = '' }) {
  const item = {
    id: uid('mood'),
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    score: Math.min(5, Math.max(1, Number(score) || 4)),
    note: String(note || '').trim(),
    kiraReply: String(kiraReply || '').trim()
  };
  writeJson(KEYS.moods, [item, ...getMoods()].slice(0, 120));
  return item;
}

export function updateMoodReply(id, kiraReply) {
  const next = getMoods().map((m) => (m.id === id ? { ...m, kiraReply } : m));
  writeJson(KEYS.moods, next);
  return next;
}

export function deleteMoodEntry(id) {
  const next = getMoods().filter((m) => m.id !== id);
  writeJson(KEYS.moods, next);
  return next;
}

// ==================== 7. AI Flashcards (Anki) ====================
export function getFlashcardDecks() {
  return readJson(KEYS.flashcards, []);
}

export function addFlashcardDeck({ title, cards = [] }) {
  const item = {
    id: uid('deck'),
    title: String(title || 'Новая колода').trim(),
    cards: cards.map((c) => ({
      id: uid('card'),
      front: String(c.front || '').trim(),
      back: String(c.back || '').trim(),
      known: false
    })).filter((c) => c.front && c.back),
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.flashcards, [item, ...getFlashcardDecks()]);
  return item;
}

export function updateFlashcardDeck(deckId, updater) {
  const next = getFlashcardDecks().map((d) => (d.id === deckId ? updater(d) : d));
  writeJson(KEYS.flashcards, next);
  return next;
}

export function deleteFlashcardDeck(deckId) {
  const next = getFlashcardDecks().filter((d) => d.id !== deckId);
  writeJson(KEYS.flashcards, next);
  return next;
}

// ==================== 8. Collections (Movies/Books/Games/Wishlist) & Snippets ====================
export function getCollections() {
  return readJson(KEYS.collections, []);
}

export function addCollectionItem({ title, kind = 'movie', status = 'want', rating = 0, note = '' }) {
  if (!String(title || '').trim()) return null;
  const item = {
    id: uid('col'),
    title: String(title).trim(),
    kind, // movie | book | game | wish
    status, // want | doing | done
    rating: Number(rating) || 0,
    note: String(note || '').trim(),
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.collections, [item, ...getCollections()]);
  return item;
}

export function updateCollectionItem(id, patch) {
  const next = getCollections().map((c) => (c.id === id ? { ...c, ...patch } : c));
  writeJson(KEYS.collections, next);
  return next;
}

export function deleteCollectionItem(id) {
  const next = getCollections().filter((c) => c.id !== id);
  writeJson(KEYS.collections, next);
  return next;
}

export function getSnippets() {
  return readJson(KEYS.snippets, []);
}

export function addSnippet({ title, content, tag = 'Шаблон' }) {
  if (!String(title || '').trim() || !String(content || '').trim()) return null;
  const item = {
    id: uid('snip'),
    title: String(title).trim(),
    content: String(content),
    tag: String(tag || 'Шаблон').trim()
  };
  writeJson(KEYS.snippets, [item, ...getSnippets()]);
  return item;
}

export function deleteSnippet(id) {
  const next = getSnippets().filter((s) => s.id !== id);
  writeJson(KEYS.snippets, next);
  return next;
}

// ==================== 9. Personal Bookmarks ====================
export function getBookmarks() {
  return readJson(KEYS.bookmarks, []);
}

export function addBookmark({ title, url, tag = 'Полезное' }) {
  let cleanUrl = String(url || '').trim();
  if (!cleanUrl) return null;
  if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = `https://${cleanUrl}`;
  const item = {
    id: uid('bm'),
    title: String(title || '').trim() || cleanUrl.replace(/^https?:\/\//i, '').split('/')[0],
    url: cleanUrl,
    tag: String(tag || 'Полезное').trim(),
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.bookmarks, [item, ...getBookmarks()]);
  return item;
}

export function deleteBookmark(id) {
  const next = getBookmarks().filter((b) => b.id !== id);
  writeJson(KEYS.bookmarks, next);
  return next;
}

// ==================== 10. Vault Password Manager & 2FA TOTP ====================
export function getVaultPasswords() {
  return readJson(KEYS.passwords, []);
}

export function addVaultPassword({ title, kind = 'login', username = '', password = '', url = '', note = '' }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return null;
  const item = {
    id: uid('pwd'),
    title: cleanTitle,
    kind: ['login', 'card', 'note'].includes(kind) ? kind : 'login',
    username: String(username || '').trim(),
    password: String(password || ''),
    url: String(url || '').trim(),
    note: String(note || '').trim(),
    updatedAt: new Date().toISOString()
  };
  writeJson(KEYS.passwords, [item, ...getVaultPasswords()]);
  return item;
}

export function deleteVaultPassword(id) {
  const next = getVaultPasswords().filter((p) => p.id !== id);
  writeJson(KEYS.passwords, next);
  return next;
}

export function generateStrongPassword(length = 16) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_';
  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < length; i++) out += chars[arr[i] % chars.length];
  return out;
}

export function getTotpAccounts() {
  return readJson(KEYS.totp, []);
}

export function addTotpAccount({ issuer, account = '', secret }) {
  const cleanSecret = String(secret || '').replace(/\s+/g, '').toUpperCase();
  if (!cleanSecret) return null;
  const item = {
    id: uid('totp'),
    issuer: String(issuer || 'Сервис').trim(),
    account: String(account || '').trim(),
    secret: cleanSecret
  };
  writeJson(KEYS.totp, [item, ...getTotpAccounts()]);
  return item;
}

export function deleteTotpAccount(id) {
  const next = getTotpAccounts().filter((t) => t.id !== id);
  writeJson(KEYS.totp, next);
  return next;
}

// ==================== 11. Vault Decoy PIN ====================
async function hashPinSimple(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hasDecoyPin() {
  return Boolean(readJson(KEYS.decoyPin, null)?.hash);
}

export async function setDecoyPin(pin) {
  const clean = String(pin || '').trim();
  if (!clean) {
    localStorage.removeItem(KEYS.decoyPin);
    return false;
  }
  const salt = uid('decoy');
  const hash = await hashPinSimple(clean, salt);
  writeJson(KEYS.decoyPin, { salt, hash });
  return true;
}

export async function verifyDecoyPin(pin) {
  const stored = readJson(KEYS.decoyPin, null);
  if (!stored?.hash || !stored?.salt) return false;
  const candidate = await hashPinSimple(String(pin || '').trim(), stored.salt);
  return candidate === stored.hash;
}

// ==================== 12. File Version History (Time Machine) & TTL & Signature & Playlists ====================
export function getFileVersions(fileId) {
  const all = readJson(KEYS.versions, {});
  return Array.isArray(all[fileId]) ? all[fileId] : [];
}

export function pushFileVersion(fileId, content, note = '') {
  if (!fileId || String(content || '').length > 60000) return;
  const all = readJson(KEYS.versions, {});
  const list = Array.isArray(all[fileId]) ? all[fileId] : [];
  if (list[0]?.content === content) return;
  all[fileId] = [
    { id: uid('ver'), savedAt: Date.now(), content: String(content || ''), note },
    ...list
  ].slice(0, 10);
  writeJson(KEYS.versions, all);
}

export function getFileTTLs() {
  return readJson(KEYS.ttls, {});
}

export function getFileExpiry(fileId) {
  const all = getFileTTLs();
  return all[fileId] || 0;
}

export function setFileTTL(fileId, hoursFromNow) {
  const all = getFileTTLs();
  if (!hoursFromNow) {
    delete all[fileId];
  } else {
    all[fileId] = Date.now() + hoursFromNow * 3600 * 1000;
  }
  writeJson(KEYS.ttls, all);
  return all;
}

export const setFileExpiry = setFileTTL;

export function getExpiredFileIds() {
  const all = getFileTTLs();
  const now = Date.now();
  return Object.entries(all)
    .filter(([, exp]) => exp > 0 && exp <= now)
    .map(([id]) => id);
}

export function clearExpiredIds(ids) {
  const all = getFileTTLs();
  for (const id of ids || []) delete all[id];
  writeJson(KEYS.ttls, all);
}

export function getSavedSignature() {
  return localStorage.getItem(KEYS.signature) || '';
}

export function saveUserSignature(dataUrl) {
  if (!dataUrl) localStorage.removeItem(KEYS.signature);
  else localStorage.setItem(KEYS.signature, dataUrl);
}

export const saveSignatureDataUrl = saveUserSignature;

export function getMusicPlaylists() {
  return readJson(KEYS.playlists, []);
}

export const getPlaylists = getMusicPlaylists;

export function saveMusicPlaylists(list) {
  writeJson(KEYS.playlists, list);
}

export function createPlaylist(name) {
  const pl = { id: uid('pl'), name: String(name || 'Плейлист').trim(), trackIds: [] };
  const next = [pl, ...getMusicPlaylists()];
  saveMusicPlaylists(next);
  return pl;
}

export function toggleTrackInPlaylist(plId, trackId) {
  const next = getMusicPlaylists().map((p) => {
    if (p.id !== plId) return p;
    const has = (p.trackIds || []).includes(trackId);
    return {
      ...p,
      trackIds: has ? p.trackIds.filter((id) => id !== trackId) : [...(p.trackIds || []), trackId]
    };
  });
  saveMusicPlaylists(next);
  return next;
}

// ==================== 13. Next-Gen .kiravault v2 Full State Export / Import ====================
export function exportExtraAppState() {
  return {
    version: 3,
    memory: getKiraMemory(),
    agents: getCustomAgents(),
    tasks: getTasks(),
    expenses: getExpenses(),
    subscriptions: getSubscriptions(),
    habits: getHabits(),
    health: getHealthLogs(),
    moods: getMoods(),
    flashcards: getFlashcardDecks(),
    collections: getCollections(),
    snippets: getSnippets(),
    bookmarks: getBookmarks(),
    passwords: getVaultPasswords(),
    totp: getTotpAccounts(),
    decoyPin: readJson(KEYS.decoyPin, null),
    versions: readJson(KEYS.versions, {}),
    ttls: getFileTTLs(),
    signature: getSavedSignature(),
    playlists: getMusicPlaylists(),
    chats: readJson(KEYS.chats, []),
    accent: localStorage.getItem(KEYS.accent) || 'kira-orange',
    style: localStorage.getItem(KEYS.style) || 'carbon'
  };
}

export function importExtraAppState(extra) {
  if (!extra || typeof extra !== 'object') return;
  if (Array.isArray(extra.memory)) writeJson(KEYS.memory, extra.memory);
  if (Array.isArray(extra.agents)) writeJson(KEYS.agents, extra.agents);
  if (Array.isArray(extra.tasks)) writeJson(KEYS.tasks, extra.tasks);
  if (Array.isArray(extra.expenses)) writeJson(KEYS.expenses, extra.expenses);
  if (Array.isArray(extra.subscriptions)) writeJson(KEYS.subscriptions, extra.subscriptions);
  if (Array.isArray(extra.habits)) writeJson(KEYS.habits, extra.habits);
  if (extra.health && typeof extra.health === 'object') writeJson(KEYS.health, extra.health);
  if (Array.isArray(extra.moods)) writeJson(KEYS.moods, extra.moods);
  if (Array.isArray(extra.flashcards)) writeJson(KEYS.flashcards, extra.flashcards);
  if (Array.isArray(extra.collections)) writeJson(KEYS.collections, extra.collections);
  if (Array.isArray(extra.snippets)) writeJson(KEYS.snippets, extra.snippets);
  if (Array.isArray(extra.bookmarks)) writeJson(KEYS.bookmarks, extra.bookmarks);
  if (Array.isArray(extra.passwords)) writeJson(KEYS.passwords, extra.passwords);
  if (Array.isArray(extra.totp)) writeJson(KEYS.totp, extra.totp);
  if (extra.decoyPin) writeJson(KEYS.decoyPin, extra.decoyPin);
  if (extra.versions) writeJson(KEYS.versions, extra.versions);
  if (extra.ttls) writeJson(KEYS.ttls, extra.ttls);
  if (extra.signature) saveUserSignature(extra.signature);
  if (Array.isArray(extra.playlists)) writeJson(KEYS.playlists, extra.playlists);
  if (Array.isArray(extra.chats)) writeJson(KEYS.chats, extra.chats);
  if (extra.accent) localStorage.setItem(KEYS.accent, extra.accent);
  if (extra.style) localStorage.setItem(KEYS.style, extra.style);
}
