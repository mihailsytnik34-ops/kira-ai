import React, { useState, useEffect } from 'react';
import { ShieldCheck, Plus, Copy, Check, Trash2 } from 'lucide-react';
import { getTotpAccounts, addTotpAccount, deleteTotpAccount } from '../utils/organizerStore';
import { generateTotpCode, parseOtpAuthUri } from '../utils/totp';

export function TotpVault({ decoyMode = false }) {
  const [accounts, setAccounts] = useState([]);
  const [codes, setCodes] = useState({});
  const [remaining, setRemaining] = useState(30);
  const [adding, setAdding] = useState(false);
  const [issuer, setIssuer] = useState('');
  const [account, setAccount] = useState('');
  const [secret, setSecret] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!decoyMode) setAccounts(getTotpAccounts());
  }, [decoyMode]);

  useEffect(() => {
    if (decoyMode) return;
    let active = true;
    const tick = async () => {
      const list = getTotpAccounts();
      const map = {};
      let rem = 30 - (Math.floor(Date.now() / 1000) % 30);
      for (const acc of list) {
        try {
          const res = await generateTotpCode(acc.secret);
          map[acc.id] = res.code;
          rem = res.remaining;
        } catch {
          map[acc.id] = '------';
        }
      }
      if (active) {
        setCodes(map);
        setRemaining(rem);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [decoyMode, accounts.length]);

  if (decoyMode) {
    return (
      <div className="py-16 text-center text-zinc-500">
        <ShieldCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <div className="font-semibold text-sm">2FA-кодов пока нет</div>
        <p className="text-xs mt-1">Добавьте секретный ключ TOTP для генерации кодов входа.</p>
      </div>
    );
  }

  const handleAdd = (e) => {
    e.preventDefault();
    let parsed;
    try { parsed = parseOtpAuthUri(secret); } catch (err) { setError(err.message); return; }
    setError('');
    addTotpAccount({
      issuer: issuer.trim() || parsed.issuer || 'Сервис',
      account: account.trim() || parsed.account || '',
      secret: parsed.secret
    });
    setAccounts(getTotpAccounts());
    setIssuer('');
    setAccount('');
    setSecret('');
    setAdding(false);
  };

  return (
    <div className="space-y-4">
      <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">Секреты 2FA хранятся в браузере без шифрования. PIN скрывает интерфейс, но не защищает данные от доступа к устройству или браузеру.</p>
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-zinc-500">
          Встроенный 2FA-аутентификатор (как Google Authenticator) · Обновление через <b className="text-yd-yellow">{remaining}с</b>
        </div>
        <button
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold"
        >
          <Plus className="w-4 h-4" /> Добавить 2FA
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              placeholder="Сервис (напр. GitHub, Telegram, Google)"
              className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
            <input
              type="text"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder="Аккаунт / email (необязательно)"
              className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
          </div>
          <input
            type="text"
            required
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="Секретный Base32 ключ (напр. JBSWY3DPEHPK3PXP) или otpauth://..."
            className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none"
          />
          {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdding(false)} className="px-3 py-1.5 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-xs">
              Отмена
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">
              Сохранить в Сейф
            </button>
          </div>
        </form>
      )}

      {accounts.length === 0 ? (
        <div className="py-12 text-center text-zinc-500">
          <ShieldCheck className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <div className="text-sm font-semibold">Нет добавленных 2FA-кодов</div>
          <p className="text-xs mt-1">Все коды работают локально офлайн и сохраняются в зашифрованный бэкап .kiravault.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {accounts.map((acc) => {
            const raw = codes[acc.id] || '------';
            const pretty = `${raw.slice(0, 3)} ${raw.slice(3)}`;
            const pct = (remaining / 30) * 100;
            return (
              <div
                key={acc.id}
                className="p-4 rounded-2xl bg-white dark:bg-yd-darkCard border border-zinc-200 dark:border-zinc-800 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{acc.issuer}</div>
                    {acc.account && <div className="text-[11px] text-zinc-400 truncate">{acc.account}</div>}
                  </div>
                  <button
                    onClick={() => {
                      deleteTotpAccount(acc.id);
                      setAccounts(getTotpAccounts());
                    }}
                    className="p-1 text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="text-2xl font-mono font-black tracking-widest text-yd-yellow">{pretty}</div>
                  <button
                    onClick={async () => {
                      await navigator.clipboard?.writeText(raw).catch(() => {});
                      setCopiedId(acc.id);
                      setTimeout(() => setCopiedId(''), 1400);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold"
                  >
                    {copiedId === acc.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === acc.id ? 'Скопировано' : 'Копировать'}
                  </button>
                </div>

                <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-yd-yellow transition-all duration-1000"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
