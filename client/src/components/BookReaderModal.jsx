import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { Loader2, Sparkles, Minus, Plus } from 'lucide-react';

async function parseBookBlob(blob, fileName) {
  const lower = String(fileName || '').toLowerCase();
  if (lower.endsWith('.fb2')) {
    const text = await blob.text();
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    const title = doc.querySelector('book-title')?.textContent?.trim() || fileName;
    const paragraphs = Array.from(doc.querySelectorAll('body p, body title'))
      .map((el) => el.textContent?.trim())
      .filter(Boolean);
    return { title, paragraphs };
  }

  if (lower.endsWith('.epub')) {
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const htmlFiles = Object.values(zip.files)
      .filter((f) => !f.dir && /\.(xhtml|html|htm)$/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name));
    const paragraphs = [];
    for (const f of htmlFiles.slice(0, 60)) {
      const html = await f.async('string');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const ps = Array.from(doc.querySelectorAll('h1, h2, h3, p'))
        .map((el) => el.textContent?.trim())
        .filter(Boolean);
      paragraphs.push(...ps);
    }
    return { title: fileName.replace(/\.epub$/i, ''), paragraphs };
  }

  return { title: fileName, paragraphs: ['Формат книги не поддерживается'] };
}

export function BookReaderView({ item, blobUrl, onDiscussWithKira }) {
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fontSize, setFontSize] = useState(16);
  const [paper, setPaper] = useState('night'); // night | sepia | light
  const scrollRef = useRef(null);
  const bookmarkKey = `kira_book_pos_${item?.id}`;

  useEffect(() => {
    if (!blobUrl || !item) return;
    let active = true;
    setLoading(true);
    setBook(null);
    setError('');
    fetch(blobUrl)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); })
      .then((b) => parseBookBlob(b, item.name))
      .then((parsed) => {
        if (!active) return;
        setBook(parsed);
        setTimeout(() => {
          const saved = Number(localStorage.getItem(bookmarkKey) || 0);
          if (scrollRef.current && saved > 0) scrollRef.current.scrollTop = saved;
        }, 80);
      })
      .catch((err) => { if (active) setError(`Не удалось открыть книгу: ${err.message}`); })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [blobUrl, item?.id]);

  const themeClass =
    paper === 'sepia'
      ? 'bg-[#f4ecd8] text-[#433422]'
      : paper === 'light'
      ? 'bg-white text-zinc-900'
      : 'bg-zinc-950 text-zinc-200';

  return (
    <div className={`w-full max-w-3xl h-[82vh] rounded-3xl border border-white/10 shadow-2xl flex flex-col overflow-hidden ${themeClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-900 text-white border-b border-white/10 text-xs">
        <div className="font-bold truncate max-w-[200px]">{book?.title || item?.name}</div>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'night', label: 'Ночь' },
            { id: 'sepia', label: 'Сепия' },
            { id: 'light', label: 'День' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setPaper(t.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                paper === t.id ? 'bg-yd-yellow text-zinc-950' : 'bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button onClick={() => setFontSize((s) => Math.max(12, s - 2))} className="p-1 rounded bg-white/10">
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="w-6 text-center text-[11px]">{fontSize}</span>
          <button onClick={() => setFontSize((s) => Math.min(28, s + 2))} className="p-1 rounded bg-white/10">
            <Plus className="w-3.5 h-3.5" />
          </button>
          {onDiscussWithKira && book?.paragraphs?.length > 0 && (
            <button
              onClick={() => {
                const excerpt = book.paragraphs.slice(0, 12).join('\n').slice(0, 2500);
                onDiscussWithKira(`Давай обсудим книгу «${book.title}»! Вот фрагмент:\n\n${excerpt}`);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yd-yellow text-zinc-950 font-bold text-[11px]"
            >
              <Sparkles className="w-3 h-3" /> Обсудить с Кирой
            </button>
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          localStorage.setItem(bookmarkKey, String(Math.round(e.currentTarget.scrollTop)));
        }}
        className="flex-1 overflow-y-auto px-6 sm:px-10 py-6 space-y-4 leading-relaxed"
        style={{ fontSize: `${fontSize}px` }}
      >
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-zinc-400">
            <Loader2 className="w-5 h-5 animate-spin text-yd-yellow" /> Открытие книги...
          </div>
        ) : error ? (
          <p role="alert" className="text-red-500">{error}</p>
        ) : (
          (book?.paragraphs || []).map((p, idx) => (
            <p key={idx} className="indent-6">
              {p}
            </p>
          ))
        )}
      </div>
    </div>
  );
}
