import React, { useState, useMemo } from 'react';
import { Plus, Save, Search, Loader2, ArrowUpDown } from 'lucide-react';

function parseCsv(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n').filter((l) => l.length > 0);
  const sep = lines[0]?.includes(';') && !lines[0]?.includes(',') ? ';' : ',';
  return lines.map((line) => line.split(sep).map((c) => c.replace(/^"|"$/g, '')));
}

function serializeCsv(rows) {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell ?? '');
          return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(',')
    )
    .join('\n');
}

export function CsvTableViewer({ content, onSave }) {
  const [rows, setRows] = useState(() => {
    const parsed = parseCsv(content);
    return parsed.length ? parsed : [['Колонка 1', 'Колонка 2'], ['', '']];
  });
  const [query, setQuery] = useState('');
  const [sortCol, setSortCol] = useState(-1);
  const [sortAsc, setSortAsc] = useState(true);
  const [saving, setSaving] = useState(false);

  const header = rows[0] || [];
  const body = rows.slice(1);

  const visibleIndices = useMemo(() => {
    const q = query.trim().toLowerCase();
    let idxs = body.map((_, i) => i + 1);
    if (q) {
      idxs = idxs.filter((rowIdx) => rows[rowIdx].some((c) => String(c).toLowerCase().includes(q)));
    }
    if (sortCol >= 0) {
      idxs.sort((a, b) => {
        const va = String(rows[a]?.[sortCol] ?? '');
        const vb = String(rows[b]?.[sortCol] ?? '');
        return sortAsc ? va.localeCompare(vb, 'ru', { numeric: true }) : vb.localeCompare(va, 'ru', { numeric: true });
      });
    }
    return idxs;
  }, [rows, body, query, sortCol, sortAsc]);

  const updateCell = (rIdx, cIdx, val) => {
    setRows((prev) =>
      prev.map((row, ri) => (ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? val : cell)) : row))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(serializeCsv(rows));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-900 border-b border-white/10">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по таблице..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-800 border border-white/10 outline-none focus:border-yd-yellow"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setRows((prev) => [...prev, Array(Math.max(1, header.length)).fill('')])}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Строка
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-yd-yellow hover:bg-yd-yellowHover text-zinc-950 text-xs font-bold"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Сохранить CSV
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 bg-zinc-900 z-10">
            <tr>
              <th className="w-10 px-2 py-2 border-b border-r border-white/10 text-zinc-500">#</th>
              {header.map((col, ci) => (
                <th
                  key={ci}
                  className="px-3 py-2 border-b border-r border-white/10 text-left font-bold text-yd-yellow cursor-pointer hover:bg-white/5"
                  onClick={() => {
                    if (sortCol === ci) setSortAsc((v) => !v);
                    else {
                      setSortCol(ci);
                      setSortAsc(true);
                    }
                  }}
                >
                  <span className="inline-flex items-center gap-1">
                    {col || `Колонка ${ci + 1}`}
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleIndices.map((rIdx, vis) => (
              <tr key={rIdx} className="hover:bg-white/5">
                <td className="px-2 py-1.5 border-b border-r border-white/10 text-center text-zinc-500">{vis + 1}</td>
                {header.map((_, ci) => (
                  <td key={ci} className="p-0 border-b border-r border-white/10">
                    <input
                      type="text"
                      value={rows[rIdx]?.[ci] ?? ''}
                      onChange={(e) => updateCell(rIdx, ci, e.target.value)}
                      className="w-full px-3 py-1.5 bg-transparent outline-none focus:bg-yd-yellow/10 text-xs"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
