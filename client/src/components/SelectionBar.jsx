import React from 'react';
import {
  X,
  Download,
  Share2,
  FolderInput,
  Pencil,
  Copy,
  Star,
  Trash2,
  RotateCcw,
  Info,
  CheckSquare,
  Shield,
  Tag
} from 'lucide-react';
import { pluralize } from '../utils/format';

export function SelectionBar({
  selectedItems,
  totalCount,
  isTrashView,
  isVaultView,
  onClear,
  onSelectAll,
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
  const count = selectedItems.length;
  if (count === 0) return null;

  const single = count === 1 ? selectedItems[0] : null;

  return (
    <div className="sticky top-0 z-10 mx-4 lg:mx-6 mt-3 mb-1">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-800 text-white shadow-lg border border-zinc-700/60">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onClear}
            title="Снять выделение (Esc)"
            className="p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold">
            Выбрано: {pluralize(count, 'элемент', 'элемента', 'элементов')}
          </span>
          {count < totalCount && (
            <button
              onClick={onSelectAll}
              className="hidden sm:inline-flex items-center gap-1 text-xs text-yd-yellow hover:underline ml-1"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              Выбрать все ({totalCount})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {isTrashView ? (
            <>
              <ActionBtn icon={RotateCcw} label="Восстановить" onClick={onRestore} highlight />
              <ActionBtn icon={Trash2} label="Удалить навсегда" onClick={onDeleteForever} danger />
            </>
          ) : (
            <>
              <ActionBtn
                icon={Download}
                label={count > 1 || single?.type === 'folder' ? 'Скачать ZIP' : 'Скачать'}
                onClick={onDownload}
                highlight
              />
              {single && <ActionBtn icon={Share2} label="Поделиться" onClick={() => onShare(single)} />}
              {single && <ActionBtn icon={Pencil} label="Переименовать" onClick={() => onRename(single)} />}
              <ActionBtn icon={FolderInput} label="Переместить" onClick={onMove} />
              {single && <ActionBtn icon={Copy} label="Копия" onClick={() => onCopy(single)} />}
              {single && (
                <ActionBtn
                  icon={Star}
                  label={single.starred ? 'Из избранного' : 'В избранное'}
                  onClick={() => onToggleStar(single)}
                />
              )}
              {single && <ActionBtn icon={Tag} label="Теги" onClick={() => onTagsColor?.(single)} />}
              <ActionBtn
                icon={Shield}
                label={isVaultView ? 'Из Сейфа' : 'В Сейф'}
                onClick={() => onToggleVault?.(!isVaultView)}
              />
              {single && <ActionBtn icon={Info} label="Свойства" onClick={() => onInfo(single)} />}
              <ActionBtn icon={Trash2} label="Удалить" onClick={onTrash} danger />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ActionBtn({ icon: Icon, label, onClick, highlight, danger }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
        highlight
          ? 'bg-yd-yellow text-zinc-900 hover:bg-yd-yellowHover font-semibold'
          : danger
          ? 'text-red-300 hover:bg-red-500/20 hover:text-red-200'
          : 'text-zinc-200 hover:bg-white/10'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
