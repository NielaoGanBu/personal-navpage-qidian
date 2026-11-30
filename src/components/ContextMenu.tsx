import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import type { SiteItem } from '../types';

export interface ContextMenuState {
  site: SiteItem;
  x: number;
  y: number;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
  onEdit: (site: SiteItem) => void;
  onDelete: (site: SiteItem) => void;
}

export function ContextMenu({ menu, onClose, onEdit, onDelete }: ContextMenuProps) {
  if (!menu) return null;

  const left = Math.min(menu.x, window.innerWidth - 176);
  const top = Math.max(12, Math.min(menu.y - 120, window.innerHeight - 140));

  return (
    <div
      style={{ left, top }}
      onClick={e => e.stopPropagation()}
      className="fixed z-50 w-42 p-1.5 rounded-2xl glass-surface text-xs anim-rise"
    >
      <a
        href={menu.site.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className="w-full px-3 py-2 rounded-xl hover:bg-[var(--glass-hover)] flex items-center gap-2"
      >
        <ExternalLink className="w-3.5 h-3.5 opacity-75" />
        新标签打开
      </a>
      <button
        type="button"
        onClick={() => {
          onEdit(menu.site);
          onClose();
        }}
        className="w-full px-3 py-2 rounded-xl hover:bg-[var(--glass-hover)] flex items-center gap-2 cursor-pointer text-left"
      >
        <Pencil className="w-3.5 h-3.5 opacity-75" />
        编辑网站
      </button>
      <div className="my-1 border-t" style={{ borderColor: 'var(--surface-border)' }} />
      <button
        type="button"
        onClick={() => {
          onDelete(menu.site);
          onClose();
        }}
        className="w-full px-3 py-2 rounded-xl hover:bg-red-500/15 text-red-400 flex items-center gap-2 cursor-pointer text-left"
      >
        <Trash2 className="w-3.5 h-3.5" />
        从 Dock 移除
      </button>
    </div>
  );
}
