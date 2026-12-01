import React from 'react';

function renderInline(text, onOpenWikiLink) {
  const parts = [];
  const regex = /(\[\[[^\]]+\]\]|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('[[')) {
      const target = token.slice(2, -2).trim();
      parts.push(
        <button
          key={key++}
          type="button"
          onClick={() => onOpenWikiLink?.(target)}
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md bg-orange-500/20 border border-orange-500/40 text-yd-yellow hover:bg-yd-yellow hover:text-zinc-950 text-xs font-semibold transition"
        >
          ↗ {target}
        </button>
      );
    } else if (token.startsWith('`')) {
      parts.push(
        <code key={key++} className="px-1.5 py-0.5 rounded bg-white/10 text-orange-300 font-mono text-[12px]">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      parts.push(
        <strong key={key++} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-zinc-300">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export function MarkdownRenderer({ content, onToggleCheckbox, onOpenWikiLink }) {
  const lines = String(content || '').split('\n');
  const elements = [];
  let inCode = false;
  let codeLines = [];

  lines.forEach((line, idx) => {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        elements.push(
          <pre key={`code-${idx}`} className="my-3 p-4 rounded-xl bg-black/50 border border-white/10 overflow-x-auto font-mono text-xs text-orange-200">
            {codeLines.join('\n')}
          </pre>
        );
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      return;
    }

    if (inCode) {
      codeLines.push(line);
      return;
    }

    const checkMatch = line.match(/^(\s*[-*]\s+)\[([ xX])\]\s+(.*)$/);
    if (checkMatch) {
      const checked = checkMatch[2].toLowerCase() === 'x';
      elements.push(
        <label key={idx} className="flex items-start gap-2.5 my-1.5 cursor-pointer group select-none">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggleCheckbox?.(idx, !checked)}
            className="mt-1 w-4 h-4 rounded accent-yd-yellow cursor-pointer"
          />
          <span className={`text-sm leading-relaxed ${checked ? 'line-through text-zinc-500' : 'text-zinc-200'}`}>
            {renderInline(checkMatch[3], onOpenWikiLink)}
          </span>
        </label>
      );
      return;
    }

    if (line.startsWith('### ')) {
      elements.push(<h3 key={idx} className="text-base font-bold text-white mt-5 mb-2">{renderInline(line.slice(4), onOpenWikiLink)}</h3>);
    } else if (line.startsWith('## ')) {
      elements.push(<h2 key={idx} className="text-lg font-bold text-yd-yellow mt-6 mb-2.5">{renderInline(line.slice(3), onOpenWikiLink)}</h2>);
    } else if (line.startsWith('# ')) {
      elements.push(<h1 key={idx} className="text-2xl font-bold text-white mt-2 mb-3 pb-2 border-b border-white/10">{renderInline(line.slice(2), onOpenWikiLink)}</h1>);
    } else if (line.match(/^[-*]\s+/)) {
      elements.push(
        <div key={idx} className="flex items-start gap-2 my-1 text-sm text-zinc-200">
          <span className="text-yd-yellow mt-1">•</span>
          <span>{renderInline(line.replace(/^[-*]\s+/, ''), onOpenWikiLink)}</span>
        </div>
      );
    } else if (line.match(/^\d+\.\s+/)) {
      const num = line.match(/^(\d+\.)\s+(.*)$/);
      elements.push(
        <div key={idx} className="flex items-start gap-2 my-1 text-sm text-zinc-200">
          <span className="text-yd-yellow font-semibold">{num[1]}</span>
          <span>{renderInline(num[2], onOpenWikiLink)}</span>
        </div>
      );
    } else if (line.trim() === '---') {
      elements.push(<hr key={idx} className="my-4 border-white/10" />);
    } else if (line.trim() === '') {
      elements.push(<div key={idx} className="h-2" />);
    } else {
      elements.push(<p key={idx} className="text-sm text-zinc-200 leading-relaxed my-1">{renderInline(line, onOpenWikiLink)}</p>);
    }
  });

  return <div className="p-6 sm:p-8 overflow-y-auto flex-1">{elements}</div>;
}
