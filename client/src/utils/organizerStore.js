// Unified local store for Kira AI Memory, Organizer (Tasks, Finances, Habits, Bookmarks),
// Vault Password Manager, and Vault Decoy PIN. All included in next-gen .kiravault backups!

const KEYS = {
  memory: 'kira_ai_memory_v1',
  tasks: 'kira_org_tasks_v1',
  expenses: 'kira_org_expenses_v1',
  habits: 'kira_org_habits_v1',
  bookmarks: 'kira_org_bookmarks_v1',
  passwords: 'kira_vault_passwords_v1',
  decoyPin: 'kira_vault_decoy_pin_v1',
  chats: 'kira_ai_chats_v1',
  accent: 'kira_accent_theme'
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

// ==================== 2. Tasks / Planner ====================
export function getTasks() {
  return readJson(KEYS.tasks, []);
}

export function addTask({ title, dueDate = '', priority = 'normal', notes = '' }) {
  const clean = String(title || '').trim();
  if (!clean) return null;
  const item = {
    id: uid('task'),
    title: clean,
    dueDate: dueDate || '',
    priority: ['high', 'normal', 'low'].includes(priority) ? priority : 'normal',
    notes: notes || '',
    done: false,
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.tasks, [item, ...getTasks()]);
  return item;
}

export function toggleTask(id) {
  const next = getTasks().map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  writeJson(KEYS.tasks, next);
  return next;
}

export function deleteTask(id) {
  const next = getTasks().filter((t) => t.id !== id);
  writeJson(KEYS.tasks, next);
  return next;
}

// ==================== 3. Finances / Expenses ====================
export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Продукты', color: '#10B981' },
  { id: 'transport', label: 'Транспорт', color: '#3B82F6' },
  { id: 'home', label: 'Дом и связь', color: '#F59E0B' },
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

// ==================== 4. Habits Tracker ====================
export function getHabits() {
  return readJson(KEYS.habits, []);
}

export function addHabit({ name, emoji = '🔥' }) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const item = {
    id: uid('hab'),
    name: clean,
    emoji: emoji || '🔥',
    dates: [], // YYYY-MM-DD strings
    createdAt: new Date().toISOString()
  };
  writeJson(KEYS.habits, [...getHabits(), item]);
  return item;
}

export function toggleHabitDate(id, dateStr) {
  const day = dateStr || new Date().toISOString().slice(0, 10);
  const next = getHabits().map((h) => {
    if (h.id !== id) return h;
    const exists = (h.dates || []).includes(day);
    return {
      ...h,
      dates: exists ? h.dates.filter((d) => d !== day) : [...(h.dates || []), day]
    };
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
  const todayKey = cur.toISOString().slice(0, 10);
  if (!set.has(todayKey)) {
    cur.setDate(cur.getDate() - 1);
  }
  while (set.has(cur.toISOString().slice(0, 10))) {
    streak += 1;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

// ==================== 5. Personal Bookmarks ====================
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

// ==================== 6. Vault Password & Card Manager ====================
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
  for (let i = 0; i < length; i++) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

// ==================== 7. Vault Decoy PIN ("Ложный PIN") ====================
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

// ==================== 8. Next-Gen .kiravault Full State Export / Import ====================
export function exportExtraAppState() {
  return {
    version: 2,
    memory: getKiraMemory(),
    tasks: getTasks(),
    expenses: getExpenses(),
    habits: getHabits(),
    bookmarks: getBookmarks(),
    passwords: getVaultPasswords(),
    decoyPin: readJson(KEYS.decoyPin, null),
    chats: readJson(KEYS.chats, []),
    accent: localStorage.getItem(KEYS.accent) || 'classic'
  };
}

export function importExtraAppState(extra) {
  if (!extra || typeof extra !== 'object') return;
  if (Array.isArray(extra.memory)) writeJson(KEYS.memory, extra.memory);
  if (Array.isArray(extra.tasks)) writeJson(KEYS.tasks, extra.tasks);
  if (Array.isArray(extra.expenses)) writeJson(KEYS.expenses, extra.expenses);
  if (Array.isArray(extra.habits)) writeJson(KEYS.habits, extra.habits);
  if (Array.isArray(extra.bookmarks)) writeJson(KEYS.bookmarks, extra.bookmarks);
  if (Array.isArray(extra.passwords)) writeJson(KEYS.passwords, extra.passwords);
  if (extra.decoyPin) writeJson(KEYS.decoyPin, extra.decoyPin);
  if (Array.isArray(extra.chats)) writeJson(KEYS.chats, extra.chats);
  if (extra.accent) localStorage.setItem(KEYS.accent, extra.accent);
}
