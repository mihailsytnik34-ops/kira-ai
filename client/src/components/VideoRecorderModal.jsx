import React, { useState, useRef, useEffect } from 'react';
import { X, Video, Monitor, Square, Save, Loader2 } from 'lucide-react';

export function VideoRecorderModal({ open, onClose, onSaveFile }) {
  const [source, setSource] = useState('camera'); // camera | screen
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [videoBlob, setVideoBlob] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const liveVideoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const sessionRef = useRef(0);

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      setStopping(true);
      rec.stop();
    }
  };

  useEffect(() => {
    if (!open) return;
    const session = ++sessionRef.current;
    return () => {
      if (sessionRef.current === session) sessionRef.current++;
      if (timerRef.current) clearInterval(timerRef.current);
      const rec = recorderRef.current;
      if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch {} }
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      setStarting(false);
      setStopping(false);
      setRecording(false);
      setVideoBlob(null);
      setVideoUrl('');
      setSeconds(0);
      setError('');
    };
  }, [open]);

  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  useEffect(() => {
    if (recording && liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [recording]);

  if (!open) return null;

  const startRec = async () => {
    setError('');
    setStarting(true);
    const session = sessionRef.current;
    let stream;
    try {
      stream =
        source === 'screen'
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

      if (session !== sessionRef.current) { stream.getTracks().forEach(t => t.stop()); return; }
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (session !== sessionRef.current) return;
        streamRef.current = null;
        recorderRef.current = null;
        setStopping(false);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'video/webm' });
        setVideoBlob(blob);
        setVideoUrl(URL.createObjectURL(blob));
        setRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
      };
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (rec.state !== 'inactive') rec.stop();
      });

      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (err) {
      stream?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      if (session === sessionRef.current) setError(`Не удалось запустить запись: ${err.message}`);
    } finally {
      if (session === sessionRef.current) setStarting(false);
    }
  };

  const handleSave = async () => {
    if (!videoBlob || saving) return;
    setSaving(true);
    try {
      const stamp = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-');
      const ext = videoBlob.type.includes('mp4') ? 'mp4' : 'webm';
      const name = `${source === 'screen' ? 'Экран' : 'Видео-заметка'}-${stamp}.${ext}`;
      await onSaveFile(new File([videoBlob], name, { type: videoBlob.type || 'video/webm' }));
      onClose();
    } catch (err) {
      setError(`Не удалось сохранить запись: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-xl bg-white dark:bg-yd-darkCard rounded-3xl border border-zinc-200 dark:border-orange-500/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Video className="w-4 h-4 text-yd-yellow" />
            Запись экрана и видео-заметки
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!recording && (
            <div className="flex gap-2">
              <button
                onClick={() => setSource('camera')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold ${
                  source === 'camera' ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                }`}
              >
                <Video className="w-4 h-4" /> Камера
              </button>
              <button
                onClick={() => setSource('screen')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold ${
                  source === 'screen' ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                }`}
              >
                <Monitor className="w-4 h-4" /> Запись экрана (ПК)
              </button>
            </div>
          )}

          <div className="aspect-video bg-zinc-950 rounded-2xl overflow-hidden flex items-center justify-center">
            {recording ? (
              <video ref={liveVideoRef} muted playsInline className="w-full h-full object-contain" />
            ) : videoUrl ? (
              <video src={videoUrl} controls className="w-full h-full object-contain" />
            ) : (
              <div className="text-xs text-zinc-500">Нажмите «Начать запись» ниже</div>
            )}
          </div>

          {error && <div className="text-xs text-red-400 bg-red-950/40 px-3 py-2 rounded-xl">{error}</div>}

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-bold text-sm text-yd-yellow">{fmt(seconds)}</span>
            <div className="flex items-center gap-2">
              {recording ? (
                <button
                  onClick={stopRecording}
                  disabled={stopping}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> {stopping ? 'Остановка...' : 'Остановить'}
                </button>
              ) : (
                <button
                  onClick={startRec}
                  disabled={starting || stopping}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold"
                >
                  <Video className="w-3.5 h-3.5" /> {starting ? 'Запуск...' : 'Начать запись'}
                </button>
              )}

              {videoBlob && !recording && (
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  На Диск
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
