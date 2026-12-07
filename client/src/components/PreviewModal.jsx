import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Share2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Edit3,
  Save,
  Star,
  Music,
  Loader2,
  Check,
  Sparkles,
  Undo2,
  SlidersHorizontal,
  FolderArchive,
  FolderOutput,
  QrCode,
  History,
  ShieldCheck,
  Clock,
  Printer,
  Table2
} from 'lucide-react';
import JSZip from 'jszip';
import { api } from '../api';
import { formatBytes, formatDate } from '../utils/format';
import { runQuickTextAiAction } from '../utils/aiProviders';
import {
  getFileVersions,
  pushFileVersion,
  getFileExpiry,
  setFileExpiry
} from '../utils/organizerStore';
import { computeLineDiff, convertOrStripImageBlob } from '../utils/mediaTools';
import { FileIcon } from './FileIcon';
import { MarkdownRenderer } from './MarkdownRenderer';
import { CsvTableViewer } from './CsvTableViewer';
import { BookReaderView } from './BookReaderModal';

const AI_TEXT_BUTTONS = [
  { id: 'fix', label: 'Исправить ошибки' },
  { id: 'shorter', label: 'Короче' },
  { id: 'translate', label: 'Перевести RU↔EN' },
  { id: 'checklist', label: 'В чек-лист' },
  { id: 'continue', label: 'Дописать' }
];

export function PreviewModal({
  item,
  filesList,
  onClose,
  onNavigate,
  onShare,
  onToggleStar,
  onFileUpdated,
  onEditPhoto,
  onExtractZip,
  onOpenQr,
  onSaveCleanCopy,
  onOpenWikiLink,
  onAskKiraPrompt
}) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [textContent, setTextContent] = useState('');
  const [undoText, setUndoText] = useState(null);
  const [aiBusy, setAiBusy] = useState('');
  const [aiErr, setAiErr] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [mediaUrl, setMediaUrl] = useState('');

  // Wave-2 features inside PreviewModal
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState([]);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [expiryHours, setExpiryHours] = useState(0);
  const [exifStatus, setExifStatus] = useState('');
  const [csvTableMode, setCsvTableMode] = useState(true);

  // ZIP viewer state
  const [zipEntries, setZipEntries] = useState([]);
  const [zipLoading, setZipLoading] = useState(false);
  const [zipObj, setZipObj] = useState(null);
  const [zipExtracting, setZipExtracting] = useState(false);
  const [zipMsg, setZipMsg] = useState('');

  const previewableFiles = filesList.filter((f) => f.type === 'file');
  const currentIdx = previewableFiles.findIndex((f) => f.id === item?.id);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < previewableFiles.length - 1;

  const lowerName = (item?.name || '').toLowerCase();
  const isImage = item?.category === 'image';
  const isVideo = item?.category === 'video';
  const isAudio = item?.category === 'audio';
  const isPdf = item?.mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
  const isZip = item?.mimeType === 'application/zip' || lowerName.endsWith('.zip');
  const isBook = lowerName.endsWith('.fb2') || lowerName.endsWith('.epub');
  const isCsv = lowerName.endsWith('.csv');
  const isText = (item?.editable || isCsv) && !isImage && !isZip && !isBook;
  const isMarkdown = lowerName.endsWith('.md') || lowerName.endsWith('.markdown');

  useEffect(() => {
    let active = true;
    setMediaUrl('');
    if (item && (isImage || isVideo || isAudio || isPdf || isBook)) {
      api.resolveFileUrl(item).then((u) => {
        if (active) setMediaUrl(u);
      });
    }
    return () => {
      active = false;
    };
  }, [item?.id, isImage, isVideo, isAudio, isPdf, isBook]);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setEditing(false);
    setSavedNotice(false);
    setTextError('');
    setAiErr('');
    setUndoText(null);
    setZipEntries([]);
    setZipObj(null);
    setZipMsg('');
    setShowVersions(false);
    setSelectedVersion(null);
    setExifStatus('');
    setCsvTableMode(true);

    if (item) {
      setVersions(getFileVersions(item.id));
      const exp = getFileExpiry(item.id);
      setExpiryHours(exp ? Math.max(1, Math.round((exp - Date.now()) / 3600000)) : 0);
    }

    if (item && isText) {
      setTextLoading(true);
      api
        .getTextContent(item.id)
        .then((res) => setTextContent(res.content || ''))
        .catch((err) => setTextError(err.message))
        .finally(() => setTextLoading(false));
    }

    if (item && isZip) {
      setZipLoading(true);
      api
        .resolveFileUrl(item)
        .then((u) => fetch(u))
        .then((r) => r.arrayBuffer())
        .then((buf) => JSZip.loadAsync(buf))
        .then((z) => {
          setZipObj(z);
          setZipEntries(
            Object.values(z.files).map((f) => ({
              name: f.name,
              dir: f.dir,
              size: f._data?.uncompressedSize || 0
            }))
          );
        })
        .catch((err) => setZipMsg(`Не удалось открыть архив: ${err.message}`))
        .finally(() => setZipLoading(false));
    }
  }, [item?.id, isText, isZip]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (showVersions) setShowVersions(false);
        else if (editing) setEditing(false);
        else onClose();
      } else if (!editing && e.key === 'ArrowLeft' && hasPrev) {
        onNavigate(previewableFiles[currentIdx - 1]);
      } else if (!editing && e.key === 'ArrowRight' && hasNext) {
        onNavigate(previewableFiles[currentIdx + 1]);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && editing) {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, showVersions, hasPrev, hasNext, currentIdx, textContent]);

  if (!item) return null;

  const handleSave = async (overrideContent = null) => {
    const nextText = overrideContent !== null ? overrideContent : textContent;
    setSaving(true);
    try {
      // Snapshot the persisted content, not the edited draft.
      const previous = await api.getTextContent(item.id);
      pushFileVersion(item.id, previous.content, 'До сохранения');
      setVersions(getFileVersions(item.id));
      const res = await api.saveTextContent(item.id, nextText);
      setTextContent(nextText);
      setSavedNotice(true);
      setEditing(false);
      setUndoText(null);
      onFileUpdated?.(res.item);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setTextError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAiEdit = async (mode) => {
    if (!textContent.trim() || aiBusy) return;
    setAiBusy(mode);
    setAiErr('');
    try {
      setUndoText(textContent);
      const result = await runQuickTextAiAction({ mode, text: textContent });
      setTextContent(result);
    } catch (err) {
      setAiErr(err.message === 'NO_KEY' ? 'Сначала подключите бесплатный API-ключ в Kira AI' : err.message);
    } finally {
      setAiBusy('');
    }
  };

  const handleStripExif = async () => {
    if (!mediaUrl || !onSaveCleanCopy) return;
    setExifStatus('Очистка...');
    try {
      const resp = await fetch(mediaUrl);
      const blob = await resp.blob();
      const cleanFile = await convertOrStripImageBlob(blob, {
        format: 'image/jpeg',
        quality: 0.92,
        fileName: `${item.name.replace(/\.[^.]+$/, '')}-no-exif`
      });
      await onSaveCleanCopy(cleanFile);
      setExifStatus('✓ Копия без GPS/EXIF сохранена!');
      setTimeout(() => setExifStatus(''), 3500);
    } catch (err) {
      setExifStatus(`Ошибка: ${err.message}`);
    }
  };

  const handlePrintMarkdown = () => {
    const win = window.open('', '_blank', 'width=840,height=900');
    if (!win) return;
    const escaped = textContent
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    win.document.write(`<!doctype html><html><head><title>${item.name}</title><style>body{font-family:system-ui,sans-serif;max-width:740px;margin:40px auto;line-height:1.65;color:#111;white-space:pre-wrap;}</style></head><body><h1>${item.name}</h1><pre style="font-family:inherit;white-space:pre-wrap;">${escaped}</pre><script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  const handleDownloadZipEntry = async (entryName) => {
    if (!zipObj) return;
    const entry = zipObj.file(entryName);
    if (!entry) return;
    const blob = await entry.async('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = entryName.split('/').pop() || 'file';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleExtractAll = async () => {
    if (!zipObj || !onExtractZip || zipExtracting) return;
    setZipExtracting(true);
    setZipMsg('');
    try {
      const fileEntries = [];
      for (const entry of Object.values(zipObj.files)) {
        if (entry.dir) continue;
        const blob = await entry.async('blob');
        const baseName = entry.name.split('/').pop();
        if (baseName) {
          fileEntries.push(new File([blob], baseName, { type: blob.type || 'application/octet-stream' }));
        }
      }
      const folderName = item.name.replace(/\.zip$/i, '') || 'Распакованный архив';
      await onExtractZip(folderName, fileEntries);
      setZipMsg(`✓ Распаковано файлов: ${fileEntries.length} в папку «${folderName}»!`);
    } catch (err) {
      setZipMsg(`Ошибка распаковки: ${err.message}`);
    } finally {
      setZipExtracting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-md flex flex-col text-white">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-zinc-950/80 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
            <FileIcon item={item} size="sm" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{item.name}</div>
            <div className="text-xs text-zinc-400">
              {formatBytes(item.size)} · {formatDate(item.updatedAt)}
              {exifStatus && <span className="ml-2 text-yd-yellow font-semibold">{exifStatus}</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Auto-Expire TTL selector */}
          <label className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/8 text-[11px] text-zinc-300" title="Самоудаление файла в корзину через заданное время">
            <Clock className="w-3.5 h-3.5 text-yd-yellow" />
            <select
              value={expiryHours > 48 ? 168 : expiryHours > 0 ? 24 : 0}
              onChange={(e) => {
                const h = Number(e.target.value);
                setFileExpiry(item.id, h);
                setExpiryHours(h);
              }}
              className="bg-transparent outline-none text-[11px] cursor-pointer"
            >
              <option value={0} className="bg-zinc-900">Хранить всегда</option>
              <option value={24} className="bg-zinc-900">Удалить через 24ч</option>
              <option value={168} className="bg-zinc-900">Удалить через 7д</option>
            </select>
          </label>

          {isImage && (
            <>
              <div className="hidden sm:flex items-center gap-1 bg-white/8 rounded-xl p-1">
                <button onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))} className="p-1.5 rounded-lg hover:bg-white/15"><ZoomOut className="w-4 h-4" /></button>
                <span className="text-xs px-1 text-zinc-300 w-10 text-center">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))} className="p-1.5 rounded-lg hover:bg-white/15"><ZoomIn className="w-4 h-4" /></button>
                <button onClick={() => setRotation((r) => (r + 90) % 360)} className="p-1.5 rounded-lg hover:bg-white/15"><RotateCw className="w-4 h-4" /></button>
              </div>
              {onSaveCleanCopy && mediaUrl && (
                <button
                  onClick={handleStripExif}
                  title="Создать чистую копию без GPS-координат и EXIF"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Очистить EXIF</span>
                </button>
              )}
              {onEditPhoto && mediaUrl && (
                <button
                  onClick={() => onEditPhoto(item, mediaUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Редактор</span>
                </button>
              )}
            </>
          )}

          {isText && !textLoading && !textError && (
            <>
              {isCsv && (
                <button
                  onClick={() => setCsvTableMode((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium"
                >
                  <Table2 className="w-3.5 h-3.5 text-yd-yellow" />
                  {csvTableMode ? 'Текст' : 'Таблица'}
                </button>
              )}
              <button
                onClick={() => setShowVersions((v) => !v)}
                title="История версий (Time Machine) и Diff"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium ${
                  showVersions ? 'bg-yd-yellow text-zinc-950 font-bold' : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Версии ({versions.length})</span>
              </button>
              <button
                onClick={handlePrintMarkdown}
                title="Экспорт в PDF / Печать"
                className="p-2 rounded-xl hover:bg-white/10"
              >
                <Printer className="w-4 h-4" />
              </button>
              {onOpenQr && textContent.trim() && (
                <button onClick={() => onOpenQr(textContent.slice(0, 1000), item.name)} title="QR-код текста" className="p-2 rounded-xl hover:bg-white/10">
                  <QrCode className="w-4 h-4" />
                </button>
              )}
              {!isCsv || !csvTableMode ? (
                editing ? (
                  <button
                    onClick={() => handleSave()}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Сохранить</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium"
                  >
                    {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Edit3 className="w-3.5 h-3.5" />}
                    <span>{savedNotice ? 'Сохранено' : 'Редактировать'}</span>
                  </button>
                )
              ) : null}
            </>
          )}

          <button onClick={() => onToggleStar(item)} className="p-2 rounded-xl hover:bg-white/10">
            <Star className={`w-4 h-4 ${item.starred ? 'text-yd-yellow fill-yd-yellow' : 'text-zinc-300'}`} />
          </button>
          <button onClick={() => onShare(item)} className="p-2 rounded-xl hover:bg-white/10">
            <Share2 className="w-4 h-4" />
          </button>
          <button onClick={() => api.triggerFileDownload(item)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Скачать</span>
          </button>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/15 ml-1">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden p-4 sm:p-8">
        {hasPrev && (
          <button onClick={() => onNavigate(previewableFiles[currentIdx - 1])} className="absolute left-3 sm:left-5 z-10 w-11 h-11 rounded-full bg-black/50 hover:bg-black/80 border border-white/15 flex items-center justify-center">
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        {hasNext && (
          <button onClick={() => onNavigate(previewableFiles[currentIdx + 1])} className="absolute right-3 sm:right-5 z-10 w-11 h-11 rounded-full bg-black/50 hover:bg-black/80 border border-white/15 flex items-center justify-center">
            <ChevronRight className="w-6 h-6" />
          </button>
        )}

        {isImage && (
          <div className="max-w-full max-h-full overflow-auto flex items-center justify-center">
            {mediaUrl ? (
              <img src={mediaUrl} alt={item.name} style={{ transform: `scale(${zoom}) rotate(${rotation}deg)`, transition: 'transform 150ms ease' }} className="max-h-[80vh] max-w-[85vw] object-contain rounded-lg shadow-2xl select-none" />
            ) : <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />}
          </div>
        )}

        {isVideo && (mediaUrl ? <video key={item.id} src={mediaUrl} controls autoPlay className="max-h-[80vh] max-w-[88vw] rounded-2xl shadow-2xl bg-black" /> : <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />)}

        {isAudio && (
          <div className="w-full max-w-md bg-zinc-900 border border-white/10 rounded-3xl p-8 flex flex-col items-center text-center shadow-2xl">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center mb-5 shadow-lg">
              <Music className="w-12 h-12 text-zinc-950" />
            </div>
            <div className="text-lg font-semibold mb-1 break-all">{item.name}</div>
            <div className="text-xs text-zinc-400 mb-6">{formatBytes(item.size)}</div>
            {mediaUrl && <audio key={item.id} src={mediaUrl} controls autoPlay className="w-full" />}
          </div>
        )}

        {isPdf && (mediaUrl ? <iframe title={item.name} src={mediaUrl} className="w-full max-w-5xl h-[82vh] rounded-2xl bg-white shadow-2xl border border-white/10" /> : <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />)}

        {isBook && (
          <BookReaderView
            item={item}
            blobUrl={mediaUrl}
            onDiscussWithKira={(prompt) => {
              onClose();
              onAskKiraPrompt?.(prompt);
            }}
          />
        )}

        {isZip && (
          <div className="w-full max-w-2xl max-h-[80vh] bg-zinc-900 border border-white/10 rounded-3xl flex flex-col overflow-hidden shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <FolderArchive className="w-5 h-5 text-yd-yellow" />
                <div>
                  <div className="text-sm font-bold">Содержимое ZIP-архива</div>
                  <div className="text-[11px] text-zinc-400">Файлов: {zipEntries.filter((e) => !e.dir).length}</div>
                </div>
              </div>
              {onExtractZip && zipEntries.some((e) => !e.dir) && (
                <button onClick={handleExtractAll} disabled={zipExtracting} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yd-yellow text-zinc-950 text-xs font-bold">
                  {zipExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderOutput className="w-3.5 h-3.5" />}
                  Распаковать всё
                </button>
              )}
            </div>
            {zipMsg && <div className="mx-5 mt-3 px-3 py-2 rounded-xl bg-white/10 text-xs text-yd-yellow">{zipMsg}</div>}
            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              {zipLoading ? <div className="py-12 flex items-center justify-center gap-2 text-zinc-400 text-xs"><Loader2 className="w-4 h-4 animate-spin" /> Чтение...</div> : zipEntries.map((entry) => (
                <div key={entry.name} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-white/5 text-xs">
                  <span className={`truncate ${entry.dir ? 'text-yd-yellow font-semibold' : 'text-zinc-200'}`}>{entry.dir ? `📁 ${entry.name}` : `📄 ${entry.name}`}</span>
                  {!entry.dir && (
                    <button onClick={() => handleDownloadZipEntry(entry.name)} className="p-1 rounded-lg hover:bg-white/15 text-zinc-300"><Download className="w-3.5 h-3.5" /></button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {isText && (
          <div className="w-full max-w-5xl h-[80vh] bg-zinc-900 border border-white/10 rounded-2xl flex overflow-hidden shadow-2xl">
            {/* Main editor/viewer pane */}
            <div className="flex-1 flex flex-col min-w-0">
              {editing && !textLoading && !textError && (
                <div className="px-4 py-2.5 bg-zinc-900 border-b border-white/10 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-yd-yellow mr-1">
                    <Sparkles className="w-3.5 h-3.5" /> Kira ИИ:
                  </span>
                  {AI_TEXT_BUTTONS.map((btn) => (
                    <button key={btn.id} type="button" disabled={Boolean(aiBusy)} onClick={() => handleAiEdit(btn.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium disabled:opacity-40">
                      {aiBusy === btn.id && <Loader2 className="w-3 h-3 animate-spin" />}
                      {btn.label}
                    </button>
                  ))}
                  {undoText !== null && (
                    <button type="button" onClick={() => { setTextContent(undoText); setUndoText(null); }} className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yd-yellow/20 text-yd-yellow text-[11px] font-semibold">
                      <Undo2 className="w-3 h-3" /> Отменить ИИ
                    </button>
                  )}
                  {aiErr && <div className="w-full text-[11px] text-red-400 mt-1">{aiErr}</div>}
                </div>
              )}

              {textLoading ? (
                <div className="flex-1 flex items-center justify-center text-zinc-400 gap-2"><Loader2 className="w-5 h-5 animate-spin" /><span>Загрузка...</span></div>
              ) : textError ? (
                <div className="flex-1 flex items-center justify-center text-red-400 p-6">{textError}</div>
              ) : selectedVersion ? (
                /* Visual Green/Red Diff view */
                <div className="flex-1 flex flex-col overflow-hidden bg-zinc-950">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-900 border-b border-white/10 text-xs">
                    <span>Сравнение (Diff) с версией от {formatDate(selectedVersion.savedAt)}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          await handleSave(selectedVersion.content);
                          setSelectedVersion(null);
                        }}
                        className="px-3 py-1 rounded-lg bg-yd-yellow text-zinc-950 font-bold"
                      >
                        Откатиться к этой версии
                      </button>
                      <button onClick={() => setSelectedVersion(null)} className="px-2.5 py-1 rounded-lg bg-white/10">Закрыть Diff</button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-auto p-4 font-mono text-xs space-y-0.5">
                    {computeLineDiff(selectedVersion.content, textContent).map((row, idx) => (
                      <div
                        key={idx}
                        className={`px-2 py-0.5 rounded ${
                          row.type === 'add'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : row.type === 'del'
                            ? 'bg-red-500/20 text-red-300 line-through'
                            : 'text-zinc-400'
                        }`}
                      >
                        {row.type === 'add' ? '+ ' : row.type === 'del' ? '- ' : '  '}
                        {row.text || ' '}
                      </div>
                    ))}
                  </div>
                </div>
              ) : isCsv && csvTableMode ? (
                <CsvTableViewer key={item.id} content={textContent} onSave={(csvStr) => handleSave(csvStr)} />
              ) : editing ? (
                <textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} autoFocus spellCheck={false} className="flex-1 w-full p-5 sm:p-6 bg-zinc-950 text-zinc-100 font-mono text-sm leading-relaxed outline-none resize-none" />
              ) : isMarkdown ? (
                <MarkdownRenderer
                  content={textContent}
                  onOpenWikiLink={(target) => onOpenWikiLink?.(target)}
                  onToggleCheckbox={async (lineIdx, checked) => {
                    const lines = textContent.split('\n');
                    if (lines[lineIdx]) {
                      lines[lineIdx] = lines[lineIdx].replace(/\[([ xX])\]/, checked ? '[x]' : '[ ]');
                      await handleSave(lines.join('\n'));
                    }
                  }}
                />
              ) : (
                <pre className="flex-1 overflow-auto p-5 sm:p-7 font-mono text-[13.5px] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words">
                  {textContent || <span className="text-zinc-500 italic">(Пустой файл)</span>}
                </pre>
              )}
            </div>

            {/* Version History Sidebar (Time Machine) */}
            {showVersions && (
              <div className="w-64 border-l border-white/10 bg-zinc-950 p-3 flex flex-col gap-2 overflow-y-auto shrink-0">
                <div className="text-xs font-bold text-yd-yellow">История версий (Time Machine)</div>
                {versions.length === 0 ? (
                  <div className="text-[11px] text-zinc-500 py-4">
                    Снимки создаются автоматически при каждом сохранении файла.
                  </div>
                ) : (
                  versions.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVersion(v)}
                      className={`p-2.5 rounded-xl border text-left text-xs transition ${
                        selectedVersion?.id === v.id
                          ? 'border-yd-yellow bg-yd-yellow/15'
                          : 'border-white/10 bg-white/5 hover:border-white/25'
                      }`}
                    >
                      <div className="font-semibold text-white">{formatDate(v.savedAt)}</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">{v.content.length} симв. · Нажми для Diff</div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {!isImage && !isVideo && !isAudio && !isPdf && !isText && !isZip && !isBook && (
          <div className="bg-zinc-900 border border-white/10 rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
            <div className="mb-4 flex justify-center"><FileIcon item={item} size="lg" /></div>
            <div className="text-base font-semibold mb-1 break-all">{item.name}</div>
            <div className="text-xs text-zinc-400 mb-6">Предпросмотр недоступен ({formatBytes(item.size)})</div>
            <button onClick={() => api.triggerFileDownload(item)} className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-yd-yellow text-zinc-950 font-bold text-sm">
              <Download className="w-4 h-4" /> Скачать файл
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
