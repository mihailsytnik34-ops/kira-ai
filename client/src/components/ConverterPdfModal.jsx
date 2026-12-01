import React, { useState, useRef } from 'react';
import { X, FileOutput, Image as ImageIcon, ShieldCheck, Upload, Loader2, Trash2 } from 'lucide-react';
import { api } from '../api';
import { convertOrStripImageBlob, buildPdfFromImageFiles } from '../utils/mediaTools';

export function ConverterPdfModal({ open, onClose, diskImages = [], onSaveFile }) {
  const [tab, setTab] = useState('pdf'); // pdf | convert
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [pdfName, setPdfName] = useState(() => `Документ-${new Date().toISOString().slice(0, 10)}.pdf`);
  const [targetFormat, setTargetFormat] = useState('image/webp');
  const [quality, setQuality] = useState(88);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const inputRef = useRef(null);

  if (!open) return null;

  const addDiskImage = async (item) => {
    try {
      const url = await api.resolveFileUrl(item);
      const resp = await fetch(url);
      const blob = await resp.blob();
      const file = new File([blob], item.name, { type: blob.type || item.mimeType || 'image/jpeg' });
      setSelectedFiles((prev) => [...prev, file]);
    } catch {}
  };

  const handleBuildPdf = async () => {
    if (!selectedFiles.length || busy) return;
    setBusy(true);
    setStatus('');
    try {
      const pdfFile = await buildPdfFromImageFiles(selectedFiles, pdfName);
      await onSaveFile(pdfFile);
      setStatus(`✓ Собран PDF «${pdfFile.name}» (${selectedFiles.length} стр.) и сохранён на Диск!`);
      setSelectedFiles([]);
    } catch (err) {
      setStatus(`Ошибка: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConvert = async () => {
    if (!selectedFiles.length || busy) return;
    setBusy(true);
    setStatus('');
    try {
      let done = 0;
      for (const f of selectedFiles) {
        const out = await convertOrStripImageBlob(f, {
          format: targetFormat,
          quality: quality / 100,
          fileName: `${f.name.replace(/\.[^.]+$/, '')}-clean`
        });
        await onSaveFile(out);
        done++;
      }
      setStatus(`✓ Конвертировано и очищено от EXIF/GPS: ${done} ф. — сохранено на Диск!`);
      setSelectedFiles([]);
    } catch (err) {
      setStatus(`Ошибка: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-2xl bg-white dark:bg-yd-darkCard rounded-3xl border border-zinc-200 dark:border-orange-500/25 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <FileOutput className="w-4 h-4 text-yd-yellow" />
            Фото → PDF · Конвертер · Очистка EXIF/GPS
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('pdf')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                tab === 'pdf' ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
              }`}
            >
              📄 Собрать фото/сканы в 1 PDF
            </button>
            <button
              onClick={() => setTab('convert')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                tab === 'convert' ? 'bg-yd-yellow text-zinc-950' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
              }`}
            >
              🔄 Конвертер PNG/JPG/WebP + EXIF
            </button>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              if (list.length) setSelectedFiles((prev) => [...prev, ...list]);
              e.target.value = '';
            }}
          />

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-white/10 text-white text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5 text-yd-yellow" /> Выбрать с устройства
            </button>
            {diskImages.length > 0 && (
              <div className="w-full space-y-1.5 pt-1">
                <div className="text-[11px] text-zinc-500 font-semibold">Или добавьте фото с Kira Диска:</div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {diskImages.slice(0, 16).map((img) => (
                    <button
                      key={img.id}
                      onClick={() => addDiskImage(img)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:border-yd-yellow border border-transparent text-[11px] max-w-[180px]"
                    >
                      <ImageIcon className="w-3 h-3 text-yd-yellow shrink-0" />
                      <span className="truncate">{img.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Queue */}
          {selectedFiles.length > 0 && (
            <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-500">Выбрано файлов: {selectedFiles.length}</div>
              {selectedFiles.map((f, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 text-xs px-2 py-1 rounded-lg bg-white dark:bg-zinc-800">
                  <span className="truncate">
                    {idx + 1}. {f.name}
                  </span>
                  <button
                    onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'pdf' ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={pdfName}
                onChange={(e) => setPdfName(e.target.value)}
                placeholder="Имя PDF-файла"
                className="flex-1 px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
              />
              <button
                onClick={handleBuildPdf}
                disabled={busy || !selectedFiles.length}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold disabled:opacity-40"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Собрать PDF
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="text-zinc-500">
                  При конвертации автоматически стираются все скрытые GPS-координаты, модель камеры и EXIF-метаданные.
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={targetFormat}
                  onChange={(e) => setTargetFormat(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 outline-none"
                >
                  <option value="image/webp">WebP (лёгкий, современный)</option>
                  <option value="image/jpeg">JPEG (универсальный)</option>
                  <option value="image/png">PNG (без потерь)</option>
                </select>
                <label className="flex items-center gap-2 text-xs">
                  <span className="text-zinc-500 shrink-0">Качество {quality}%</span>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="flex-1 accent-orange-500"
                  />
                </label>
              </div>
              <button
                onClick={handleConvert}
                disabled={busy || !selectedFiles.length}
                className="w-full py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Конвертировать и очистить EXIF ({selectedFiles.length})
              </button>
            </div>
          )}

          {status && (
            <div className="p-3 rounded-xl bg-yd-yellow/15 text-xs font-semibold text-yd-yellow">
              {status}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
