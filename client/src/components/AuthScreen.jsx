import React, { useState, useEffect } from 'react';
import { Cloud, Lock, ArrowRight, Fingerprint } from 'lucide-react';
import { api } from '../api';
import { isBiometricsSupported, isBiometricsRegistered, verifyBiometrics } from '../utils/biometrics';

export function AuthScreen({ diskName, encryptionEnabled, onSuccess }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [canUseBio, setCanUseBio] = useState(false);

  useEffect(() => {
    // When local AES-256-GCM is active, password is required to derive the decryption key in memory.
    // Otherwise (standard local password mode), biometric WebAuthn unlock works directly!
    if (api.getMode() === 'local' && !encryptionEnabled) {
      isBiometricsSupported().then((ok) => setCanUseBio(ok && isBiometricsRegistered()));
    }
  }, [encryptionEnabled]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.login(password);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBioUnlock = async () => {
    setLoading(true);
    setError('');
    try {
      await verifyBiometrics();
      sessionStorage.setItem('kira_local_unlocked', '1');
      onSuccess();
    } catch (err) {
      setError(err.message || 'Проверка биометрии отменена');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-yd-darkBg flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white dark:bg-yd-darkCard rounded-3xl p-8 border border-zinc-200 dark:border-zinc-800 shadow-2xl space-y-5"
      >
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-yd-yellow flex items-center justify-center shadow-md mb-4">
            <Cloud className="w-8 h-8 text-zinc-900 fill-zinc-900" />
          </div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-white">{diskName || 'Kira Диск'}</h1>
          <p className="text-xs text-zinc-500 mt-1">
            {encryptionEnabled
              ? 'Введите пароль для расшифровки AES-256 хранилища'
              : 'Введите пароль для входа в личное хранилище'}
          </p>
        </div>

        {error && (
          <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 rounded-xl text-center">
            {error}
          </div>
        )}

        <div className="relative">
          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Пароль..."
            autoFocus
            className="w-full pl-10 pr-4 py-3 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-amber-400 outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading || !password}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition disabled:opacity-50"
        >
          <span>{loading ? 'Вход...' : 'Войти в Диск'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        {canUseBio && (
          <button
            type="button"
            disabled={loading}
            onClick={handleBioUnlock}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 font-medium text-sm transition"
          >
            <Fingerprint className="w-4 h-4 text-amber-500" />
            <span>Войти по отпечатку / Face ID</span>
          </button>
        )}
      </form>
    </div>
  );
}
