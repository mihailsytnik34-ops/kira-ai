import React, { useState, useEffect } from 'react';
import { Shield, Lock, Fingerprint, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { isBiometricsSupported, isBiometricsRegistered, verifyBiometrics } from '../utils/biometrics';
import { verifyDecoyPin } from '../utils/organizerStore';

export function VaultGate({ hasVaultPin, onUnlocked, onPinCreated }) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [canUseBio, setCanUseBio] = useState(false);

  useEffect(() => {
    isBiometricsSupported().then((ok) => {
      setCanUseBio(ok && isBiometricsRegistered());
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!hasVaultPin) {
        if (pin.trim().length < 4) throw new Error('PIN-код должен содержать минимум 4 символа');
        if (pin !== confirmPin) throw new Error('PIN-коды не совпадают');
        const res = await api.setupVaultPin(pin);
        onPinCreated(res.settings);
        onUnlocked({ decoy: false });
      } else {
        try {
          await api.verifyVaultPin(pin);
          onUnlocked({ decoy: false });
        } catch (realErr) {
          const isDecoy = await verifyDecoyPin(pin);
          if (isDecoy) {
            onUnlocked({ decoy: true });
          } else {
            throw realErr;
          }
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricUnlock = async () => {
    setError('');
    setBusy(true);
    try {
      await verifyBiometrics();
      onUnlocked();
    } catch (err) {
      setError(err.message || 'Проверка биометрии отменена');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white dark:bg-yd-darkCard rounded-3xl p-7 border border-zinc-200 dark:border-zinc-800 shadow-xl space-y-4 text-center"
      >
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-900 flex items-center justify-center mx-auto shadow-md">
          <Shield className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
            {hasVaultPin ? 'Скрытый Сейф' : 'Настройка Скрытого Сейфа'}
          </h2>
          <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
            {hasVaultPin
              ? 'Файлы в Сейфе скрыты из общего списка, фото и поиска. Введите отдельный PIN-код.'
              : 'Создайте отдельный PIN-код для секретной папки. Файлы внутри не будут видны в общем списке и поиске.'}
          </p>
        </div>

        {error && (
          <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-xl">
            {error}
          </div>
        )}

        <div className="relative">
          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder={hasVaultPin ? 'Введите PIN-код Сейфа...' : 'Придумайте PIN-код (от 4 цифр)...'}
            autoFocus
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-amber-400 outline-none"
          />
        </div>

        {!hasVaultPin && (
          <input
            type="password"
            inputMode="numeric"
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value)}
            placeholder="Повторите PIN-код..."
            className="w-full px-4 py-2.5 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-amber-400 outline-none"
          />
        )}

        <button
          type="submit"
          disabled={busy || !pin}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition disabled:opacity-50"
        >
          <span>{busy ? 'Проверка...' : hasVaultPin ? 'Открыть Сейф' : 'Создать Сейф'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        {hasVaultPin && canUseBio && (
          <button
            type="button"
            disabled={busy}
            onClick={handleBiometricUnlock}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 font-medium text-sm transition"
          >
            <Fingerprint className="w-4 h-4 text-amber-500" />
            <span>Открыть по отпечатку / Face ID</span>
          </button>
        )}
      </form>
    </div>
  );
}
