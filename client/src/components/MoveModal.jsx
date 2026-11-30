import React, { useState, useEffect } from 'react';
import { X, Folder, ChevronRight, ChevronDown, HardDrive, Loader2 } from 'lucide-react';
import { api } from '../api';

export function MoveModal({ itemIds, onClose, onConfirm }) {
  const [tree, setTree] = useState(null);
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [expanded, setExpanded] = useState(new Set(['root']));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getFolderTree()
      .then((data) => setTree(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const movingSet = new Set(itemIds);

  const toggleExpand = (key) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(selectedFolderId);
      onClose();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const renderNode = (node, depth = 0, ancestorDisabled = false) => {
    const key = node.id || 'root';
    const disabled = ancestorDisabled || (node.id && movingSet.has(node.id));
    const isExpanded = expanded.has(key);
    const hasChildren = node.children && node.children.length > 0;
    const isSelected = selectedFolderId === node.id;

    return (
      <div key={key}>
        <div
          style={{ paddingLeft: `${depth * 18 + 10}px` }}
          onClick={() => !disabled && setSelectedFolderId(node.id)}
          className={`flex items-center gap-2 py-2 pr-3 rounded-xl text-sm transition ${
            disabled
              ? 'opacity-40 cursor-not-allowed'
              : isSelected
              ? 'bg-yd-yellow/35 dark:bg-yd-yellow/20 text-zinc-900 dark:text-white font-semibold cursor-pointer'
              : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (hasChildren) toggleExpand(key);
            }}
            className="w-5 h-5 flex items-center justify-center text-zinc-400"
          >
            {hasChildren ? (
              isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
            ) : null}
          </button>
          {node.id === null ? (
            <HardDrive className="w-4 h-4 text-amber-500 shrink-0" />
          ) : (
            <Folder className="w-4 h-4 text-amber-400 fill-amber-400/80 shrink-0" />
          )}
          <span className="truncate">{node.name}</span>
        </div>

        {hasChildren && isExpanded && (
          <div>{node.children.map((ch) => renderNode(ch, depth + 1, disabled))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-yd-darkCard rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">Переместить в папку</h2>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 max-h-80 overflow-y-auto">
          {error && (
            <div className="mb-3 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-xl">
              {error}
            </div>
          )}
          {loading ? (
            <div className="py-10 flex justify-center text-zinc-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : (
            tree && renderNode(tree)
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
          >
            Отмена
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || loading}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 transition disabled:opacity-50"
          >
            {submitting ? 'Перемещение...' : 'Переместить сюда'}
          </button>
        </div>
      </div>
    </div>
  );
}
