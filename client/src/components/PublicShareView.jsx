import React, { useState, useEffect } from 'react';
import { Cloud, Download, Lock, AlertCircle, Loader2, FolderArchive, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { formatBytes, formatDate } from '../utils/format';
import { FileIcon } from './FileIcon';

export function PublicShareView({ token }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [accessToken, setAccessToken] = useState('');
  const [password, setPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const load = async (acc = accessToken) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPublicShare(token, acc);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
  }, [token]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    setUnlocking(true);
    setUnlockError('');
    try {
      const res = await api.verifyPublicShare(token, password);
      setAccessToken(res.accessToken);
      await load(res.accessToken);
    } catch (err) {
      setUnlockError(err.message);
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-yd-darkBg flex flex-col">
      {/* Header */}
      <header className="bg-white dark:bg-yd-darkSidebar border-b border-zinc-200 dark:border-zinc-800 px-6 py-4 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-yd-yellow flex items-center justify-center shadow-sm">
            <Cloud className="w-5 h-5 text-zinc-900 fill-zinc-900" />
          </div>
          <span className="font-bold text-lg text-zinc-900 dark:text-white">
            {data?.diskName || 'Kira Диск'}
          </span>
        </a>
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Перейти в мой Диск
        </a>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {loading ? (
          <div className="flex items-center gap-2 text-zinc-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Загрузка общего файла...</span>
          </div>
        ) : error ? (
          <div className="max-w-md w-full bg-white dark:bg-yd-darkCard rounded-3xl p-8 border border-zinc-200 dark:border-zinc-800 text-center shadow-lg">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
            <h1 className="text-lg font-bold mb-1">Ссылка недоступна</h1>
            <p className="text-sm text-zinc-500">{error}</p>
          </div>
        ) : data?.locked ? (
          <form
            onSubmit={handleUnlock}
            className="max-w-sm w-full bg-white dark:bg-yd-darkCard rounded-3xl p-7 border border-zinc-200 dark:border-zinc-800 shadow-xl space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-yd-yellow flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h1 className="text-lg font-bold">Доступ защищён паролем</h1>
              <p className="text-xs text-zinc-500 mt-1 truncate">{data.name}</p>
            </div>
            {unlockError && (
              <div className="text-xs text-red-600 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-xl text-center">
                {unlockError}
              </div>
            )}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введите пароль..."
              autoFocus
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400 text-sm"
            />
            <button
              type="submit"
              disabled={unlocking}
              className="w-full py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition"
            >
              {unlocking ? 'Проверка...' : 'Открыть доступ'}
            </button>
          </form>
        ) : (
          <div className="max-w-3xl w-full bg-white dark:bg-yd-darkCard rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden">
            {/* Top info bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-3.5 min-w-0">
                <FileIcon item={data.item} size="md" />
                <div className="min-w-0">
                  <h1 className="text-lg font-bold text-zinc-900 dark:text-white truncate">{data.item.name}</h1>
                  <p className="text-xs text-zinc-500">
                    {formatBytes(data.item.size)} · Изменён {formatDate(data.item.updatedAt)}
                  </p>
                </div>
              </div>

              {data.item.type === 'folder' ? (
                <a
                  href={api.publicZipUrl(token, accessToken)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm shadow-xs transition"
                >
                  <FolderArchive className="w-4 h-4" />
                  Скачать всё (.zip)
                </a>
              ) : (
                <a
                  href={api.publicRawUrl(token, { download: true, access: accessToken })}
                  download={data.item.name}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm shadow-xs transition"
                >
                  <Download className="w-4 h-4" />
                  Скачать файл
                </a>
              )}
            </div>

            {/* Preview or folder list */}
            <div className="p-6">
              {data.item.type === 'folder' ? (
                data.children.length === 0 ? (
                  <p className="text-sm text-zinc-400 text-center py-10">Папка пуста</p>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {data.children.map((ch) => (
                      <div key={ch.id} className="flex items-center justify-between py-3 gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileIcon item={ch} size="sm" />
                          <span className="text-sm font-medium truncate">{ch.name}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-zinc-400">{formatBytes(ch.size)}</span>
                          {ch.type === 'file' && (
                            <a
                              href={api.publicRawUrl(token, { download: true, childId: ch.id, access: accessToken })}
                              download={ch.name}
                              className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                              title="Скачать"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : data.item.category === 'image' ? (
                <div className="flex justify-center bg-zinc-50 dark:bg-zinc-900 rounded-2xl p-4">
                  <img
                    src={api.publicRawUrl(token, { access: accessToken })}
                    alt={data.item.name}
                    className="max-h-[60vh] object-contain rounded-xl"
                  />
                </div>
              ) : data.item.category === 'video' ? (
                <video
                  src={api.publicRawUrl(token, { access: accessToken })}
                  controls
                  className="w-full max-h-[60vh] rounded-2xl bg-black"
                />
              ) : data.item.category === 'audio' ? (
                <div className="py-8 flex justify-center">
                  <audio src={api.publicRawUrl(token, { access: accessToken })} controls className="w-full max-w-md" />
                </div>
              ) : (
                <div className="text-center py-10 text-zinc-500 text-sm">
                  Нажмите «Скачать файл», чтобы сохранить его на устройство.
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
