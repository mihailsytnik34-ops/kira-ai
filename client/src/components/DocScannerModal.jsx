import React, { useRef, useState, useEffect } from 'react';
import { X, Camera, Upload, RotateCw, Save, Loader2, ScanLine, PenTool } from 'lucide-react';
import { getSavedSignature, saveSignatureDataUrl } from '../utils/organizerStore';

export function DocScannerModal({ open, onClose, onSaveFile }) {
  const fileRef = useRef(null);
  const canvasRef = useRef(null);
  const sigPadRef = useRef(null);
  const [imgObj, setImgObj] = useState(null);
  const [mode, setMode] = useState('bw');
  const [rotation, setRotation] = useState(0);
  const [contrast, setContrast] = useState(145);
  const [brightness, setBrightness] = useState(112);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);

  // Signature overlay
  const [signatureUrl, setSignatureUrl] = useState(getSavedSignature);
  const [sigImg, setSigImg] = useState(null);
  const [stampSignature, setStampSignature] = useState(false);
  const [stampDate, setStampDate] = useState(false);
  const [drawingSig, setDrawingSig] = useState(false);
  const sigDrawingRef = useRef(false);

  useEffect(() => {
    if (!signatureUrl) {
      setSigImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setSigImg(img);
    img.src = signatureUrl;
  }, [signatureUrl]);

  useEffect(() => {
    if (open) {
      setFileName(`Скан-${new Date().toISOString().slice(0, 10)}.jpg`);
      setSignatureUrl(getSavedSignature());
    } else {
      setImgObj(null);
      setRotation(0);
      setStampSignature(false);
      setStampDate(false);
      setDrawingSig(false);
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

    // Stamp signature + date on bottom-right
    if (stampSignature && sigImg) {
      const sw = Math.round(c.width * 0.28);
      const sh = Math.round((sigImg.height / Math.max(1, sigImg.width)) * sw);
      ctx.drawImage(sigImg, c.width - sw - 36, c.height - sh - 46, sw, sh);
    }
    if (stampDate) {
      ctx.font = `bold ${Math.max(18, Math.round(c.width * 0.022))}px sans-serif`;
      ctx.fillStyle = '#1e3a8a';
      ctx.fillText(new Date().toLocaleDateString('ru-RU'), c.width - 170, c.height - 20);
    }
  }, [imgObj, mode, rotation, contrast, brightness, stampSignature, stampDate, sigImg]);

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

  const getSigPos = (e) => {
    const c = sigPadRef.current;
    const rect = c.getBoundingClientRect();
    const pt = e.touches ? e.touches[0] : e;
    return { x: ((pt.clientX - rect.left) / rect.width) * c.width, y: ((pt.clientY - rect.top) / rect.height) * c.height };
  };

  const saveDrawnSignature = () => {
    if (!sigPadRef.current) return;
    const url = sigPadRef.current.toDataURL('image/png');
    saveSignatureDataUrl(url);
    setSignatureUrl(url);
    setStampSignature(true);
    setDrawingSig(false);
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
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-2xl bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-orange-500/25 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ScanLine className="w-4 h-4 text-yd-yellow" />
            Скан документов + Личная подпись
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePickFile} />

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!imgObj ? (
            <div className="py-12 flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl text-center px-4">
              <div className="w-16 h-16 rounded-2xl bg-yd-yellow/15 flex items-center justify-center mb-3">
                <Camera className="w-8 h-8 text-yd-yellow" />
              </div>
              <div className="font-bold text-sm mb-1">Сфотографируйте документ или выберите фото</div>
              <p className="text-xs text-zinc-500 max-w-sm mb-5">
                Осветляет бумагу, убирает EXIF/GPS-метаданные, позволяет наложить личную подпись + дату и сохранить на Диск.
              </p>
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 font-bold text-sm shadow-sm"
              >
                <Camera className="w-4 h-4" /> Сделать скан / Выбрать фото
              </button>
            </div>
          ) : (
            <>
              <div className="bg-zinc-950 rounded-2xl p-3 flex items-center justify-center max-h-[42vh] overflow-hidden">
                <canvas ref={canvasRef} className="max-w-full max-h-[40vh] object-contain rounded-lg" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'bw', label: 'Ч/Б Скан' },
                    { id: 'color', label: 'Цветной' },
                    { id: 'original', label: 'Оригинал' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setMode(m.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                        mode === m.id ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-medium"
                  >
                    <RotateCw className="w-3.5 h-3.5" /> Повернуть
                  </button>
                  <button
                    onClick={() => {
                      if (signatureUrl) setStampSignature((v) => !v);
                      else setDrawingSig(true);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold ${
                      stampSignature ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800'
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" /> {stampSignature ? 'Подпись ✓' : 'Подписать'}
                  </button>
                  <button
                    onClick={() => setDrawingSig((v) => !v)}
                    className="px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs"
                  >
                    {signatureUrl ? 'Новая подпись' : 'Нарисовать'}
                  </button>
                  <button
                    onClick={() => setStampDate((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold ${
                      stampDate ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800'
                    }`}
                  >
                    Дата {stampDate ? '✓' : ''}
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs"
                  >
                    <Upload className="w-3.5 h-3.5" /> Другое
                  </button>
                </div>
              </div>

              {/* Signature drawing pad */}
              {drawingSig && (
                <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-orange-500/30 space-y-2">
                  <div className="text-xs font-bold text-yd-yellow">Нарисуйте вашу подпись (пальцем или мышкой):</div>
                  <canvas
                    ref={sigPadRef}
                    width={520}
                    height={150}
                    onMouseDown={(e) => {
                      sigDrawingRef.current = true;
                      const ctx = sigPadRef.current.getContext('2d');
                      const p = getSigPos(e);
                      ctx.beginPath();
                      ctx.moveTo(p.x, p.y);
                      ctx.strokeStyle = '#1e3a8a';
                      ctx.lineWidth = 4;
                      ctx.lineCap = 'round';
                    }}
                    onMouseMove={(e) => {
                      if (!sigDrawingRef.current) return;
                      const ctx = sigPadRef.current.getContext('2d');
                      const p = getSigPos(e);
                      ctx.lineTo(p.x, p.y);
                      ctx.stroke();
                    }}
                    onMouseUp={() => { sigDrawingRef.current = false; }}
                    onTouchStart={(e) => {
                      sigDrawingRef.current = true;
                      const ctx = sigPadRef.current.getContext('2d');
                      const p = getSigPos(e);
                      ctx.beginPath();
                      ctx.moveTo(p.x, p.y);
                      ctx.strokeStyle = '#1e3a8a';
                      ctx.lineWidth = 4;
                      ctx.lineCap = 'round';
                    }}
                    onTouchMove={(e) => {
                      if (!sigDrawingRef.current) return;
                      const ctx = sigPadRef.current.getContext('2d');
                      const p = getSigPos(e);
                      ctx.lineTo(p.x, p.y);
                      ctx.stroke();
                    }}
                    onTouchEnd={() => { sigDrawingRef.current = false; }}
                    className="w-full h-28 bg-white rounded-xl border border-zinc-300 touch-none cursor-crosshair"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => sigPadRef.current?.getContext('2d')?.clearRect(0, 0, 520, 150)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-xs"
                    >
                      Очистить
                    </button>
                    <button onClick={saveDrawnSignature} className="px-3.5 py-1.5 rounded-lg bg-yd-yellow text-zinc-950 text-xs font-bold">
                      Сохранить и наложить
                    </button>
                  </div>
                </div>
              )}

              {mode !== 'original' && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-zinc-500">Контраст: {contrast}%</span>
                    <input type="range" min={100} max={220} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-orange-500" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-zinc-500">Осветление: {brightness}%</span>
                    <input type="range" min={85} max={150} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-orange-500" />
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold"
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
