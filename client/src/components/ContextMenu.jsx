import React, { useEffect, useRef } from 'react';
import {
  Eye,
  Download,
  Share2,
  Pencil,
  FolderInput,
  Copy,
  Star,
  Info,
  Trash2,
  RotateCcw,
  Tag,
  Shield
} from 'lucide-react';

export function ContextMenu({
  menu,
  isTrashView,
  isVaultView,
  onClose,
  onOpen,
  onDownload,
  onShare,
  onRename,
  onMove,
  onCopy,
  onToggleStar,
  onTagsColor,
  onToggleVault,
  onInfo,
  onTrash,
  onRestore,
  onDeleteForever
}) {
  const ref = useRef(null);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  if (!menu) return null;

  const { item, x, y } = menu;
  const maxX = typeof window !== 'undefined' ? window.innerWidth - 230 : x;
  const maxY = typeof window !== 'undefined' ? window.innerHeight - 340 : y;
  const left = Math.max(8, Math.min(x, maxX));
  const top = Math.max(8, Math.min(y, maxY));

  return (
    <div
      ref={ref}
      style={{ left, top }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-50 w-56 bg-white dark:bg-yd-darkCard rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-700 py-1.5 text-sm select-none"
    >
      <div className="px-3.5 py-1.5 border-b border-zinc-100 dark:border-zinc-800 mb-1">
        <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 truncate">{item.name}</div>
      </div>

      {isTrashView ? (
        <>
          <MenuItem icon={RotateCcw} label="Восстановить" onClick={() => { onRestore(item); onClose(); }} />
          <MenuItem icon={Trash2} label="Удалить навсегда" danger onClick={() => { onDeleteForever(item); onClose(); }} />
        </>
      ) : (
        <>
          <MenuItem icon={Eye} label={item.type === 'folder' ? 'Открыть папку' : 'Открыть'} onClick={() => { onOpen(item); onClose(); }} />
          <MenuItem
            icon={Download}
            label={item.type === 'folder' ? 'Скачать как ZIP' : 'Скачать'}
            onClick={() => { onDownload(item); onClose(); }}
          />
          <MenuItem icon={Share2} label="Поделиться ссылкой" onClick={() => { onShare(item); onClose(); }} />
          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
          <MenuItem icon={Pencil} label="Переименовать" shortcut="F2" onClick={() => { onRename(item); onClose(); }} />
          <MenuItem icon={FolderInput} label="Переместить..." onClick={() => { onMove(item); onClose(); }} />
          <MenuItem icon={Copy} label="Создать копию" onClick={() => { onCopy(item); onClose(); }} />
          <MenuItem
            icon={Star}
            label={item.starred ? 'Убрать из избранного' : 'В избранное'}
            onClick={() => { onToggleStar(item); onClose(); }}
          />
          <MenuItem
            icon={Tag}
            label={item.type === 'folder' ? 'Цвет и теги' : 'Теги'}
            onClick={() => { onTagsColor?.(item); onClose(); }}
          />
          <MenuItem
            icon={Shield}
            label={isVaultView || item.vault ? 'Убрать из Сейфа' : 'Скрыть в Сейф'}
            onClick={() => { onToggleVault?.(item, !(isVaultView || item.vault)); onClose(); }}
          />
          <MenuItem icon={Info} label="Свойства" onClick={() => { onInfo(item); onClose(); }} />
          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
          <MenuItem icon={Trash2} label="В корзину" shortcut="Del" danger onClick={() => { onTrash(item); onClose(); }} />
        </>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, label, shortcut, danger, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-3.5 py-2 text-[13px] transition ${
        danger
          ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
          : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
      }`}
    >
      <span className="flex items-center gap-2.5">
        <Icon className="w-4 h-4 opacity-80" />
        <span>{label}</span>
      </span>
      {shortcut && <span className="text-[11px] text-zinc-400">{shortcut}</span>}
    </button>
  );
}
