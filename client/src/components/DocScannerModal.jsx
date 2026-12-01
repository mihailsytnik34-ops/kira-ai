import React, { useRef, useState, useEffect } from 'react';
import { X, Camera, Upload, RotateCw, Save, Loader2, ScanLine } from 'lucide-react';

export function DocScannerModal({ open, onClose, onSaveFile }) {
  const fileRef = useRef(null);
  const canvasRef = useRef(null);
  const [imgObj, setImgObj] = useState(null);
  const [mode, setMode] = useState('bw'); // bw | color | original
  const [rotation, setRotation] = useState(0);
  const [contrast, setContrast] = useState(145);
  const [brightness, setBrightness] = useState(112);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFileName(`Скан-${new Date().toISOString().slice(0, 10)}.jpg`);
    } else {
      setImgObj(null);
      setRotation(0);
    }
  }, [open]);

  useEffect(() => {
    if (!imgObj || !canvasRef.current) return;
    const c = canvasRef.current;
    const swapped = rotation % 180 !== 0;
    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(imgObj.width, imgObj.height));
    const w = Math.round(imgObj.width * scale);
    const h = Math.round(imgObj.height * scale);
    c.width = swapped ? h : w;
    c.height = swapped ? w : h;

    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);

    if (mode === 'bw') {
      ctx.filter = `grayscale(100%) contrast(${contrast}%) brightness(${brightness}%)`;
    } else if (mode === 'color') {
      ctx.filter = `contrast(${Math.round(contrast * 0.9)}%) brightness(${brightness}%) saturate(120%)`;
    } else {
      ctx.filter = 'none';
    }
    ctx.drawImage(imgObj, -w / 2, -h / 2, w, h);
    ctx.restore();
  }, [imgObj, mode, rotation, contrast, brightness]);

  if (!open) return null;

  const handlePickFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgObj(img);
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  const handleSave = async () => {
    if (!canvasRef.current || !imgObj || saving) return;
    setSaving(true);
    try {
      const blob = await new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/jpeg', 0.9));
      const cleanName = fileName.trim().endsWith('.jpg') ? fileName.trim() : `${fileName.trim() || 'Скан'}.jpg`;
      await onSaveFile(new File([blob], cleanName, { type: 'image/jpeg' }));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-2xl bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ScanLine className="w-4 h-4 text-amber-500" />
            Скан документов с камеры
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handlePickFile}
        />

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!imgObj ? (
            <div className="py-12 flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl text-center px-4">
              <div className="w-16 h-16 rounded-2xl bg-yd-yellow/20 flex items-center justify-center mb-3">
                <Camera className="w-8 h-8 text-amber-500" />
              </div>
              <div className="font-bold text-sm mb-1">Сфотографируйте документ или выберите фото</div>
              <p className="text-xs text-zinc-500 max-w-sm mb-5">
                Автоматически осветляет бумагу, усиливает контраст текста как на офисном сканере и сохраняет на Kira Диск.
              </p>
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm shadow-sm"
              >
                <Camera className="w-4 h-4" /> Сделать скан / Выбрать фото
              </button>
            </div>
          ) : (
            <>
              <div className="bg-zinc-950 rounded-2xl p-3 flex items-center justify-center max-h-[45vh] overflow-hidden">
                <canvas ref={canvasRef} className="max-w-full max-h-[42vh] object-contain rounded-lg" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'bw', label: 'Ч/Б Скан' },
                    { id: 'color', label: 'Цветной скан' },
                    { id: 'original', label: 'Оригинал' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setMode(m.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        mode === m.id
                          ? 'bg-yd-yellow text-zinc-900'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-medium"
                  >
                    <RotateCw className="w-3.5 h-3.5" /> Повернуть
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-medium"
                  >
                    <Upload className="w-3.5 h-3.5" /> Другое фото
                  </button>
                </div>
              </div>

              {mode !== 'original' && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-zinc-500">Контраст: {contrast}%</span>
                    <input
                      type="range"
                      min={100}
                      max={220}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-zinc-500">Осветление: {brightness}%</span>
                    <input
                      type="range"
                      min={85}
                      max={150}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
                />
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Сохранить скан
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
