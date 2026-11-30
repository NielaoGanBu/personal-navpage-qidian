import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CheckSquare, Image as ImageIcon, LayoutGrid, Plus } from 'lucide-react';
import type { DockSettings, DockStack, SiteItem } from '../types';
import { SiteIcon } from './SiteIcon';

export type ActiveDockPopover =
  | { kind: 'stack'; stackId: string; anchorRect: DOMRect }
  | { kind: 'focus'; anchorRect: DOMRect }
  | { kind: 'wallpaper'; anchorRect: DOMRect }
  | null;

interface DockBarProps {
  dockSites: SiteItem[];
  stacks: DockStack[];
  dockSettings: DockSettings;
  activePopover: ActiveDockPopover;
  weConnected: boolean;
  onReorderDock: (next: SiteItem[]) => void;
  onSiteContextMenu: (site: SiteItem, x: number, y: number) => void;
  onToggleStack: (stackId: string, anchorRect: DOMRect) => void;
  onToggleFocus: (anchorRect: DOMRect) => void;
  onToggleWallpaper: (anchorRect: DOMRect) => void;
  onOpenLaunchpad: () => void;
  onOpenAddModal: () => void;
}

function SortableDockSite({
  site,
  onContextMenu,
}: {
  site: SiteItem;
  onContextMenu: (site: SiteItem, x: number, y: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: site.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className="dock-slot shrink-0" {...attributes} {...listeners}>
      <span className="dock-tip">{site.name}</span>
      <a
        href={site.url}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        data-dock-btn="true"
        onContextMenu={e => {
          e.preventDefault();
          onContextMenu(site, e.clientX, e.clientY);
        }}
        className="dock-btn"
        aria-label={`${site.name}，在新标签页打开`}
      >
        <SiteIcon site={site} size="lg" className="w-full h-full rounded-[inherit]" />
      </a>
    </div>
  );
}

export function DockBar({
  dockSites,
  stacks,
  dockSettings,
  activePopover,
  weConnected,
  onReorderDock,
  onSiteContextMenu,
  onToggleStack,
  onToggleFocus,
  onToggleWallpaper,
  onOpenLaunchpad,
  onOpenAddModal,
}: DockBarProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const pointerXRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const scalesRef = useRef<Map<HTMLElement, number>>(new Map());
  const [dragging, setDragging] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Compute responsive effective icon size & whether Dock needs horizontal scroll
  const totalSlots = dockSites.length + stacks.length + 4;
  const dividerCount = (dockSites.length > 0 && stacks.length > 0 ? 1 : 0) + 1;
  const gapPx = viewportWidth < 640 ? 6 : 10;
  const effectivePad = viewportWidth < 640 ? Math.min(dockSettings.barPadding, 10) : dockSettings.barPadding;
  const naturalWidthAtDesired =
    totalSlots * dockSettings.iconSize +
    (totalSlots - 1 + dividerCount) * gapPx +
    dividerCount * 6 +
    (effectivePad + 4) * 2;
  const maxSafeWidth = Math.max(280, viewportWidth - (viewportWidth < 640 ? 16 : 32));

  // First gently auto-fit icons down to 38px on medium/split-screen widths before falling back to horizontal scroll
  let effectiveBase = dockSettings.iconSize;
  if (naturalWidthAtDesired > maxSafeWidth) {
    const availableForIcons =
      maxSafeWidth - (totalSlots - 1 + dividerCount) * gapPx - dividerCount * 6 - (effectivePad + 4) * 2;
    const fitSize = Math.floor(availableForIcons / Math.max(1, totalSlots));
    effectiveBase = Math.max(38, Math.min(dockSettings.iconSize, fitSize));
  }
  const actualNaturalWidth =
    totalSlots * effectiveBase +
    (totalSlots - 1 + dividerCount) * gapPx +
    dividerCount * 6 +
    (effectivePad + 4) * 2;
  const isOverflowing = actualNaturalWidth > maxSafeWidth;
  // Reserve headroom so magnification never pushes Dock past screen edges
  const effectiveMaxScale = isOverflowing
    ? 1
    : Math.min(
        dockSettings.magnificationScale,
        1 + Math.max(0.15, (maxSafeWidth - actualNaturalWidth) / Math.max(1, effectiveBase * 3.2)),
      );
  const magnifyActive = dockSettings.magnification && !isOverflowing && effectiveMaxScale > 1.08;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  // Support mouse-wheel horizontal scrolling when Dock is in compact overflow mode
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !isOverflowing) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        nav.scrollLeft += e.deltaY;
      }
    };
    nav.addEventListener('wheel', onWheel, { passive: false });
    return () => nav.removeEventListener('wheel', onWheel);
  }, [isOverflowing]);

  // Smooth 60fps macOS fish-eye magnification loop (zero React re-renders while hovering)
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const resetAll = () => {
      const buttons = nav.querySelectorAll<HTMLElement>('[data-dock-btn="true"]');
      buttons.forEach(btn => {
        btn.style.removeProperty('--dock-item-size');
        btn.style.transform = '';
      });
      scalesRef.current.clear();
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (!magnifyActive || dragging || reducedMotion || !finePointer) {
      resetAll();
      return;
    }

    const baseSize = effectiveBase;
    const maxScale = effectiveMaxScale;
    const radius = baseSize * 3.15;
    const maxLift = Math.round(baseSize * (maxScale - 1) * 0.42);

    const step = () => {
      rafRef.current = 0;
      const buttons = Array.from(nav.querySelectorAll<HTMLElement>('[data-dock-btn="true"]'));
      const px = pointerXRef.current;
      let needsMore = false;

      // Measure all centers before mutating layout to minimize reflow thrashing
      const centers =
        px !== null
          ? buttons.map(btn => {
              const rect = btn.getBoundingClientRect();
              return rect.left + rect.width / 2;
            })
          : null;

      buttons.forEach((btn, idx) => {
        let target = 1;
        if (px !== null && centers) {
          const dist = Math.abs(px - centers[idx]);
          if (dist < radius) {
            const wave = (1 + Math.cos((Math.PI * dist) / radius)) / 2;
            target = 1 + (maxScale - 1) * wave;
          }
        }

        const prev = scalesRef.current.get(btn) ?? 1;
        const next = prev + (target - prev) * 0.28;
        const settled = Math.abs(target - next) < 0.003;
        const finalScale = settled ? target : next;
        scalesRef.current.set(btn, finalScale);

        if (!settled) needsMore = true;

        if (finalScale <= 1.002) {
          btn.style.removeProperty('--dock-item-size');
          btn.style.transform = '';
        } else {
          const pxSize = (baseSize * finalScale).toFixed(2);
          const progress = (finalScale - 1) / Math.max(0.01, maxScale - 1);
          const lift = (maxLift * progress).toFixed(2);
          btn.style.setProperty('--dock-item-size', `${pxSize}px`);
          btn.style.transform = `translateY(-${lift}px)`;
        }
      });

      if (needsMore) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    const kick = () => {
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointerXRef.current = e.clientX;
      kick();
    };

    const onPointerLeave = () => {
      pointerXRef.current = null;
      kick();
    };

    nav.addEventListener('pointermove', onPointerMove, { passive: true });
    nav.addEventListener('pointerleave', onPointerLeave);
    return () => {
      nav.removeEventListener('pointermove', onPointerMove);
      nav.removeEventListener('pointerleave', onPointerLeave);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      resetAll();
    };
  }, [magnifyActive, effectiveBase, effectiveMaxScale, dragging, dockSites.length, stacks.length]);

  const handleDragEnd = (event: DragEndEvent) => {
    setDragging(false);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = dockSites.findIndex(s => s.id === active.id);
    const newIndex = dockSites.findIndex(s => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorderDock(arrayMove(dockSites, oldIndex, newIndex));
  };

  const navStyle = {
    '--dock-base': `${effectiveBase}px`,
    '--dock-pad': `${effectivePad}px`,
    gap: `${gapPx}px`,
  } as React.CSSProperties;

  const dividerHeight = Math.max(20, Math.round(effectiveBase * 0.65));
  const utilIconPx = Math.max(15, Math.round(effectiveBase * 0.42));

  return (
    <nav
      ref={navRef}
      aria-label="快捷 Dock"
      data-magnify={String(magnifyActive)}
      data-overflow={String(isOverflowing)}
      style={navStyle}
      className="glass-bar dock-bar-shell no-scrollbar"
    >
      {/* Section 1: Draggable Core Pinned Sites */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={() => setDragging(true)}
        onDragCancel={() => setDragging(false)}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={dockSites.map(s => s.id)} strategy={horizontalListSortingStrategy}>
          <div className="flex items-end" style={{ gap: `${gapPx}px` }}>
            {dockSites.map(site => (
              <SortableDockSite key={site.id} site={site} onContextMenu={onSiteContextMenu} />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {dockSites.length > 0 && stacks.length > 0 && (
        <span
          className="w-px mx-0.5 shrink-0 self-center"
          style={{ height: dividerHeight, background: 'var(--glass-border)' }}
        />
      )}

      {/* Section 2: Upward-Expanding Dock Stack Folders */}
      <div className="flex items-end" style={{ gap: `${gapPx}px` }}>
        {stacks.map(stack => {
          const isActive = activePopover?.kind === 'stack' && activePopover.stackId === stack.id;
          return (
            <div key={stack.id} className="dock-slot shrink-0" data-active={isActive}>
              <span className="dock-tip">
                {stack.name} ({stack.items.length})
              </span>
              <button
                type="button"
                data-dock-btn="true"
                aria-label={`${stack.name} 文件夹`}
                aria-expanded={isActive}
                onClick={e => {
                  e.stopPropagation();
                  onToggleStack(stack.id, e.currentTarget.getBoundingClientRect());
                }}
                className="dock-btn dock-folder-btn"
                style={{
                  background: 'var(--glass-input)',
                  border: '1px solid var(--glass-border)',
                }}
              >
                {stack.items.slice(0, 4).map(child => (
                  <SiteIcon key={child.id} site={child} size="xs" className="!w-full !h-full !rounded-[28%]" />
                ))}
              </button>
              {isActive && (
                <span
                  className="w-1 h-1 rounded-full absolute -bottom-[7px]"
                  style={{ background: 'var(--accent)' }}
                />
              )}
            </div>
          );
        })}
      </div>

      <span
        className="w-px mx-0.5 shrink-0 self-center"
        style={{ height: dividerHeight, background: 'var(--glass-border)' }}
      />

      {/* Section 3: On-Demand Utilities */}
      <div className="flex items-end" style={{ gap: `${gapPx}px` }}>
        <div className="dock-slot shrink-0">
          <span className="dock-tip">启动台 · 全部书签与设置</span>
          <button
            type="button"
            data-dock-btn="true"
            onClick={onOpenLaunchpad}
            aria-label="打开启动台与书签库"
            className="dock-btn hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-input)', border: '1px solid var(--glass-border)' }}
          >
            <LayoutGrid style={{ width: utilIconPx, height: utilIconPx }} />
          </button>
        </div>

        <div className="dock-slot shrink-0" data-active={activePopover?.kind === 'focus'}>
          <span className="dock-tip">专注浮窗（待办 / 番茄钟 / 便签）</span>
          <button
            type="button"
            data-dock-btn="true"
            onClick={e => {
              e.stopPropagation();
              onToggleFocus(e.currentTarget.getBoundingClientRect());
            }}
            aria-label="专注浮窗"
            className="dock-btn hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-input)', border: '1px solid var(--glass-border)' }}
          >
            <CheckSquare style={{ width: utilIconPx, height: utilIconPx }} />
          </button>
          {activePopover?.kind === 'focus' && (
            <span className="w-1 h-1 rounded-full absolute -bottom-[7px]" style={{ background: 'var(--accent)' }} />
          )}
        </div>

        <div className="dock-slot shrink-0" data-active={activePopover?.kind === 'wallpaper'}>
          <span className="dock-tip">壁纸 / Dock 大小与动画 / WE 桥接</span>
          <button
            type="button"
            data-dock-btn="true"
            onClick={e => {
              e.stopPropagation();
              onToggleWallpaper(e.currentTarget.getBoundingClientRect());
            }}
            aria-label="壁纸与 Dock 外观设置"
            className="dock-btn hover:bg-[var(--glass-active)] relative"
            style={{ background: 'var(--glass-input)', border: '1px solid var(--glass-border)' }}
          >
            <ImageIcon style={{ width: utilIconPx, height: utilIconPx }} />
            {weConnected && (
              <span
                className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1.5 right-1.5 ring-2 ring-black/40"
                title="Wallpaper Engine 已连接"
              />
            )}
          </button>
          {activePopover?.kind === 'wallpaper' && (
            <span className="w-1 h-1 rounded-full absolute -bottom-[7px]" style={{ background: 'var(--accent)' }} />
          )}
        </div>

        <div className="dock-slot shrink-0">
          <span className="dock-tip">快速添加网站</span>
          <button
            type="button"
            data-dock-btn="true"
            onClick={onOpenAddModal}
            aria-label="快速添加网站"
            className="dock-btn hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-input)', border: '1px solid var(--glass-border)' }}
          >
            <Plus style={{ width: utilIconPx, height: utilIconPx }} />
          </button>
        </div>
      </div>
    </nav>
  );
}
