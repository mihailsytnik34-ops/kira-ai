import React, { useRef, useState, useEffect } from 'react';
import { X, RotateCw, FlipHorizontal2, FlipVertical2, Save, Loader2, SlidersHorizontal } from 'lucide-react';
import { formatBytes } from '../utils/format';

const FILTERS = [
  { id: 'none', label: 'Оригинал', css: '' },
  { id: 'bw', label: 'Ч/Б', css: 'grayscale(100%)' },
  { id: 'warm', label: 'Тёплый', css: 'sepia(30%) saturate(130%)' },
  { id: 'cool', label: 'Холодный', css: 'hue-rotate(190deg) saturate(110%) contrast(105%)' },
  { id: 'vivid', label: 'Сочный', css: 'saturate(155%) contrast(112%)' },
  { id: 'vintage', label: 'Винтаж', css: 'sepia(55%) contrast(95%) brightness(105%)' }
];

const CROPS = [
  { id: 'free', label: 'Полное', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 }
];

export function PhotoEditorModal({ open, item, imageUrl, onClose, onSaveFile }) {
  const canvasRef = useRef(null);
  const [imgObj, setImgObj] = useState(null);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [filterId, setFilterId] = useState('none');
  const [cropId, setCropId] = useState('free');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [quality, setQuality] = useState(88);
  const [estSize, setEstSize] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !imageUrl) {
      setImgObj(null);
      return;
    }
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setFilterId('none');
    setCropId('free');
    setBrightness(100);
    setContrast(100);
    setQuality(88);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setImgObj(img);
    img.src = imageUrl;
  }, [open, imageUrl]);

  useEffect(() => {
    if (!imgObj || !canvasRef.current) return;
    const c = canvasRef.current;

    const swapped = rotation % 180 !== 0;
    const rawW = swapped ? imgObj.height : imgObj.width;
    const rawH = swapped ? imgObj.width : imgObj.height;

    const crop = CROPS.find((cr) => cr.id === cropId);
    let outW = rawW;
    let outH = rawH;
    if (crop?.ratio) {
      if (rawW / rawH > crop.ratio) {
        outW = Math.round(rawH * crop.ratio);
      } else {
        outH = Math.round(rawW / crop.ratio);
      }
    }

    // Cap to sensible max resolution for smooth editing & storage savings
    const maxDim = 2200;
    const scale = Math.min(1, maxDim / Math.max(outW, outH));
    c.width = Math.max(1, Math.round(outW * scale));
    c.height = Math.max(1, Math.round(outH * scale));

    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    const presetCss = FILTERS.find((f) => f.id === filterId)?.css || '';
    ctx.filter = `${presetCss} brightness(${brightness}%) contrast(${contrast}%)`.trim();
    ctx.drawImage(
      imgObj,
      (-imgObj.width * scale) / 2,
      (-imgObj.height * scale) / 2,
      imgObj.width * scale,
      imgObj.height * scale
    );
    ctx.restore();

    const timer = setTimeout(() => {
      c.toBlob((b) => {
        if (b) setEstSize(b.size);
      }, 'image/jpeg', quality / 100);
    }, 120);

    return () => clearTimeout(timer);
  }, [imgObj, rotation, flipH, flipV, filterId, cropId, brightness, contrast, quality]);

  if (!open || !item) return null;

  const handleSave = async () => {
    if (!canvasRef.current || saving) return;
    setSaving(true);
    try {
      const blob = await new Promise((resolve) =>
        canvasRef.current.toBlob(resolve, 'image/jpeg', quality / 100)
      );
      const base = item.name.replace(/\.[^.]+$/, '');
      const newName = `${base}-ред.jpg`;
      await onSaveFile(new File([blob], newName, { type: 'image/jpeg' }));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-4xl bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm truncate">
            <SlidersHorizontal className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="truncate">Фоторедактор — {item.name}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleSave}
              disabled={saving || !imgObj}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-bold"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Сохранить копию
            </button>
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-zinc-950 flex items-center justify-center p-3 overflow-hidden min-h-[260px]">
          <canvas ref={canvasRef} className="max-w-full max-h-[48vh] object-contain rounded-xl shadow-lg" />
        </div>

        <div className="p-4 space-y-3 bg-zinc-50 dark:bg-zinc-900/80 border-t border-zinc-200 dark:border-zinc-800 overflow-y-auto max-h-[38vh]">
          {/* Transform & Crop */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-medium"
              >
                <RotateCw className="w-3.5 h-3.5" /> 90°
              </button>
              <button
                onClick={() => setFlipH((v) => !v)}
                className={`p-1.5 rounded-xl border text-xs ${
                  flipH ? 'bg-yd-yellow text-zinc-900 border-amber-400' : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700'
                }`}
                title="Отразить горизонтально"
              >
                <FlipHorizontal2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setFlipV((v) => !v)}
                className={`p-1.5 rounded-xl border text-xs ${
                  flipV ? 'bg-yd-yellow text-zinc-900 border-amber-400' : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700'
                }`}
                title="Отразить вертикально"
              >
                <FlipVertical2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              {CROPS.map((cr) => (
                <button
                  key={cr.id}
                  onClick={() => setCropId(cr.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                    cropId === cr.id
                      ? 'bg-yd-yellow text-zinc-900'
                      : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {cr.label}
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterId(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  filterId === f.id
                    ? 'bg-zinc-900 dark:bg-yd-yellow text-white dark:text-zinc-900 font-semibold'
                    : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between text-zinc-500">
                <span>Яркость</span>
                <span>{brightness}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={160}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-zinc-500">
                <span>Контраст</span>
                <span>{contrast}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={180}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-zinc-500">
                <span>Сжатие (качество)</span>
                <span>
                  {quality}% {estSize ? `≈ ${formatBytes(estSize)}` : ''}
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={98}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
