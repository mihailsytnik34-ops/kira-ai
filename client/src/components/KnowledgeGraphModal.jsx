import React, { useEffect, useState } from 'react';
import { X, Network, Loader2 } from 'lucide-react';
import { api } from '../api';

export function KnowledgeGraphModal({ open, onClose, onOpenItem }) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const res = await api.listFiles({ view: 'recent' });
        const mdFiles = (res.items || [])
          .filter((f) => f.type === 'file' && (f.editable || /\.(md|txt)$/i.test(f.name)))
          .slice(0, 30);

        const cx = 360;
        const cy = 230;
        const r = 165;
        const builtNodes = mdFiles.map((f, idx) => {
          const angle = (idx / Math.max(1, mdFiles.length)) * Math.PI * 2 - Math.PI / 2;
          return {
            id: f.id,
            item: f,
            label: f.name.replace(/\.(md|txt)$/i, ''),
            x: cx + Math.cos(angle) * (mdFiles.length === 1 ? 0 : r),
            y: cy + Math.sin(angle) * (mdFiles.length === 1 ? 0 : r * 0.85)
          };
        });

        const builtEdges = [];
        for (const n of builtNodes) {
          try {
            const c = await api.getTextContent(n.id);
            const text = String(c?.content || '');
            const matches = [...text.matchAll(/\[\[([^\]]+)\]\]/g)];
            for (const m of matches) {
              const targetName = m[1].trim().toLowerCase();
              const target = builtNodes.find(
                (other) =>
                  other.id !== n.id &&
                  (other.label.toLowerCase() === targetName || other.item.name.toLowerCase() === targetName)
              );
              if (target) builtEdges.push({ from: n, to: target });
            }
          } catch {}
        }

        if (active) {
          setNodes(builtNodes);
          setEdges(builtEdges);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-4xl bg-zinc-950 text-white rounded-3xl border border-orange-500/30 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Network className="w-4 h-4 text-yd-yellow" />
            Граф знаний заметок [[как в Obsidian]]
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-4 flex flex-col items-center justify-center min-h-[420px]">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-5 h-5 animate-spin text-yd-yellow" /> Построение графа связей...
            </div>
          ) : nodes.length === 0 ? (
            <div className="text-xs text-zinc-400 text-center">
              Создайте заметки (.md) и связывайте их через <code className="text-yd-yellow">[[Название заметки]]</code>
            </div>
          ) : (
            <svg viewBox="0 0 720 460" className="w-full h-full max-h-[65vh]">
              {edges.map((e, i) => (
                <line
                  key={i}
                  x1={e.from.x}
                  y1={e.from.y}
                  x2={e.to.x}
                  y2={e.to.y}
                  stroke="#FF6B00"
                  strokeOpacity="0.65"
                  strokeWidth="2"
                />
              ))}
              {nodes.map((n) => {
                const connected = edges.some((e) => e.from.id === n.id || e.to.id === n.id);
                return (
                  <g
                    key={n.id}
                    onClick={() => {
                      onClose();
                      onOpenItem(n.item);
                    }}
                    className="cursor-pointer group"
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={connected ? 12 : 8}
                      fill={connected ? '#FF6B00' : '#3f3f46'}
                      stroke="#fff"
                      strokeOpacity="0.4"
                      strokeWidth="2"
                    />
                    <text
                      x={n.x}
                      y={n.y + 24}
                      textAnchor="middle"
                      fill="#e4e4e7"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {n.label.slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
        <div className="px-5 py-3 border-t border-white/10 text-[11px] text-zinc-400 flex justify-between">
          <span>Заметок: {nodes.length} · Связей: {edges.length}</span>
          <span>Нажмите на узел, чтобы открыть заметку · Используйте [[Название]] внутри .md</span>
        </div>
      </div>
    </div>
  );
}
