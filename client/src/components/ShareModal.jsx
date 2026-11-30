import React, { useState } from 'react';
import { X, Link2, Copy, Check, Lock, Calendar, Trash2, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { formatDate } from '../utils/format';

export function ShareModal({ item, onClose, onUpdated }) {
  const [password, setPassword] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  if (!item) return null;

  const shareUrl = item.share ? `${window.location.origin}/s/${item.share.token}` : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleCreateOrUpdate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.createShare(item.id, {
        password: password.trim() || null,
        keepPassword: !password.trim() && item.share?.hasPassword,
        expiresInDays: expiresInDays ? Number(expiresInDays) : null
      });
      setPassword('');
      onUpdated(res.item);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.revokeShare(item.id);
      onUpdated(res.item);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">Поделиться</h2>
              <p className="text-xs text-zinc-500 truncate">{item.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          {item.share ? (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                Публичная ссылка активна
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 text-xs font-mono px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 outline-none"
                />
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-semibold transition shrink-0"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Скопировано' : 'Копировать'}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>
                  Скачиваний: <strong className="text-zinc-800 dark:text-zinc-200">{item.share.downloads || 0}</strong>
                  {item.share.hasPassword && ' · Защищено паролем'}
                  {item.share.expiresAt && ` · До ${formatDate(item.share.expiresAt)}`}
                </span>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Открыть <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Создайте публичную ссылку, чтобы отправить {item.type === 'folder' ? 'эту папку' : 'этот файл'} друзьям или открыть его на другом устройстве без входа в аккаунт.
            </p>
          )}

          <form onSubmit={handleCreateOrUpdate} className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                <Lock className="w-3.5 h-3.5" />
                {item.share?.hasPassword ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль на ссылку (необязательно)'}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Без пароля"
                className="w-full px-3.5 py-2 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Срок действия
              </label>
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              >
                <option value="">Бессрочно</option>
                <option value="1">1 день</option>
                <option value="7">7 дней</option>
                <option value="30">30 дней</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 px-4 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition disabled:opacity-60"
              >
                {item.share ? 'Обновить параметры' : 'Создать ссылку'}
              </button>
              {item.share && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRevoke}
                  className="inline-flex items-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/50 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 text-sm font-medium transition"
                  title="Закрыть доступ"
                >
                  <Trash2 className="w-4 h-4" />
                  Удалить
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
