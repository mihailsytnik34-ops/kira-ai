import React, { useEffect, useRef, useState } from 'react';
import { X, Search, Loader2 } from 'lucide-react';
import { api } from '../api';
import { findDuplicateFiles } from '../utils/diskSearch';
import { formatBytes } from '../utils/format';

export function DuplicateFinderModal({ onClose, onOpenItem }) {
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);

  const scan = async () => {
    const abort = new AbortController();
    controller.current = abort;
    setError('');
    setResult(null);
    setProgress({ processed: 0, total: 0 });
    try {
      const found = await findDuplicateFiles(api, { signal: abort.signal, onProgress: setProgress });
      if (!abort.signal.aborted) setResult(found);
    } catch (err) {
      if (err.name !== 'AbortError') setError(`Не удалось выполнить поиск: ${err.message}`);
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setProgress(null);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-3" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Поиск дубликатов" onClick={e => e.stopPropagation()} className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 shadow-xl">
        <div className="flex items-center justify-between p-4 border-b border-zinc-300 dark:border-zinc-800">
          <h2 className="font-bold">Поиск дубликатов</h2>
          <button aria-label="Закрыть" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <div className="p-4 overflow-y-auto space-y-4">
          <p className="text-xs text-zinc-500">Сравнение по SHA-256 в браузере. Проверяются обычные папки; Сейф и корзина исключены. Файлы больше 50 МБ пропускаются. Ничего не удаляется автоматически.</p>
          {progress ? (
            <div className="flex items-center gap-2 text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Проверено {progress.processed} из {progress.total}: {progress.name || 'подготовка'} <button className="underline ml-auto" onClick={() => controller.current?.abort()}>Отмена</button></div>
          ) : <button onClick={scan} className="inline-flex items-center gap-2 bg-yd-yellow text-zinc-950 rounded-xl px-4 py-2 text-sm font-bold"><Search className="w-4 h-4" /> Найти копии</button>}
          {error && <p role="alert" className="text-red-500 text-sm">{error}</p>}
          {result && <>
            <p className="text-sm">Групп копий: {result.groups.length}. Пропущено по размеру: {result.skipped}. Ошибок чтения: {result.errors.length}.</p>
            {result.groups.map((group, index) => <div key={index} className="border border-zinc-300 dark:border-zinc-700 rounded-xl p-3 space-y-1">
              <div className="text-xs text-zinc-500">{formatBytes(group[0].size)} · {group.length} копии</div>
              {group.map(item => <button key={item.id} onClick={() => { onClose(); onOpenItem(item); }} className="block text-left text-sm hover:underline break-all w-full">{item.locationPath}</button>)}
            </div>)}
            {result.errors.length > 0 && <details><summary className="text-xs cursor-pointer">Ошибки чтения</summary>{result.errors.map(({item, message}) => <p key={item.id} className="text-xs text-red-500 break-all">{item.locationPath}: {message}</p>)}</details>}
          </>}
        </div>
      </section>
    </div>
  );
}
