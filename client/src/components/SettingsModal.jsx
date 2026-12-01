import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  HardDrive,
  Shield,
  ShieldCheck,
  Sliders,
  Check,
  Trash2,
  FolderOpen,
  Server,
  Lock,
  KeyRound,
  Timer,
  Download,
  Upload,
  Fingerprint,
  CopyCheck,
  Cloud
} from 'lucide-react';
import { api } from '../api';
import { formatBytes, CATEGORY_LABELS, CATEGORY_COLORS } from '../utils/format';
import {
  isBiometricsSupported,
  isBiometricsRegistered,
  registerBiometrics,
  removeBiometrics
} from '../utils/biometrics';
import {
  ACCENT_THEMES,
  loadAccentTheme,
  applyAccentTheme,
  VISUAL_STYLES,
  loadVisualStyle,
  applyVisualStyle
} from '../utils/themes';
import { hasDecoyPin, setDecoyPin } from '../utils/organizerStore';

const QUOTA_PRESETS = [
  { gb: 512, label: '512 ГБ' },
  { gb: 1024, label: '1 ТБ' },
  { gb: 2048, label: '2 ТБ' },
  { gb: 5120, label: '5 ТБ' },
  { gb: 10240, label: '10 ТБ' }
];

const AUTOLOCK_OPTIONS = [
  { min: 0, label: 'Выключена' },
  { min: 1, label: 'Через 1 минуту' },
  { min: 5, label: 'Через 5 минут' },
  { min: 15, label: 'Через 15 минут' },
  { min: 30, label: 'Через 30 минут' }
];

export function SettingsModal({ settings, storage, onClose, onSaved, onOpenItem, onDeleteItem, onDataRestored }) {
  const [tab, setTab] = useState('storage');
  const [diskName, setDiskName] = useState(settings?.diskName || 'Kira Диск');
  const [ownerName, setOwnerName] = useState(settings?.ownerName || 'Личное хранилище');
  const [quotaMode, setQuotaMode] = useState(settings?.quotaMode || 'custom');
  const [quotaGb, setQuotaGb] = useState(settings?.quotaGb || 2048);
  const [autoLockMinutes, setAutoLockMinutes] = useState(settings?.autoLockMinutes || 0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmEncPass, setConfirmEncPass] = useState('');
  const [backupPassword, setBackupPassword] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [serverUrl, setServerUrl] = useState(api.getServerUrl());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dupGroups, setDupGroups] = useState(null);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(() => isBiometricsRegistered());
  const [accentTheme, setAccentTheme] = useState(() => loadAccentTheme());
  const [visualStyle, setVisualStyle] = useState(() => loadVisualStyle());
  const [decoyEnabled, setDecoyEnabled] = useState(() => hasDecoyPin());
  const [decoyPinInput, setDecoyPinInput] = useState('');
  const restoreInputRef = useRef(null);

  const isLocalMode = api.getMode() === 'local';

  useEffect(() => {
    isBiometricsSupported().then(setBioSupported);
  }, []);

  const handleScanDuplicates = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.findDuplicates();
      setDupGroups(res.groups || []);
      if (!(res.groups || []).length) setMessage('Дубликатов не найдено — диск чистый!');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCleanDuplicates = async (group) => {
    const extraIds = group.items.slice(1).map((i) => i.id);
    if (!extraIds.length) return;
    setBusy(true);
    try {
      await api.trashItems(extraIds);
      setMessage(`Удалено копий: ${extraIds.length} (перемещено в корзину)`);
      onDataRestored?.();
      await handleScanDuplicates();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBio = async () => {
    setError('');
    setMessage('');
    if (bioEnabled) {
      removeBiometrics();
      setBioEnabled(false);
      setMessage('Вход по отпечатку / Face ID отключён');
      return;
    }
    setBusy(true);
    try {
      await registerBiometrics(settings?.diskName || 'Kira Диск');
      setBioEnabled(true);
      setMessage('Отпечаток пальца / Face ID успешно подключён для Сейфа и быстрого входа!');
    } catch (err) {
      setError(err.message || 'Не удалось настроить биометрию');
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

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.updateSettings({ newPassword });
      setNewPassword('');
      onSaved(res.settings);
      setMessage('Пароль успешно установлен (PBKDF2 / scrypt)');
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
      setMessage('Вход по паролю и шифрование отключены');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEncryption = async (enable) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.updateSettings({
        enableEncryption: enable,
        encryptionPassword: confirmEncPass
      });
      setConfirmEncPass('');
      onSaved(res.settings);
      setMessage(
        enable
          ? 'Все файлы зашифрованы алгоритмом AES-256-GCM!'
          : 'Файлы расшифрованы, шифрование отключено'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAutoLockChange = async (minutes) => {
    setAutoLockMinutes(minutes);
    setError('');
    setMessage('');
    try {
      const res = await api.updateSettings({ autoLockMinutes: Number(minutes) });
      onSaved(res.settings);
      setMessage(minutes > 0 ? `Автоблокировка включена: ${minutes} мин.` : 'Автоблокировка отключена');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExportBackup = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.exportEncryptedBackup(backupPassword);
      setBackupPassword('');
      setMessage(`Зашифрованная копия (.kiravault) сохранена! Элементов: ${res.count}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleImportBackupFile = async (file) => {
    if (!file) return;
    if (!restorePassword || restorePassword.length < 4) {
      setError('Сначала введите пароль от файла резервной копии');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.importEncryptedBackup(file, restorePassword);
      setRestorePassword('');
      onDataRestored?.();
      setMessage(`Восстановлено файлов: ${res.restoredFiles} (в папку «${res.folderName}»)`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const breakdownEntries = Object.entries(storage?.breakdown || {})
    .filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1]);

  const securityChecks = [
    { label: 'Вход по личному паролю', ok: Boolean(settings?.hasPassword) },
    { label: 'Защита от перебора пароля (5 попыток)', ok: true },
    { label: 'Автоблокировка при бездействии', ok: Boolean(settings?.hasPassword && (settings?.autoLockMinutes || 0) > 0) },
    ...(isLocalMode
      ? [{ label: 'Шифрование файлов AES-256-GCM', ok: Boolean(settings?.encryptionEnabled) }]
      : [{ label: 'Хэширование паролей scrypt + HTTP-заголовки', ok: true }])
  ];
  const securityScore = Math.round((securityChecks.filter((c) => c.ok).length / securityChecks.length) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Настройки и защита данных</h2>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-zinc-100 dark:border-zinc-800 overflow-x-auto">
          {[
            { id: 'storage', label: 'Место на диске', icon: HardDrive },
            { id: 'security', label: 'Защита данных', icon: Shield },
            { id: 'general', label: 'Общие и квота', icon: Sliders },
            { id: 'sync', label: 'Синхронизация', icon: Server }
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
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition ${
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
              <Check className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}
          {error && (
            <div className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          {tab === 'storage' && (
            <div className="space-y-5">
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

              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-yd-yellow flex items-center justify-center shrink-0">
                  <Server className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 text-xs space-y-1">
                  <div className="font-semibold text-zinc-900 dark:text-white text-sm">
                    Текущее хранилище
                  </div>
                  <div className="text-zinc-500 break-all">
                    Расположение: <code className="text-zinc-700 dark:text-zinc-300">{settings?.storagePath}</code>
                  </div>
                  {storage?.hostDisk?.supported && (
                    <div className="text-zinc-600 dark:text-zinc-300">
                      Доступно на устройстве:{' '}
                      <strong>{formatBytes(storage.hostDisk.available)}</strong> из{' '}
                      <strong>{formatBytes(storage.hostDisk.total)}</strong>
                    </div>
                  )}
                </div>
              </div>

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

              {/* Duplicate Finder */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CopyCheck className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">Поиск дубликатов</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleScanDuplicates}
                    className="px-3.5 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-semibold transition"
                  >
                    {busy ? 'Поиск...' : 'Проверить диск'}
                  </button>
                </div>
                {dupGroups && dupGroups.length > 0 && (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 rounded-xl border border-zinc-200/70 dark:border-zinc-800 overflow-hidden">
                    {dupGroups.map((g, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs bg-white dark:bg-yd-darkCard">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{g.name}</div>
                          <div className="text-[11px] text-zinc-400">
                            Копий: {g.items.length} · Можно освободить {formatBytes(g.wastedBytes)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCleanDuplicates(g)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-semibold shrink-0"
                        >
                          Удалить лишние
                        </button>
                      </div>
                    ))}
                  </div>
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

              {/* Accent Themes */}
              <div className="pt-2">
                <label className="block text-xs font-medium text-zinc-500 mb-2">Цветовая тема оформления</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ACCENT_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setAccentTheme(applyAccentTheme(t.id));
                        setMessage(`Тема «${t.name}» применена!`);
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        accentTheme === t.id
                          ? 'border-yd-yellow bg-amber-50/70 dark:bg-white/10 ring-2 ring-yd-yellow/40'
                          : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-4 h-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: t.swatch }} />
                        <span className="text-xs font-bold truncate">{t.name}</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 leading-tight">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Style (Carbon / Glass / Minimal) */}
              <div className="pt-2">
                <label className="block text-xs font-medium text-zinc-500 mb-2">Стиль интерфейса</label>
                <div className="grid grid-cols-3 gap-2">
                  {VISUAL_STYLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setVisualStyle(applyVisualStyle(s.id));
                        setMessage(`Стиль «${s.name}» применён!`);
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        visualStyle === s.id
                          ? 'border-yd-yellow bg-orange-500/10 ring-2 ring-yd-yellow/40'
                          : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      <div className="text-xs font-bold">{s.name}</div>
                      <div className="text-[10px] text-zinc-500 mt-0.5 leading-tight">{s.desc}</div>
                    </button>
                  ))}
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
                В автономном режиме файлы сохраняются на текущем устройстве. Чтобы телефон и компьютер видели <strong>одни и те же файлы</strong> и использовали жёсткий диск ПК (2–10 ТБ), укажите адрес вашего сервера Kira Диск.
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

              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                <div className="flex items-center gap-2 font-bold text-sm text-zinc-900 dark:text-white">
                  <Cloud className="w-4 h-4 text-blue-500" />
                  <span>Варианты постоянного облака для ПК и телефона</span>
                </div>
                <div className="space-y-1.5 leading-relaxed">
                  <div>
                    <strong>1. Свой ПК (Lenovo Legion, 1–10 ТБ бесплатно):</strong> запустите <code className="px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">start.bat</code> + бесплатный <code className="px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">cloudflared tunnel --url http://localhost:3000</code> и вставьте ссылку выше.
                  </div>
                  <div>
                    <strong>2. Домашний сервер / VPS + Docker:</strong> <code className="px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">docker compose up -d</code> с примонтированным диском или облачным бакетом (Cloudflare R2 — 10 ГБ бесплатно / S3 через rclone mount).
                  </div>
                  <div>
                    <strong>3. Без сервера (.kiravault):</strong> переходите во вкладку «Защита данных» → «Скачать копию» и перекидывайте зашифрованный файл между телефоном и ПК через Telegram «Избранное».
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-5">
              {/* Security score & checklist */}
              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className={`w-5 h-5 ${securityScore >= 75 ? 'text-emerald-500' : 'text-amber-500'}`} />
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">
                      Уровень защиты: {securityScore}%
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    {securityScore === 100 ? 'Максимальный' : securityScore >= 50 ? 'Средний' : 'Базовый'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden mb-3">
                  <div
                    className={`h-full transition-all duration-300 ${
                      securityScore >= 75 ? 'bg-emerald-500' : 'bg-yd-yellow'
                    }`}
                    style={{ width: `${securityScore}%` }}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {securityChecks.map((c) => (
                    <div key={c.label} className="flex items-center gap-1.5">
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] shrink-0 ${
                          c.ok
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {c.ok ? '✓' : '·'}
                      </span>
                      <span className={c.ok ? 'text-zinc-800 dark:text-zinc-200' : 'text-zinc-400'}>
                        {c.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Password section */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
                  <Lock className="w-4 h-4 text-amber-500" />
                  <span>Личный пароль (PBKDF2 / scrypt)</span>
                </div>
                {settings?.envPasswordLocked ? (
                  <p className="text-xs text-zinc-500">
                    Пароль задан через переменную окружения <code>AUTH_PASSWORD</code> в <code>.env</code>.
                  </p>
                ) : (
                  <form onSubmit={handleSetPassword} className="space-y-3">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={settings?.hasPassword ? 'Новый пароль (от 4 символов)...' : 'Придумайте пароль (от 4 символов)...'}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={busy || newPassword.trim().length < 4}
                        className="px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-xs sm:text-sm transition disabled:opacity-50"
                      >
                        {settings?.hasPassword ? 'Сменить пароль' : 'Установить пароль'}
                      </button>
                      {settings?.hasPassword && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleRemovePassword}
                          className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs sm:text-sm font-medium transition"
                        >
                          Отключить пароль
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>

              {/* AES-256-GCM Encryption (Local mode) */}
              {isLocalMode && (
                <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
                      <KeyRound className="w-4 h-4 text-emerald-500" />
                      <span>Шифрование файлов AES-256-GCM</span>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        settings?.encryptionEnabled
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {settings?.encryptionEnabled ? 'Включено' : 'Выключено'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Каждый файл шифруется уникальным ключом AES-256-GCM прямо на устройстве. Без вашего пароля файлы невозможно прочитать даже из базы браузера.
                  </p>
                  {settings?.encryptionEnabled ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleEncryption(false)}
                      className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-semibold transition"
                    >
                      {busy ? 'Расшифровка...' : 'Отключить шифрование'}
                    </button>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="password"
                        value={confirmEncPass}
                        onChange={(e) => setConfirmEncPass(e.target.value)}
                        placeholder={
                          settings?.hasPassword
                            ? 'Введите ваш пароль для включения AES-256...'
                            : 'Сначала установите пароль выше'
                        }
                        disabled={!settings?.hasPassword}
                        className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400 disabled:opacity-50"
                      />
                      <button
                        type="button"
                        disabled={busy || !settings?.hasPassword || !confirmEncPass}
                        onClick={() => handleToggleEncryption(true)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition disabled:opacity-50 shrink-0"
                      >
                        {busy ? 'Шифрование...' : 'Включить AES-256'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Biometrics (Fingerprint / Face ID via WebAuthn) */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Fingerprint className={`w-5 h-5 shrink-0 ${bioEnabled ? 'text-emerald-500' : 'text-amber-500'}`} />
                  <div>
                    <div className="text-sm font-bold text-zinc-900 dark:text-white">
                      Отпечаток пальца / Face ID (WebAuthn)
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {bioSupported
                        ? 'Быстрое открытие Сейфа и входа на этом устройстве'
                        : 'Доступно на смартфонах и ПК со сканером (по HTTPS)'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || (!bioSupported && !bioEnabled)}
                  onClick={handleToggleBio}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition disabled:opacity-40 ${
                    bioEnabled
                      ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400'
                      : 'bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900'
                  }`}
                >
                  {bioEnabled ? 'Отключить' : 'Подключить'}
                </button>
              </div>

              {/* Auto-lock timer */}
              {settings?.hasPassword && (
                <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Timer className="w-4 h-4 text-blue-500 shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-zinc-900 dark:text-white">Автоблокировка</div>
                      <div className="text-[11px] text-zinc-500">Блокирует диск и очищает ключи при бездействии</div>
                    </div>
                  </div>
                  <select
                    value={autoLockMinutes}
                    onChange={(e) => handleAutoLockChange(Number(e.target.value))}
                    className="px-3 py-2 text-xs font-medium rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                  >
                    {AUTOLOCK_OPTIONS.map((o) => (
                      <option key={o.min} value={o.min}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Decoy PIN for Vault */}
              <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-zinc-900 dark:text-white">Ложный PIN для Скрытого Сейфа</div>
                    <div className="text-[11px] text-zinc-500">
                      При вводе этого PIN откроется пустой безобидный сейф — настоящие файлы и пароли останутся скрыты.
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                      decoyEnabled
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {decoyEnabled ? 'Активен' : 'Выключен'}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={decoyPinInput}
                    onChange={(e) => setDecoyPinInput(e.target.value)}
                    placeholder="Ложный PIN (от 4 цифр, отличен от основного)..."
                    className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={decoyPinInput.trim().length < 4}
                    onClick={async () => {
                      await setDecoyPin(decoyPinInput);
                      setDecoyEnabled(true);
                      setDecoyPinInput('');
                      setMessage('Ложный PIN для Сейфа установлен!');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold disabled:opacity-40 shrink-0"
                  >
                    Сохранить PIN
                  </button>
                  {decoyEnabled && (
                    <button
                      type="button"
                      onClick={async () => {
                        await setDecoyPin('');
                        setDecoyEnabled(false);
                        setMessage('Ложный PIN отключён');
                      }}
                      className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-red-500 shrink-0"
                    >
                      Убрать
                    </button>
                  )}
                </div>
              </div>

              {/* Encrypted Vault Backup & Restore (.kiravault) */}
              {isLocalMode && (
                <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 space-y-3">
                  <div className="text-sm font-bold text-zinc-900 dark:text-white">
                    Зашифрованная резервная копия v2 (.kiravault)
                  </div>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Сохраняет всё в один зашифрованный файл AES-256-GCM: файлы, Сейф, хранилище паролей, задачи, финансы, привычки, закладки, память и чаты Киры. Перенос на новый телефон за 5 секунд!
                  </p>

                  <form onSubmit={handleExportBackup} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="password"
                      value={backupPassword}
                      onChange={(e) => setBackupPassword(e.target.value)}
                      placeholder="Пароль для бэкапа (от 4 символов)..."
                      className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={busy || backupPassword.length < 4}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs sm:text-sm font-semibold transition disabled:opacity-50 shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      Скачать копию
                    </button>
                  </form>

                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row gap-2">
                    <input
                      type="password"
                      value={restorePassword}
                      onChange={(e) => setRestorePassword(e.target.value)}
                      placeholder="Пароль от .kiravault для восстановления..."
                      className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
                    />
                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept=".kiravault"
                      className="hidden"
                      onChange={(e) => {
                        handleImportBackupFile(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      disabled={busy || restorePassword.length < 4}
                      onClick={() => restoreInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-700 hover:bg-zinc-800 text-white text-xs sm:text-sm font-semibold transition disabled:opacity-50 shrink-0"
                    >
                      <Upload className="w-4 h-4" />
                      Восстановить
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
