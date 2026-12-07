import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  CreditCard,
  StickyNote,
  Plus,
  Copy,
  Check,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Search
} from 'lucide-react';
import {
  getVaultPasswords,
  addVaultPassword,
  deleteVaultPassword,
  generateStrongPassword
} from '../utils/organizerStore';

export function PasswordVault({ decoyMode = false }) {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [revealed, setRevealed] = useState({});
  const [copiedKey, setCopiedKey] = useState('');

  const [kind, setKind] = useState('login');
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!decoyMode) setItems(getVaultPasswords());
  }, [decoyMode]);

  if (decoyMode) {
    return (
      <div className="py-16 text-center text-zinc-500">
        <KeyRound className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <div className="font-semibold text-sm text-zinc-700 dark:text-zinc-300">Хранилище паролей пусто</div>
        <p className="text-xs mt-1">Добавьте первую запись для хранения логинов и карт.</p>
      </div>
    );
  }

  const handleAdd = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    addVaultPassword({ title, kind, username, password, url, note });
    setItems(getVaultPasswords());
    setTitle('');
    setUsername('');
    setPassword('');
    setUrl('');
    setNote('');
    setAdding(false);
  };

  const copyVal = async (keyId, val) => {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(keyId);
      setTimeout(() => setCopiedKey(''), 1500);
    } catch {}
  };

  const filtered = items.filter((it) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      it.title.toLowerCase().includes(q) ||
      (it.username || '').toLowerCase().includes(q) ||
      (it.url || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">Пароли и данные карт хранятся в браузере без шифрования. PIN скрывает интерфейс, но не защищает данные от доступа к устройству или браузеру.</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по сайту, названию или логину..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-transparent focus:border-amber-400 outline-none"
          />
        </div>
        <button
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
        >
          <Plus className="w-4 h-4" /> Добавить запись
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 space-y-3"
        >
          <div className="flex gap-1.5">
            {[
              { id: 'login', label: 'Логин и пароль', icon: KeyRound },
              { id: 'card', label: 'Банковская карта', icon: CreditCard },
              { id: 'note', label: 'Секретная заметка', icon: StickyNote }
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setKind(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    kind === t.id
                      ? 'bg-yd-yellow text-zinc-900'
                      : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {t.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === 'card' ? 'Название (напр. Карта Тинькофф)' : 'Название сервиса (напр. Почта)'}
              className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
            />
            {kind !== 'note' && (
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={kind === 'card' ? 'Номер карты' : 'Логин / Email / Телефон'}
                className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
            )}
          </div>

          {kind !== 'note' && (
            <div className="flex gap-2">
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={kind === 'card' ? 'Срок действия / CVV / PIN' : 'Пароль'}
                className="flex-1 px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
              {kind === 'login' && (
                <button
                  type="button"
                  onClick={() => setPassword(generateStrongPassword(16))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-700 text-white text-xs font-semibold"
                  title="Сгенерировать надёжный пароль"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Сгенерировать
                </button>
              )}
            </div>
          )}

          {kind === 'login' && (
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Сайт (необязательно)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
          )}

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Комментарий / секретная информация..."
            className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none resize-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-3 py-1.5 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-xs font-medium"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
            >
              Сохранить в Сейф
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-zinc-500">
          <KeyRound className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <div className="text-sm font-semibold">Записей пока нет</div>
          <p className="text-xs mt-1">Храните здесь пароли, данные карт и секретные заметки — всё попадает в бэкап .kiravault.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((it) => {
            const isShown = Boolean(revealed[it.id]);
            const Icon = it.kind === 'card' ? CreditCard : it.kind === 'note' ? StickyNote : KeyRound;
            return (
              <div
                key={it.id}
                className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{it.title}</div>
                      {it.url && <div className="text-[11px] text-zinc-400 truncate">{it.url}</div>}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      deleteVaultPassword(it.id);
                      setItems(getVaultPasswords());
                    }}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {it.username && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs">
                    <span className="truncate font-mono">{it.username}</span>
                    <button
                      onClick={() => copyVal(`${it.id}-u`, it.username)}
                      className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white shrink-0"
                    >
                      {copiedKey === `${it.id}-u` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}

                {it.password && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs">
                    <span className="truncate font-mono">{isShown ? it.password : '••••••••••••'}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setRevealed((r) => ({ ...r, [it.id]: !r[it.id] }))}
                        className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      >
                        {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => copyVal(`${it.id}-p`, it.password)}
                        className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      >
                        {copiedKey === `${it.id}-p` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {it.note && (
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 whitespace-pre-wrap bg-zinc-50 dark:bg-zinc-900/60 p-2.5 rounded-xl">
                    {it.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
