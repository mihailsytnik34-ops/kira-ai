import React, { useState, useRef, useEffect } from 'react';
import { X, Mic, Square, Sparkles, Save, Loader2, FileText, Volume2 } from 'lucide-react';
import { transcribeWithGroqWhisper } from '../utils/aiProviders';

export function VoiceRecorderModal({ open, onClose, onSaveAudioFile, onSaveTranscriptNote, onSendToKira }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [transcript, setTranscript] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const mediaRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!open) {
      stopRecording();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(null);
      setAudioUrl('');
      setTranscript('');
      setSeconds(0);
      setError('');
    }
  }, [open]);

  const startRecording = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setAudioBlob(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (err) {
      setError('Не удалось получить доступ к микрофону. Разрешите микрофон в браузере.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRef.current && mediaRef.current.state !== 'inactive') {
      mediaRef.current.stop();
    }
    setRecording(false);
  };

  if (!open) return null;

  const fmtTime = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const handleTranscribe = async () => {
    if (!audioBlob || transcribing) return;
    setError('');
    setTranscribing(true);
    try {
      const text = await transcribeWithGroqWhisper(audioBlob);
      setTranscript(text || '(Речь не распознана)');
    } catch (err) {
      setError(err.message);
    } finally {
      setTranscribing(false);
    }
  };

  const handleSaveAudio = async () => {
    if (!audioBlob || saving) return;
    setSaving(true);
    try {
      const ext = audioBlob.type.includes('mp4') ? 'm4a' : 'webm';
      const stamp = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-');
      const file = new File([audioBlob], `Диктофон-${stamp}.${ext}`, { type: audioBlob.type || 'audio/webm' });
      await onSaveAudioFile(file);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNote = async () => {
    if (!transcript.trim() || saving) return;
    setSaving(true);
    try {
      const stamp = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-');
      await onSaveTranscriptNote(
        `Расшифровка-${stamp}.md`,
        `# Голосовая заметка (${new Date().toLocaleDateString('ru-RU')})\n\n${transcript.trim()}\n`
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Volume2 className="w-4 h-4 text-amber-500" />
            Диктофон + Whisper ИИ-расшифровка
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Recorder circle */}
          <div className="flex flex-col items-center justify-center py-4">
            <button
              onClick={recording ? stopRecording : startRecording}
              className={`w-20 h-20 rounded-full flex items-center justify-center shadow-xl transition active:scale-95 ${
                recording
                  ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                  : 'bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900'
              }`}
            >
              {recording ? <Square className="w-8 h-8 fill-current" /> : <Mic className="w-8 h-8" />}
            </button>
            <div className="mt-3 text-xl font-mono font-bold">{fmtTime(seconds)}</div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {recording ? 'Идёт запись... Нажмите для остановки' : 'Нажмите микрофон, чтобы записать голос'}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs">
              {error}
            </div>
          )}

          {audioUrl && (
            <div className="space-y-3 p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <audio src={audioUrl} controls className="w-full h-9" />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleTranscribe}
                  disabled={transcribing}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
                >
                  {transcribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {transcribing ? 'Whisper расшифровывает...' : 'Расшифровать (Whisper)'}
                </button>
                <button
                  onClick={handleSaveAudio}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Сохранить аудио
                </button>
              </div>
            </div>
          )}

          {transcript && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Расшифровка текста:</label>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none focus:border-amber-400"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSaveNote}
                  disabled={saving}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
                >
                  <FileText className="w-3.5 h-3.5" /> Сохранить заметкой (.md)
                </button>
                {onSendToKira && (
                  <button
                    onClick={() => {
                      onSendToKira(`Сделай краткий структурированный конспект и выдели главные задачи из моей голосовой записи:\n\n${transcript}`);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-yd-yellow text-zinc-900 text-xs font-bold"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Конспект у Киры
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
