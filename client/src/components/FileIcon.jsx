import React from 'react';
import {
  Folder,
  Image,
  Film,
  Music,
  FileText,
  FileCode2,
  FileArchive,
  File
} from 'lucide-react';
import { getExtension } from '../utils/format';
import { FOLDER_COLORS } from './TagsColorModal';

export function FileIcon({ item, size = 'md' }) {
  const dim = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-5 h-5' : 'w-8 h-8';
  const badgeText = size === 'lg' ? 'text-[10px]' : 'text-[8px]';

  if (item.type === 'folder') {
    const colorCfg = FOLDER_COLORS.find((c) => c.id === item.color) || FOLDER_COLORS[0];
    return (
      <div className="relative inline-flex items-center justify-center">
        <Folder
          className={`${dim} ${colorCfg.iconClass} drop-shadow-sm`}
          strokeWidth={1.6}
        />
      </div>
    );
  }

  const ext = getExtension(item.name);

  switch (item.category) {
    case 'image':
      return (
        <div className="relative inline-flex items-center justify-center text-emerald-500">
          <Image className={dim} strokeWidth={1.7} />
        </div>
      );
    case 'video':
      return (
        <div className="relative inline-flex items-center justify-center text-rose-500">
          <Film className={dim} strokeWidth={1.7} />
        </div>
      );
    case 'audio':
      return (
        <div className="relative inline-flex items-center justify-center text-violet-500">
          <Music className={dim} strokeWidth={1.7} />
        </div>
      );
    case 'archive':
      return (
        <div className="relative inline-flex items-center justify-center text-amber-600 dark:text-amber-400">
          <FileArchive className={dim} strokeWidth={1.7} />
        </div>
      );
    case 'code':
      return (
        <div className="relative inline-flex items-center justify-center text-indigo-500 dark:text-indigo-400">
          <FileCode2 className={dim} strokeWidth={1.7} />
          {size === 'lg' && ext && (
            <span className={`absolute -bottom-1 px-1 py-0.5 rounded bg-indigo-600 text-white font-bold leading-none ${badgeText}`}>
              {ext}
            </span>
          )}
        </div>
      );
    case 'document':
      return (
        <div className="relative inline-flex items-center justify-center text-blue-500">
          <FileText className={dim} strokeWidth={1.7} />
          {size === 'lg' && ext && (
            <span
              className={`absolute -bottom-1 px-1 py-0.5 rounded ${
                ext === 'PDF' ? 'bg-red-500' : 'bg-blue-600'
              } text-white font-bold leading-none ${badgeText}`}
            >
              {ext}
            </span>
          )}
        </div>
      );
    default:
      return (
        <div className="relative inline-flex items-center justify-center text-zinc-400">
          <File className={dim} strokeWidth={1.7} />
          {size === 'lg' && ext && (
            <span className={`absolute -bottom-1 px-1 py-0.5 rounded bg-zinc-600 text-white font-bold leading-none ${badgeText}`}>
              {ext}
            </span>
          )}
        </div>
      );
  }
}
