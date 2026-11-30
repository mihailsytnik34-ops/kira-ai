import React, { useState } from 'react';
import {
  X,
  HardDrive,
  Shield,
  Sliders,
  Check,
  Trash2,
  FolderOpen,
  Server
} from 'lucide-react';
import { api } from '../api';
import { formatBytes, CATEGORY_LABELS, CATEGORY_COLORS } from '../utils/format';

const QUOTA_PRESETS = [
  { gb: 512, label: '512 ГБ' },
  { gb: 1024, label: '1 ТБ' },
  { gb: 2048, label: '2 ТБ' },
  { gb: 5120, label: '5 ТБ' },
  { gb: 10240, label: '10 ТБ' }
];

export function SettingsModal({ settings, storage, onClose, onSaved, onOpenItem, onDeleteItem }) {
  const [tab, setTab] = useState('storage');
  const [diskName, setDiskName] = useState(settings?.diskName || 'Kira Диск');
  const [ownerName, setOwnerName] = useState(settings?.ownerName || 'Личное хранилище');
  const [quotaMode, setQuotaMode] = useState(settings?.quotaMode || 'custom');
  const [quotaGb, setQuotaGb] = useState(settings?.quotaGb || 2048);
  const [newPassword, setNewPassword] = useState('');
  const [serverUrl, setServerUrl] = useState(api.getServerUrl());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleConnectServer = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.testAndSaveServerUrl(serverUrl);
      setMessage(
        res.serverUrl
          ? 'Подключено к личному серверу! Перезагрузка...'
          : 'Переключено на стандартный режим. Перезагрузка...'
      );
      setTimeout(() => window.location.reload(), 700);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.updateSettings({
        diskName,
        ownerName,
        quotaMode,
        quotaGb: Number(quotaGb)
      });
      onSaved(res.settings);
      setMessage('Настройки сохранены');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.updateSettings({ newPassword });
      setNewPassword('');
      onSaved(res.settings);
      setMessage('Пароль успешно установлен');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePassword = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.updateSettings({ removePassword: true });
      onSaved(res.settings);
      setMessage('Вход по паролю отключён');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const breakdownEntries = Object.entries(storage?.breakdown || {})
    .filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Настройки и объём диска</h2>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-zinc-100 dark:border-zinc-800 overflow-x-auto">
          {[
            { id: 'storage', label: 'Место на диске', icon: HardDrive },
            { id: 'general', label: 'Общие и квота', icon: Sliders },
            { id: 'sync', label: 'Синхронизация', icon: Server },
            { id: 'security', label: 'Защита', icon: Shield }
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  setMessage('');
                  setError('');
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition ${
                  active
                    ? 'border-yd-yellow text-zinc-900 dark:text-white font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {message && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 rounded-xl">
              <Check className="w-4 h-4" />
              {message}
            </div>
          )}
          {error && (
            <div className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          {tab === 'storage' && (
            <div className="space-y-5">
              {/* Main quota card */}
              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <div>
                    <div className="text-xs text-zinc-500">Занято в Kira Диске</div>
                    <div className="text-2xl font-bold text-zinc-900 dark:text-white">
                      {formatBytes(storage?.usedBytes || 0)}
                      <span className="text-sm font-normal text-zinc-500 ml-1.5">
                        из {formatBytes(storage?.quotaBytes || 0, 0)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-xs text-zinc-500">
                    <div>Файлов: <strong className="text-zinc-800 dark:text-zinc-200">{storage?.totalFiles || 0}</strong></div>
                    <div>Папок: <strong className="text-zinc-800 dark:text-zinc-200">{storage?.totalFolders || 0}</strong></div>
                  </div>
                </div>

                {/* Breakdown legend */}
                {breakdownEntries.length > 0 && (
                  <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-zinc-200/70 dark:border-zinc-800">
                    {breakdownEntries.map(([key, bytes]) => (
                      <div key={key} className="flex items-center gap-1.5 text-xs">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[key] || '#64748b' }}
                        />
                        <span className="text-zinc-600 dark:text-zinc-300">{CATEGORY_LABELS[key] || key}:</span>
                        <span className="font-semibold text-zinc-900 dark:text-white">{formatBytes(bytes)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Real physical disk info */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-yd-yellow flex items-center justify-center shrink-0">
                  <Server className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 text-xs space-y-1">
                  <div className="font-semibold text-zinc-900 dark:text-white text-sm">
                    Физический диск сервера / ПК
                  </div>
                  <div className="text-zinc-500 break-all">
                    Папка хранения: <code className="text-zinc-700 dark:text-zinc-300">{settings?.storagePath}</code>
                  </div>
                  {storage?.hostDisk?.supported && (
                    <div className="text-zinc-600 dark:text-zinc-300">
                      Доступно на текущем разделе:{' '}
                      <strong>{formatBytes(storage.hostDisk.available)}</strong> из{' '}
                      <strong>{formatBytes(storage.hostDisk.total)}</strong>
                    </div>
                  )}
                  <p className="text-zinc-400 pt-1 leading-relaxed">
                    Совет: при запуске на домашнем ПК или сервере укажите в <code className="text-zinc-500">.env</code>{' '}
                    переменную <code className="text-zinc-500">STORAGE_DIR=D:\KiraDisk</code>, чтобы использовать весь объём вашего HDD/SSD (2 ТБ, 4 ТБ, 8 ТБ+).
                  </p>
                </div>
              </div>

              {/* Largest files */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2.5">
                  Самые крупные файлы
                </h3>
                {storage?.largestFiles?.length ? (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
                    {storage.largestFiles.map((f) => (
                      <div key={f.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs bg-white dark:bg-yd-darkCard">
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-800 dark:text-zinc-100 truncate">{f.name}</div>
                          <div className="text-[11px] text-zinc-400 truncate">{f.locationPath || '/'}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-semibold text-zinc-700 dark:text-zinc-200">{formatBytes(f.size)}</span>
                          <button
                            onClick={() => {
                              onClose();
                              onOpenItem(f);
                            }}
                            title="Открыть"
                            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteItem(f)}
                            title="В корзину"
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-zinc-400 hover:text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-zinc-400 py-4 text-center">Файлов пока нет</div>
                )}
              </div>
            </div>
          )}

          {tab === 'general' && (
            <form onSubmit={handleSaveGeneral} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">Название диска</label>
                  <input
                    type="text"
                    value={diskName}
                    onChange={(e) => setDiskName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">Подпись владельца</label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="pt-2">
                <label className="block text-xs font-medium text-zinc-500 mb-2">Лимит объёма хранилища</label>
                <div className="grid grid-cols-2 gap-2.5 mb-3">
                  <button
                    type="button"
                    onClick={() => setQuotaMode('custom')}
                    className={`p-3 rounded-2xl border text-left transition ${
                      quotaMode === 'custom'
                        ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30'
                        : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">Свой объём (квота)</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Например, 1 ТБ, 2 ТБ, 5 ТБ или 10 ТБ</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuotaMode('auto')}
                    className={`p-3 rounded-2xl border text-left transition ${
                      quotaMode === 'auto'
                        ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30'
                        : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">Весь физический диск</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Авто-определение объёма диска</div>
                  </button>
                </div>

                {quotaMode === 'custom' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      {QUOTA_PRESETS.map((p) => (
                        <button
                          key={p.gb}
                          type="button"
                          onClick={() => setQuotaGb(p.gb)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                            Number(quotaGb) === p.gb
                              ? 'bg-yd-yellow text-zinc-900'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={10}
                        max={102400}
                        value={quotaGb}
                        onChange={(e) => setQuotaGb(e.target.value)}
                        className="w-36 px-3.5 py-2 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                      />
                      <span className="text-xs text-zinc-500">ГБ ({(Number(quotaGb || 0) / 1024).toFixed(2)} ТБ)</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition"
                >
                  {busy ? 'Сохранение...' : 'Сохранить настройки'}
                </button>
              </div>
            </form>
          )}

          {tab === 'sync' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                <div className="font-semibold text-sm text-zinc-900 dark:text-white mb-1">
                  Текущий режим:{' '}
                  {api.getMode() === 'server' ? (
                    <span className="text-emerald-600 dark:text-emerald-400">Подключён сервер (общая синхронизация)</span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">Автономный режим (память этого устройства)</span>
                  )}
                </div>
                В автономном режиме файлы сохраняются прямо на текущем устройстве (телефоне или ПК) в IndexedDB. Чтобы телефон и компьютер видели <strong>одни и те же файлы</strong> и использовали ваш жёсткий диск (2–10 ТБ), укажите адрес вашего сервера Kira Диск.
              </div>

              <form onSubmit={handleConnectServer} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                    Адрес личного сервера (HTTPS или локальный IP)
                  </label>
                  <input
                    type="url"
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                    placeholder="https://my-kira-disk.trycloudflare.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition disabled:opacity-50"
                  >
                    {busy ? 'Проверка...' : 'Подключить сервер'}
                  </button>
                  {api.getServerUrl() && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setServerUrl('');
                        await api.testAndSaveServerUrl('');
                        window.location.reload();
                      }}
                      className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-medium transition"
                    >
                      Сбросить на автономный
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                <div className="font-semibold text-sm text-zinc-900 dark:text-white mb-1">
                  Статус защиты:{' '}
                  {settings?.hasPassword ? (
                    <span className="text-emerald-600 dark:text-emerald-400">Пароль включён</span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">Без пароля (быстрый личный доступ)</span>
                  )}
                </div>
                Если вы открываете доступ к своему Диску через интернет или локальную сеть, рекомендуем установить личный пароль.
              </div>

              {settings?.envPasswordLocked ? (
                <p className="text-xs text-zinc-500">
                  Пароль задан через переменную окружения <code>AUTH_PASSWORD</code> в файле <code>.env</code>. Изменить его можно там.
                </p>
              ) : (
                <form onSubmit={handleSetPassword} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                      {settings?.hasPassword ? 'Изменить пароль' : 'Задать личный пароль (от 4 символов)'}
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Введите новый пароль..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={busy || newPassword.trim().length < 4}
                      className="px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition disabled:opacity-50"
                    >
                      Установить пароль
                    </button>
                    {settings?.hasPassword && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRemovePassword}
                        className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-sm font-medium transition"
                      >
                        Отключить пароль
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
