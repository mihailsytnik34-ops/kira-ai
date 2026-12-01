import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Repeat,
  Shuffle,
  X,
  Music,
  Sliders,
  Moon,
  ListMusic
} from 'lucide-react';
import { api } from '../api';
import { getPlaylists, createPlaylist, toggleTrackInPlaylist } from '../utils/organizerStore';

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const EQ_PRESETS = {
  flat: { label: 'Ровный', bass: 0, mid: 0, treble: 0 },
  bass: { label: 'Бас+', bass: 8, mid: -1, treble: 2 },
  vocal: { label: 'Вокал', bass: -2, mid: 6, treble: 3 },
  night: { label: 'Ночь', bass: -3, mid: 2, treble: -4 }
};

export function AudioPlayerBar({ track, playlist, onSelectTrack, onClose }) {
  const audioRef = useRef(null);
  const eqRef = useRef(null);
  const [src, setSrc] = useState('');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [eqPreset, setEqPreset] = useState('flat');
  const [sleepMin, setSleepMin] = useState(0);
  const [sleepLeft, setSleepLeft] = useState(0);
  const [showExtras, setShowExtras] = useState(false);
  const [playlists, setPlaylists] = useState(getPlaylists);
  const [newPlName, setNewPlName] = useState('');
  const [activePlId, setActivePlId] = useState('');

  const activeList = activePlId
    ? playlist.filter((t) => (playlists.find((p) => p.id === activePlId)?.trackIds || []).includes(t.id))
    : playlist;
  const effectiveList = activeList.length ? activeList : playlist;
  const currentIdx = effectiveList.findIndex((t) => t.id === track?.id);

  // Setup Web Audio 3-band EQ lazily on first preset change
  const applyEqPreset = (presetKey) => {
    setEqPreset(presetKey);
    const preset = EQ_PRESETS[presetKey] || EQ_PRESETS.flat;
    const el = audioRef.current;
    if (!el) return;
    try {
      if (!eqRef.current) {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = new AC();
        const srcNode = ctx.createMediaElementSource(el);
        const bass = ctx.createBiquadFilter();
        bass.type = 'lowshelf';
        bass.frequency.value = 180;
        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1200;
        const treble = ctx.createBiquadFilter();
        treble.type = 'highshelf';
        treble.frequency.value = 4500;
        srcNode.connect(bass).connect(mid).connect(treble).connect(ctx.destination);
        eqRef.current = { ctx, bass, mid, treble };
      }
      if (eqRef.current.ctx.state === 'suspended') eqRef.current.ctx.resume();
      eqRef.current.bass.gain.value = preset.bass;
      eqRef.current.mid.gain.value = preset.mid;
      eqRef.current.treble.gain.value = preset.treble;
    } catch {}
  };

  // Sleep timer countdown
  useEffect(() => {
    if (sleepLeft <= 0) return;
    const t = setInterval(() => {
      setSleepLeft((s) => {
        if (s <= 1) {
          audioRef.current?.pause();
          setSleepMin(0);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [sleepLeft > 0]);

  useEffect(() => {
    let active = true;
    if (!track) return;
    setCurrentTime(0);
    setDuration(0);
    api.resolveFileUrl(track).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [track?.id]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !src) return;
    el.src = src;
    el.volume = muted ? 0 : volume;
    el.play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  }, [src]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const handleNext = () => {
    if (!effectiveList.length) return;
    if (shuffle && effectiveList.length > 1) {
      let nextIdx = currentIdx;
      while (nextIdx === currentIdx) nextIdx = Math.floor(Math.random() * effectiveList.length);
      onSelectTrack(effectiveList[nextIdx]);
      return;
    }
    const next = effectiveList[(currentIdx + 1) % effectiveList.length];
    if (next) onSelectTrack(next);
  };

  const handlePrev = () => {
    if (!effectiveList.length) return;
    if (currentTime > 3 && audioRef.current) {
      audioRef.current.currentTime = 0;
      return;
    }
    const prev = effectiveList[(currentIdx - 1 + effectiveList.length) % effectiveList.length];
    if (prev) onSelectTrack(prev);
  };

  useEffect(() => {
    if (!track || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.name.replace(/\.[^.]+$/, ''),
        artist: 'Kira Диск',
        album: 'Личная фонотека'
      });
      navigator.mediaSession.setActionHandler('play', () => audioRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
      navigator.mediaSession.setActionHandler('nexttrack', handleNext);
    } catch {}
  }, [track?.id, currentIdx, effectiveList.length]);

  if (!track) return null;

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  return (
    <div className="fixed bottom-[62px] md:bottom-0 inset-x-0 z-30 bg-zinc-950/95 backdrop-blur-lg border-t border-orange-500/20 text-white px-3 sm:px-6 py-2.5 shadow-2xl">
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (repeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
          } else if (effectiveList.length > 1) {
            handleNext();
          } else {
            setPlaying(false);
          }
        }}
      />

      {/* Expandable EQ + Sleep Timer + Playlists drawer */}
      {showExtras && (
        <div className="max-w-6xl mx-auto mb-3 p-3 rounded-2xl bg-zinc-900 border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <div className="font-bold text-yd-yellow mb-1.5 flex items-center gap-1"><Sliders className="w-3.5 h-3.5" /> Эквалайзер</div>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(EQ_PRESETS).map(([k, p]) => (
                <button
                  key={k}
                  onClick={() => applyEqPreset(k)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    eqPreset === k ? 'bg-yd-yellow text-zinc-950' : 'bg-white/10 hover:bg-white/15'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-yd-yellow mb-1.5 flex items-center gap-1">
              <Moon className="w-3.5 h-3.5" /> Таймер сна {sleepLeft > 0 ? `(${fmtTime(sleepLeft)})` : ''}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 15, 30, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setSleepMin(m);
                    setSleepLeft(m * 60);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    sleepMin === m ? 'bg-yd-yellow text-zinc-950' : 'bg-white/10 hover:bg-white/15'
                  }`}
                >
                  {m === 0 ? 'Выкл' : `${m} мин`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-yd-yellow flex items-center gap-1"><ListMusic className="w-3.5 h-3.5" /> Плейлисты</div>
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setActivePlId('')}
                className={`px-2 py-0.5 rounded text-[11px] ${!activePlId ? 'bg-yd-yellow text-zinc-950 font-bold' : 'bg-white/10'}`}
              >
                Все ({playlist.length})
              </button>
              {playlists.map((p) => {
                const inPl = p.trackIds.includes(track.id);
                return (
                  <span key={p.id} className="inline-flex items-center rounded overflow-hidden bg-white/10 text-[11px]">
                    <button
                      onClick={() => setActivePlId(p.id)}
                      className={`px-2 py-0.5 ${activePlId === p.id ? 'bg-yd-yellow text-zinc-950 font-bold' : ''}`}
                    >
                      {p.name} ({p.trackIds.length})
                    </button>
                    <button
                      onClick={() => {
                        toggleTrackInPlaylist(p.id, track.id);
                        setPlaylists(getPlaylists());
                      }}
                      title={inPl ? 'Убрать текущий трек' : 'Добавить текущий трек'}
                      className="px-1.5 py-0.5 bg-white/10 hover:bg-yd-yellow hover:text-zinc-950 font-bold"
                    >
                      {inPl ? '✓' : '+'}
                    </button>
                  </span>
                );
              })}
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                value={newPlName}
                onChange={(e) => setNewPlName(e.target.value)}
                placeholder="Новый плейлист..."
                className="flex-1 px-2 py-1 rounded bg-zinc-800 text-[11px] outline-none"
              />
              <button
                onClick={() => {
                  if (!newPlName.trim()) return;
                  const pl = createPlaylist(newPlName);
                  toggleTrackInPlaylist(pl.id, track.id);
                  setPlaylists(getPlaylists());
                  setNewPlName('');
                }}
                className="px-2 py-1 rounded bg-yd-yellow text-zinc-950 text-[11px] font-bold"
              >
                Создать
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto flex items-center gap-3 sm:gap-5">
        <div className="flex items-center gap-2.5 min-w-0 w-32 sm:w-56 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shrink-0">
            <Music className="w-5 h-5 text-zinc-950" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold truncate">{track.name.replace(/\.[^.]+$/, '')}</div>
            <div className="text-[10px] text-zinc-400">
              {currentIdx >= 0 ? `Трек ${currentIdx + 1} из ${effectiveList.length}` : 'Kira Музыка'}
              {sleepLeft > 0 ? ` · 🌙 ${fmtTime(sleepLeft)}` : ''}
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={() => setShuffle((v) => !v)} title="Вперемешку" className={`hidden sm:block p-1.5 rounded-lg ${shuffle ? 'text-yd-yellow' : 'text-zinc-400 hover:text-white'}`}>
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button onClick={handlePrev} title="Предыдущий" className="p-1.5 rounded-lg text-zinc-300 hover:text-white">
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button onClick={togglePlay} className="w-9 h-9 rounded-full bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 flex items-center justify-center shadow-md">
              {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>
            <button onClick={handleNext} title="Следующий" className="p-1.5 rounded-lg text-zinc-300 hover:text-white">
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
            <button onClick={() => setRepeat((v) => !v)} title="Повтор трека" className={`hidden sm:block p-1.5 rounded-lg ${repeat ? 'text-yd-yellow' : 'text-zinc-400 hover:text-white'}`}>
              <Repeat className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-full flex items-center gap-2 text-[10px] text-zinc-400">
            <span className="w-8 text-right tabular-nums">{fmtTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCurrentTime(v);
                if (audioRef.current) audioRef.current.currentTime = v;
              }}
              className="flex-1 h-1 accent-yd-yellow cursor-pointer"
            />
            <span className="w-8 tabular-nums">{fmtTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setShowExtras((v) => !v)}
            title="Эквалайзер, плейлисты и таймер сна"
            className={`p-1.5 rounded-lg ${showExtras ? 'bg-yd-yellow text-zinc-950' : 'text-zinc-400 hover:text-white hover:bg-white/10'}`}
          >
            <Sliders className="w-4 h-4" />
          </button>
          <div className="hidden md:flex items-center gap-1.5">
            <button onClick={() => setMuted((v) => !v)} className="p-1.5 text-zinc-400 hover:text-white">
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="w-16 h-1 accent-yd-yellow cursor-pointer"
            />
          </div>
          <button onClick={onClose} title="Закрыть плеер" className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
