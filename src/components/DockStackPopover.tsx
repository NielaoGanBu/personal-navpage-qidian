import { Plus, Trash2 } from 'lucide-react';
import type { DockStack, SiteItem } from '../types';
import { SiteIcon } from './SiteIcon';

interface DockStackPopoverProps {
  stack: DockStack;
  anchorRect: DOMRect;
  onAddSite: (stackId: string) => void;
  onRemoveSite: (stackId: string, siteId: string) => void;
  onPinToDock: (site: SiteItem) => void;
}

export function getPopoverPosition(anchorRect: DOMRect, preferredWidth: number): React.CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isNarrow = vw < 480;
  const width = isNarrow ? vw - 24 : Math.min(preferredWidth, vw - 24);
  const left = isNarrow
    ? 12
    : Math.max(12, Math.min(anchorRect.left + anchorRect.width / 2 - width / 2, vw - width - 12));
  const bottom = Math.max(76, Math.min(vh - anchorRect.top + 16, Math.max(76, vh - 220)));
  const maxHeight = Math.max(180, vh - bottom - 16);
  return { width, left, bottom, maxHeight };
}

export function DockStackPopover({
  stack,
  anchorRect,
  onAddSite,
  onRemoveSite,
  onPinToDock,
}: DockStackPopoverProps) {
  return (
    <div
      style={getPopoverPosition(anchorRect, 326)}
      onClick={e => e.stopPropagation()}
      className="fixed z-40 glass-surface rounded-[26px] p-4 anim-rise overflow-y-auto custom-scroll"
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold truncate">{stack.name}</span>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--glass-faint)' }}>
            {stack.items.length} 项
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddSite(stack.id)}
          className="h-6 px-2 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors hover:bg-[var(--glass-active)]"
          style={{ background: 'var(--glass-input)' }}
        >
          <Plus className="w-3 h-3" />
          添加
        </button>
      </div>

      {stack.items.length === 0 ? (
        <p className="py-6 text-center text-xs" style={{ color: 'var(--glass-muted)' }}>
          该文件夹为空，点击右上角添加网站
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto custom-scroll">
          {stack.items.map(site => (
            <div
              key={site.id}
              className="group relative p-2.5 rounded-2xl hover:bg-[var(--glass-hover)] flex flex-col items-center gap-1.5 transition-colors"
            >
              <a
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 w-full"
              >
                <SiteIcon site={site} size="md" className="shadow-sm" />
                <span className="text-[11px] font-medium truncate max-w-full">{site.name}</span>
              </a>

              <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute top-1 right-1 flex items-center gap-0.5">
                <button
                  type="button"
                  title="固定到 Dock"
                  onClick={() => onPinToDock(site)}
                  className="w-5 h-5 rounded-md text-[10px] flex items-center justify-center cursor-pointer"
                  style={{ background: 'var(--surface-bg)' }}
                >
                  +
                </button>
                <button
                  type="button"
                  title="移出文件夹"
                  onClick={() => onRemoveSite(stack.id, site.id)}
                  className="w-5 h-5 rounded-md text-red-400 flex items-center justify-center cursor-pointer"
                  style={{ background: 'var(--surface-bg)' }}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
