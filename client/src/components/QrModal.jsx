import React, { useState, useEffect } from 'react';
import { X, QrCode, Copy, Check } from 'lucide-react';
import QRCode from 'qrcode';

export function QrModal({ open, initialText = '', title = 'Быстрый QR-перенос', onClose }) {
  const [text, setText] = useState(initialText);
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) setText(initialText || '');
  }, [open, initialText]);

  useEffect(() => {
    if (!open) return;
    const val = (text || '').trim();
    if (!val) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(val.slice(0, 1200), {
      width: 280,
      margin: 2,
      color: { dark: '#18181b', light: '#ffffff' }
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [open, text]);

  if (!open) return null;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <QrCode className="w-4 h-4 text-amber-500" />
            {title}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 min-h-[240px]">
            {dataUrl ? (
              <img src={dataUrl} alt="QR Code" className="w-56 h-56 rounded-xl bg-white p-2 shadow-sm" />
            ) : (
              <div className="text-xs text-zinc-400 text-center">
                Введите ссылку или текст ниже — QR-код появится мгновенно
              </div>
            )}
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Вставьте ссылку, заметку или текст для передачи на телефон..."
            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400 resize-none"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-500">Наведите камеру телефона на код</span>
            <button
              onClick={copyText}
              disabled={!text.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-semibold disabled:opacity-40"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Скопировано' : 'Копировать'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
