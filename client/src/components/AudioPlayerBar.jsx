import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Repeat, Shuffle, X, Music } from 'lucide-react';
import { api } from '../api';

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function AudioPlayerBar({ track, playlist, onSelectTrack, onClose }) {
  const audioRef = useRef(null);
  const [src, setSrc] = useState('');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [shuffle, setShuffle] = useState(false);

  const currentIdx = playlist.findIndex((t) => t.id === track?.id);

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
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const handleNext = () => {
    if (!playlist.length) return;
    if (shuffle && playlist.length > 1) {
      let nextIdx = currentIdx;
      while (nextIdx === currentIdx) nextIdx = Math.floor(Math.random() * playlist.length);
      onSelectTrack(playlist[nextIdx]);
      return;
    }
    const next = playlist[(currentIdx + 1) % playlist.length];
    if (next) onSelectTrack(next);
  };

  const handlePrev = () => {
    if (!playlist.length) return;
    if (currentTime > 3 && audioRef.current) {
      audioRef.current.currentTime = 0;
      return;
    }
    const prev = playlist[(currentIdx - 1 + playlist.length) % playlist.length];
    if (prev) onSelectTrack(prev);
  };

  // Android/iOS lock-screen media controls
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
  }, [track?.id, currentIdx, playlist.length]);

  if (!track) return null;

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  return (
    <div className="fixed bottom-[62px] md:bottom-0 inset-x-0 z-30 bg-zinc-950/95 backdrop-blur-lg border-t border-white/10 text-white px-3 sm:px-6 py-2.5 shadow-2xl">
      <audio
        ref={audioRef}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (repeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
          } else if (playlist.length > 1) {
            handleNext();
          } else {
            setPlaying(false);
          }
        }}
      />

      <div className="max-w-6xl mx-auto flex items-center gap-3 sm:gap-5">
        {/* Track info */}
        <div className="flex items-center gap-2.5 min-w-0 w-36 sm:w-56 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center shrink-0">
            <Music className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold truncate">{track.name.replace(/\.[^.]+$/, '')}</div>
            <div className="text-[10px] text-zinc-400">
              {currentIdx >= 0 ? `Трек ${currentIdx + 1} из ${playlist.length}` : 'Kira Музыка'}
            </div>
          </div>
        </div>

        {/* Center controls & scrubber */}
        <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setShuffle((v) => !v)}
              title="Вперемешку"
              className={`hidden sm:block p-1.5 rounded-lg transition ${shuffle ? 'text-yd-yellow' : 'text-zinc-400 hover:text-white'}`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button onClick={handlePrev} title="Предыдущий" className="p-1.5 rounded-lg text-zinc-300 hover:text-white">
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 flex items-center justify-center shadow-md transition"
            >
              {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>
            <button onClick={handleNext} title="Следующий" className="p-1.5 rounded-lg text-zinc-300 hover:text-white">
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={() => setRepeat((v) => !v)}
              title="Повтор трека"
              className={`hidden sm:block p-1.5 rounded-lg transition ${repeat ? 'text-yd-yellow' : 'text-zinc-400 hover:text-white'}`}
            >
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

        {/* Volume & close */}
        <div className="flex items-center gap-2 shrink-0">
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
              className="w-20 h-1 accent-yd-yellow cursor-pointer"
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
