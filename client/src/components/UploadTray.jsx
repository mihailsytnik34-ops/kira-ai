import React, { useState } from 'react';
import { X, ChevronDown, ChevronUp, CheckCircle2, AlertCircle, Loader2, UploadCloud } from 'lucide-react';
import { formatBytes } from '../utils/format';

export function UploadTray({ tasks, onCancel, onClearFinished }) {
  const [minimized, setMinimized] = useState(false);

  if (!tasks || tasks.length === 0) return null;

  const activeCount = tasks.filter((t) => t.status === 'uploading' || t.status === 'queued').length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] bg-white dark:bg-yd-darkCard rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
      <div
        onClick={() => setMinimized((v) => !v)}
        className="flex items-center justify-between px-4 py-3 bg-zinc-900 dark:bg-zinc-800 text-white cursor-pointer select-none"
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <UploadCloud className="w-4 h-4 text-yd-yellow" />
          <span>
            {activeCount > 0
              ? `Загрузка: ${activeCount} из ${tasks.length}`
              : `Загружено файлов: ${doneCount}`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMinimized((v) => !v);
            }}
            className="p-1 rounded-lg hover:bg-white/10"
          >
            {minimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {activeCount === 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearFinished();
              }}
              className="p-1 rounded-lg hover:bg-white/10"
              title="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!minimized && (
        <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
          {tasks.map((task) => (
            <div key={task.id} className="px-4 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-medium text-zinc-800 dark:text-zinc-100 truncate" title={task.name}>
                  {task.name}
                </span>
                {task.status === 'uploading' && (
                  <button
                    onClick={() => onCancel(task.id)}
                    className="text-zinc-400 hover:text-red-500 shrink-0"
                    title="Отменить"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                {task.status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                {task.status === 'error' && <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />}
                {task.status === 'queued' && <Loader2 className="w-3.5 h-3.5 text-zinc-400 animate-spin shrink-0" />}
              </div>

              {task.status === 'uploading' && (
                <>
                  <div className="w-full h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden mb-1">
                    <div
                      className="h-full bg-yd-yellow transition-all duration-150"
                      style={{ width: `${task.percent || 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span>
                      {formatBytes(task.uploaded)} / {formatBytes(task.total)}
                    </span>
                    <span>{task.speed ? `${formatBytes(task.speed)}/с` : `${task.percent || 0}%`}</span>
                  </div>
                </>
              )}

              {task.status === 'error' && (
                <div className="text-[11px] text-red-500 truncate">{task.error}</div>
              )}

              {task.status === 'done' && (
                <div className="text-[10px] text-zinc-400">{formatBytes(task.total)} · Готово</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
