import React, { useRef, useState, useEffect } from 'react';
import { X, Eraser, Undo2, Trash2, Save, PenTool, Loader2 } from 'lucide-react';

const COLORS = ['#18181b', '#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#ffffff'];

export function SketchModal({ open, onClose, onSaveFile }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#18181b');
  const [size, setSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [darkPaper, setDarkPaper] = useState(false);
  const [history, setHistory] = useState([]);
  const [saving, setSaving] = useState(false);
  const [fileName, setFileName] = useState(() => `Набросок-${new Date().toISOString().slice(0, 10)}.png`);

  const fillBackground = (ctx, isDark) => {
    ctx.fillStyle = isDark ? '#18181b' : '#ffffff';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  };

  useEffect(() => {
    if (!open) return;
    setFileName(`Набросок-${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).replace(':', '-')}.png`);
    setTimeout(() => {
      const c = canvasRef.current;
      if (!c) return;
      c.width = 1000;
      c.height = 680;
      const ctx = c.getContext('2d');
      fillBackground(ctx, darkPaper);
      setHistory([c.toDataURL('image/png')]);
    }, 30);
  }, [open]);

  if (!open) return null;

  const getCoords = (e) => {
    const c = canvasRef.current;
    const rect = c.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * c.width,
      y: ((clientY - rect.top) / rect.height) * c.height
    };
  };

  const startDraw = (e) => {
    e.preventDefault();
    const c = canvasRef.current;
    const ctx = c.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraser ? (darkPaper ? '#18181b' : '#ffffff') : color;
    ctx.lineWidth = eraser ? size * 4 : size;
    setDrawing(true);
  };

  const moveDraw = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const c = canvasRef.current;
    const ctx = c.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawing) return;
    setDrawing(false);
    const c = canvasRef.current;
    if (c) {
      setHistory((prev) => [...prev.slice(-14), c.toDataURL('image/png')]);
    }
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const next = history.slice(0, -1);
    setHistory(next);
    const img = new Image();
    img.onload = () => {
      const c = canvasRef.current;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = next[next.length - 1];
  };

  const handleClear = (nextDark = darkPaper) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    fillBackground(ctx, nextDark);
    setHistory([c.toDataURL('image/png')]);
  };

  const handleSave = async () => {
    const c = canvasRef.current;
    if (!c || saving) return;
    setSaving(true);
    try {
      const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
      const cleanName = fileName.trim().endsWith('.png') ? fileName.trim() : `${fileName.trim() || 'Набросок'}.png`;
      const file = new File([blob], cleanName, { type: 'image/png' });
      await onSaveFile(file);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-4xl bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-amber-500" />
            <span className="font-bold text-sm">Рисовалка и наброски</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="w-40 sm:w-52 px-2.5 py-1 text-xs rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 outline-none"
            />
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 text-xs font-semibold"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              На Диск
            </button>
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setColor(c);
                  setEraser(false);
                }}
                className={`w-6 h-6 rounded-full border-2 transition ${
                  !eraser && color === c ? 'scale-110 border-amber-500' : 'border-zinc-300 dark:border-zinc-600'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="range"
              min={1}
              max={20}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="w-20 accent-amber-400"
              title="Толщина кисти"
            />
            <button
              onClick={() => setEraser((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                eraser ? 'bg-amber-400 text-zinc-900' : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" /> Ластик
            </button>
            <button
              onClick={() => {
                const next = !darkPaper;
                setDarkPaper(next);
                if (next && color === '#18181b') setColor('#ffffff');
                if (!next && color === '#ffffff') setColor('#18181b');
                handleClear(next);
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
            >
              {darkPaper ? 'Белый лист' : 'Тёмный лист'}
            </button>
            <button
              onClick={handleUndo}
              disabled={history.length <= 1}
              className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
              title="Отменить"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleClear(darkPaper)}
              className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-red-500"
              title="Очистить"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 p-3 bg-zinc-200/70 dark:bg-zinc-950 flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={moveDraw}
            onTouchEnd={endDraw}
            className="w-full h-full max-h-[64vh] object-contain rounded-xl shadow-md touch-none cursor-crosshair bg-white"
          />
        </div>
      </div>
    </div>
  );
}
