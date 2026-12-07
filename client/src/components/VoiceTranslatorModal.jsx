import React, { useState, useRef, useEffect } from 'react';
import { X, Languages, Mic, MicOff, Volume2, ArrowLeftRight, Loader2 } from 'lucide-react';
import { translateWithAi } from '../utils/aiProviders';

const LANGS = [
  { code: 'ru-RU', name: 'Русский', short: 'RU' },
  { code: 'en-US', name: 'Английский', short: 'EN' },
  { code: 'de-DE', name: 'Немецкий', short: 'DE' },
  { code: 'es-ES', name: 'Испанский', short: 'ES' },
  { code: 'tr-TR', name: 'Турецкий', short: 'TR' },
  { code: 'fr-FR', name: 'Французский', short: 'FR' },
  { code: 'zh-CN', name: 'Китайский', short: 'ZH' }
];

export function VoiceTranslatorModal({ open, onClose }) {
  const [langA, setLangA] = useState(LANGS[0]);
  const [langB, setLangB] = useState(LANGS[1]);
  const [text, setText] = useState('');
  const [translated, setTranslated] = useState('');
  const [listeningSide, setListeningSide] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const sessionRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    const session = ++sessionRef.current;
    return () => {
      if (sessionRef.current === session) sessionRef.current++;
      const rec = recRef.current;
      if (rec) {
        rec.onresult = null;
        rec.onend = null;
        rec.onerror = null;
        try { rec.abort(); } catch {}
      }
      recRef.current = null;
      window.speechSynthesis?.cancel();
      setListeningSide('');
      setBusy(false);
    };
  }, [open]);

  if (!open) return null;

  const speak = (str, bcp47) => {
    if (!('speechSynthesis' in window) || !str) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(str);
      u.lang = bcp47;
      window.speechSynthesis.speak(u);
    } catch {}
  };

  const runTranslate = async (sourceText, targetLang) => {
    if (!sourceText.trim()) return;
    setBusy(true);
    setError('');
    const session = sessionRef.current;
    try {
      const res = await translateWithAi({ text: sourceText.trim(), targetLangName: targetLang.name });
      if (session !== sessionRef.current) return;
      setTranslated(res);
      speak(res, targetLang.code);
    } catch (err) {
      if (session === sessionRef.current) setError(err.message === 'NO_KEY' ? 'Подключите ключ в Kira AI' : err.message);
    } finally {
      if (session === sessionRef.current) setBusy(false);
    }
  };

  const startSpeech = (side) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setError('Голосовой ввод не поддерживается в этом браузере. Введите текст вручную.');
      return;
    }
    if (listeningSide) {
      recRef.current?.stop?.();
      setListeningSide('');
      return;
    }
    const src = side === 'A' ? langA : langB;
    const dst = side === 'A' ? langB : langA;
    const rec = new SR();
    rec.lang = src.code;
    rec.interimResults = true;
    let finalStr = '';
    rec.onresult = (e) => {
      finalStr = Array.from(e.results).map((r) => r[0]?.transcript || '').join('');
      setText(finalStr);
    };
    rec.onend = () => {
      setListeningSide('');
      if (finalStr.trim()) runTranslate(finalStr, dst);
    };
    rec.onerror = (event) => {
      setListeningSide('');
      setError(`Ошибка распознавания речи: ${event.error || 'неизвестная ошибка'}`);
    };
    recRef.current = rec;
    setListeningSide(side);
    try { rec.start(); } catch (err) { setListeningSide(''); setError(`Не удалось начать запись: ${err.message}`); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-white dark:bg-yd-darkCard rounded-3xl border border-zinc-200 dark:border-orange-500/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Languages className="w-4 h-4 text-yd-yellow" />
            Живой голосовой переводчик Kira
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <select
              value={langA.code}
              onChange={(e) => setLangA(LANGS.find((l) => l.code === e.target.value) || LANGS[0])}
              className="flex-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-xs font-bold outline-none"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
            <button
              onClick={() => {
                const tmp = langA;
                setLangA(langB);
                setLangB(tmp);
              }}
              className="p-2 rounded-xl bg-yd-yellow/15 text-yd-yellow hover:bg-yd-yellow hover:text-zinc-950 transition"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
            <select
              value={langB.code}
              onChange={(e) => setLangB(LANGS.find((l) => l.code === e.target.value) || LANGS[1])}
              className="flex-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-xs font-bold outline-none"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => startSpeech('A')}
              className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-bold transition ${
                listeningSide === 'A'
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950'
              }`}
            >
              {listeningSide === 'A' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              Говорить ({langA.short})
            </button>
            <button
              onClick={() => startSpeech('B')}
              className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-bold transition ${
                listeningSide === 'B'
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 text-white border border-zinc-700'
              }`}
            >
              {listeningSide === 'B' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              Собеседник ({langB.short})
            </button>
          </div>

          <div className="space-y-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              placeholder="Или введите текст вручную..."
              className="w-full px-3.5 py-2.5 text-sm rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-yd-yellow resize-none"
            />
            <button
              onClick={() => runTranslate(text, langB)}
              disabled={busy || !text.trim()}
              className="w-full py-2 rounded-xl bg-zinc-900 dark:bg-white/10 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Перевести на {langB.name}
            </button>
          </div>

          {error && <div className="text-xs text-red-400 bg-red-950/40 px-3 py-2 rounded-xl">{error}</div>}

          {translated && (
            <div className="p-4 rounded-2xl bg-yd-yellow/10 border border-yd-yellow/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-yd-yellow">Перевод</span>
                <button
                  onClick={() => speak(translated, langB.code)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yd-yellow text-zinc-950 text-[11px] font-bold"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Озвучить
                </button>
              </div>
              <div className="text-base font-semibold leading-relaxed">{translated}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
