import React, { useState, useEffect, useRef } from 'react';
import { PhoneOff, Mic, MicOff, Sparkles, Volume2 } from 'lucide-react';
import { callAiProvider, extractActionFromReply } from '../utils/aiProviders';

export function VoiceCallModal({ open, config, diskContext, onExecuteActions, onLogExchange, onClose }) {
  const [phase, setPhase] = useState('idle'); // idle | listening | thinking | speaking
  const [caption, setCaption] = useState('Нажми на сферу и говори — Кира слушает');
  const [userHeard, setUserHeard] = useState('');
  const [muted, setMuted] = useState(false);

  const historyRef = useRef([]);
  const recRef = useRef(null);
  const activeRef = useRef(false);

  const stopAll = () => {
    activeRef.current = false;
    try {
      recRef.current?.stop?.();
    } catch {}
    try {
      window.speechSynthesis?.cancel?.();
    } catch {}
  };

  useEffect(() => {
    if (!open) {
      stopAll();
      return;
    }
    activeRef.current = true;
    setPhase('idle');
    setCaption('Голосовой режим активен. Говори — я слушаю!');
    setUserHeard('');
    const t = setTimeout(() => {
      if (activeRef.current && !muted) startListening();
    }, 350);
    return () => {
      clearTimeout(t);
      stopAll();
    };
  }, [open]);

  const speakAndContinue = (text) => {
    if (!activeRef.current) return;
    const clean = text.replace(/[*_`#⬡▸✓]/g, '').replace(/\n+/g, '. ').trim();
    if (!('speechSynthesis' in window) || !clean) {
      setPhase('idle');
      if (activeRef.current && !muted) setTimeout(startListening, 600);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'ru-RU';
      u.rate = 1.05;
      u.onstart = () => setPhase('speaking');
      u.onend = () => {
        if (!activeRef.current) return;
        setPhase('idle');
        if (!muted) setTimeout(startListening, 450);
      };
      u.onerror = () => {
        if (!activeRef.current) return;
        setPhase('idle');
      };
      window.speechSynthesis.speak(u);
    } catch {
      setPhase('idle');
    }
  };

  const handleUtterance = async (spokenText) => {
    const q = spokenText.trim();
    if (!q || !activeRef.current) return;
    setUserHeard(q);
    setPhase('thinking');
    setCaption('Кира думает...');
    try {
      const rawReply = await callAiProvider({
        config,
        history: historyRef.current,
        userMessage: `${q}\n(Отвечай кратко и живо — 1–3 предложения, так как идёт голосовой разговор.)`,
        diskContext
      });
      const { cleanText, actions } = extractActionFromReply(rawReply);
      if (actions?.length && onExecuteActions) {
        await onExecuteActions(actions);
      }
      historyRef.current = [
        ...historyRef.current.slice(-10),
        { role: 'user', text: q },
        { role: 'assistant', text: cleanText }
      ];
      onLogExchange?.(q, cleanText);
      setCaption(cleanText);
      speakAndContinue(cleanText);
    } catch (err) {
      setCaption(`Ошибка: ${err.message}`);
      setPhase('idle');
    }
  };

  const startListening = () => {
    if (!activeRef.current) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setCaption('Голосовой ввод не поддерживается в этом браузере. Используйте Chrome на Android или ПК.');
      setPhase('idle');
      return;
    }
    try {
      window.speechSynthesis?.cancel?.();
      recRef.current?.stop?.();
    } catch {}

    let finalText = '';
    const rec = new SR();
    rec.lang = 'ru-RU';
    rec.interimResults = true;
    rec.continuous = false;

    rec.onstart = () => {
      setPhase('listening');
      setUserHeard('');
    };
    rec.onresult = (e) => {
      const combined = Array.from(e.results)
        .map((r) => r[0]?.transcript || '')
        .join('');
      finalText = combined;
      setUserHeard(combined);
    };
    rec.onend = () => {
      if (!activeRef.current) return;
      if (finalText.trim()) {
        handleUtterance(finalText);
      } else {
        setPhase('idle');
      }
    };
    rec.onerror = () => {
      if (activeRef.current) setPhase('idle');
    };
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setPhase('idle');
    }
  };

  if (!open) return null;

  const orbColor =
    phase === 'listening'
      ? 'from-emerald-400 via-teal-400 to-cyan-500 shadow-emerald-500/40'
      : phase === 'thinking'
      ? 'from-violet-500 via-fuchsia-500 to-amber-400 shadow-violet-500/40'
      : phase === 'speaking'
      ? 'from-amber-300 via-yellow-400 to-orange-400 shadow-amber-400/50'
      : 'from-zinc-700 via-zinc-600 to-zinc-800 shadow-zinc-900/40';

  const statusText =
    phase === 'listening'
      ? 'Слушаю тебя...'
      : phase === 'thinking'
      ? 'Думаю...'
      : phase === 'speaking'
      ? 'Кира говорит...'
      : 'Нажми на сферу, чтобы говорить';

  return (
    <div className="fixed inset-0 z-[60] bg-zinc-950/95 backdrop-blur-xl text-white flex flex-col items-center justify-between p-6 select-none">
      {/* Top */}
      <div className="w-full max-w-md flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-yd-yellow text-zinc-900 flex items-center justify-center font-black">⬡</div>
          <div>
            <div className="text-sm font-bold flex items-center gap-1.5">
              Kira AI · Голосовой режим <Sparkles className="w-3.5 h-3.5 text-yd-yellow" />
            </div>
            <div className="text-[11px] text-zinc-400">Hands-Free диалог</div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-medium text-zinc-300">
          {statusText}
        </span>
      </div>

      {/* Center Animated Orb */}
      <div className="flex flex-col items-center gap-8 max-w-lg text-center">
        <button
          onClick={() => {
            if (phase === 'speaking' || phase === 'idle') {
              setMuted(false);
              startListening();
            } else if (phase === 'listening') {
              try {
                recRef.current?.stop?.();
              } catch {}
            }
          }}
          className="relative group focus:outline-none"
        >
          <div className={`w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-gradient-to-tr ${orbColor} shadow-2xl animate-orb flex items-center justify-center transition-all duration-500`}>
            <div className="w-28 h-28 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center">
              {phase === 'speaking' ? (
                <Volume2 className="w-12 h-12 text-white" />
              ) : (
                <Mic className="w-12 h-12 text-white" />
              )}
            </div>
          </div>
        </button>

        <div className="space-y-2 min-h-[96px]">
          {userHeard && (
            <div className="text-xs text-emerald-300/90 italic">«{userHeard}»</div>
          )}
          <div className="text-sm sm:text-base text-zinc-100 leading-relaxed max-h-36 overflow-y-auto px-2">
            {caption}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-5 pb-4">
        <button
          onClick={() => {
            const next = !muted;
            setMuted(next);
            if (next) {
              try {
                recRef.current?.stop?.();
              } catch {}
              setPhase('idle');
            } else {
              startListening();
            }
          }}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition ${
            muted ? 'bg-amber-400 text-zinc-900' : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
          title={muted ? 'Включить микрофон' : 'Выключить микрофон'}
        >
          {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>

        <button
          onClick={() => {
            stopAll();
            onClose();
          }}
          className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-500/30 active:scale-95 transition"
          title="Завершить голосовой разговор"
        >
          <PhoneOff className="w-7 h-7" />
        </button>
      </div>
    </div>
  );
}
