import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, ChevronDown, Search, CornerDownLeft } from 'lucide-react';
import type { DockStack, SearchEngine, SiteItem } from '../types';
import { evaluateMathExpression } from '../lib/mathEval';
import { getHostname } from '../data/siteIcons';
import { SiteIcon } from './SiteIcon';

interface SpotlightSearchProps {
  engines: SearchEngine[];
  selectedEngineId: string;
  onSelectEngine: (id: string) => void;
  dockSites: SiteItem[];
  stacks: DockStack[];
  bookmarks: SiteItem[];
  disabled?: boolean;
  onNotify: (msg: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

type Suggestion =
  | { kind: 'calc'; expression: string; result: string }
  | { kind: 'site'; site: SiteItem; sourceLabel: string }
  | { kind: 'web'; query: string; engine: SearchEngine };

export function SpotlightSearch({
  engines,
  selectedEngineId,
  onSelectEngine,
  dockSites,
  stacks,
  bookmarks,
  disabled = false,
  onNotify,
  inputRef,
}: SpotlightSearchProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [composing, setComposing] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const currentEngine = useMemo(
    () => engines.find(e => e.id === selectedEngineId) ?? engines[0],
    [engines, selectedEngineId],
  );

  // Deduplicated pool of all saved sites across Dock, Stacks, and Bookmark Hub
  const allSites = useMemo(() => {
    const entries: Array<{ site: SiteItem; sourceLabel: string }> = [
      ...dockSites.map(site => ({ site, sourceLabel: 'Dock' })),
      ...stacks.flatMap(st => st.items.map(site => ({ site, sourceLabel: st.name }))),
      ...bookmarks.map(site => ({ site, sourceLabel: site.category || '书签库' })),
    ];
    const seen = new Set<string>();
    return entries.filter(({ site }) => {
      const key = site.url.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [dockSites, stacks, bookmarks]);

  const suggestions = useMemo<Suggestion[]>(() => {
    const q = query.trim();
    if (!q || composing) return [];
    const list: Suggestion[] = [];

    const mathResult = evaluateMathExpression(q);
    if (mathResult !== null) {
      list.push({ kind: 'calc', expression: q, result: mathResult });
    }

    const norm = q.normalize('NFKC').toLowerCase();
    const terms = norm.split(/\s+/);

    const matched = allSites
      .map((entry, idx) => {
        const name = entry.site.name.normalize('NFKC').toLowerCase();
        const host = getHostname(entry.site.url).toLowerCase();
        const cat = (entry.sourceLabel || '').toLowerCase();
        const fields = [name, host, cat];
        const ok = terms.every(t => fields.some(f => f.includes(t)));
        const rank = fields.includes(norm) ? 0 : fields.some(f => f.startsWith(norm)) ? 1 : 2;
        return { entry, idx, rank, ok };
      })
      .filter(x => x.ok)
      .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
      .slice(0, 5);

    matched.forEach(m => list.push({ kind: 'site', site: m.entry.site, sourceLabel: m.entry.sourceLabel }));

    if (currentEngine) {
      list.push({ kind: 'web', query: q, engine: currentEngine });
    }
    return list;
  }, [query, composing, allSites, currentEngine]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, selectedEngineId]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEngineMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const execute = (item: Suggestion | undefined) => {
    if (!item || composing) return;
    if (item.kind === 'calc') {
      void navigator.clipboard?.writeText(item.result).catch(() => {});
      onNotify(`已复制计算结果：${item.result}`);
      setOpen(false);
      return;
    }
    if (item.kind === 'site') {
      window.open(item.site.url, '_blank', 'noopener,noreferrer');
      setOpen(false);
      return;
    }
    const url = item.engine.url.replaceAll('{q}', encodeURIComponent(item.query));
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="zen-fade relative w-full max-w-[min(640px,100%)] z-20">
      <form
        role="search"
        onSubmit={e => {
          e.preventDefault();
          if (!query.trim() || composing) return;
          execute(suggestions[activeIndex] ?? suggestions[suggestions.length - 1]);
        }}
        className="glass-bar rounded-full h-[50px] sm:h-[56px] px-2 sm:px-2.5 flex items-center gap-1.5 sm:gap-2 transition-all focus-within:ring-2 focus-within:ring-[var(--accent)]"
      >
        {/* Engine Picker */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setEngineMenuOpen(v => !v)}
            className="h-10 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0 transition-colors hover:bg-[var(--glass-hover)]"
            style={{ background: 'var(--glass-input)' }}
            aria-label="切换搜索引擎"
          >
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: currentEngine?.accent || '#14b8a6' }} />
            <span className="hidden sm:inline max-w-[72px] truncate">{currentEngine?.name}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          </button>

          {engineMenuOpen && (
            <div className="glass-surface absolute left-0 top-[calc(100%+10px)] w-44 p-1.5 rounded-2xl z-30 anim-rise">
              {engines.map(eng => (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => {
                    onSelectEngine(eng.id);
                    setEngineMenuOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between cursor-pointer transition-colors hover:bg-[var(--glass-hover)]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: eng.accent }} />
                    <span className={eng.id === selectedEngineId ? 'font-semibold' : ''}>{eng.name}</span>
                  </span>
                  {eng.id === selectedEngineId && <span style={{ color: 'var(--accent)' }}>✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="search"
          value={query}
          disabled={disabled}
          autoComplete="off"
          placeholder="搜索全部收藏、算式 (如 128*8) 或搜索全网..."
          aria-label="搜索关键词"
          onFocus={() => setOpen(true)}
          onChange={e => {
            setQuery(e.target.value);
            if (!composing) setOpen(true);
          }}
          onCompositionStart={() => {
            setComposing(true);
            setOpen(false);
          }}
          onCompositionEnd={() => {
            setComposing(false);
            setOpen(true);
          }}
          onKeyDown={e => {
            if (composing || e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key === 'Escape') {
              e.preventDefault();
              setQuery('');
              setOpen(false);
            } else if (e.key === 'ArrowDown' && suggestions.length > 0) {
              e.preventDefault();
              setOpen(true);
              setActiveIndex(prev => (prev + 1) % suggestions.length);
            } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
              e.preventDefault();
              setOpen(true);
              setActiveIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
            } else if (e.key === 'Enter' && e.shiftKey && suggestions.length > 0) {
              e.preventDefault();
              execute(suggestions[suggestions.length - 1]);
            }
          }}
          className="flex-1 min-w-0 bg-transparent border-0 outline-none text-sm sm:text-[15px] px-1 placeholder:text-[var(--glass-muted)]"
          style={{ color: 'var(--glass-ink)' }}
        />

        <button
          type="submit"
          aria-label="执行搜索"
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-[var(--glass-active)]"
          style={{ background: 'var(--glass-hover)' }}
        >
          <Search className="w-4 h-4" />
        </button>
      </form>

      {/* Suggestions Popover */}
      {open && suggestions.length > 0 && (
        <div
          role="listbox"
          className="glass-surface absolute left-0 right-0 top-[calc(100%+10px)] rounded-3xl p-2 z-30 anim-rise"
        >
          <div className="flex flex-col gap-0.5 max-h-[min(280px,36dvh)] overflow-y-auto custom-scroll">
            {suggestions.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={
                    item.kind === 'calc'
                      ? 'calc'
                      : item.kind === 'site'
                        ? `site-${item.site.id}`
                        : 'web'
                  }
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => execute(item)}
                  className="w-full px-3 py-2 rounded-2xl flex items-center gap-3 text-left cursor-pointer transition-colors"
                  style={{ background: selected ? 'var(--glass-hover)' : 'transparent' }}
                >
                  {item.kind === 'calc' ? (
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: 'var(--glass-input)', color: 'var(--accent)' }}
                    >
                      <Calculator className="w-4 h-4" />
                    </span>
                  ) : item.kind === 'site' ? (
                    <SiteIcon site={item.site} size="sm" />
                  ) : (
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: 'var(--glass-input)' }}
                    >
                      <Search className="w-4 h-4 opacity-75" />
                    </span>
                  )}

                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold truncate">
                      {item.kind === 'calc'
                        ? `= ${item.result}`
                        : item.kind === 'site'
                          ? item.site.name
                          : `使用 ${item.engine.name} 搜索「${item.query}」`}
                    </span>
                    <span className="block text-[11px] truncate" style={{ color: 'var(--glass-muted)' }}>
                      {item.kind === 'calc'
                        ? `点击或回车复制结果 · ${item.expression}`
                        : item.kind === 'site'
                          ? `${item.sourceLabel} · ${getHostname(item.site.url)}`
                          : '在新标签页打开搜索结果'}
                    </span>
                  </span>

                  {selected && (
                    <span
                      className="hidden sm:inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-md shrink-0"
                      style={{ background: 'var(--glass-input)', color: 'var(--glass-muted)' }}
                    >
                      <CornerDownLeft className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div
            className="hidden sm:flex px-3 pt-2 mt-1 border-t items-center justify-between text-[11px]"
            style={{ borderColor: 'var(--surface-border)', color: 'var(--glass-faint)' }}
          >
            <span>↑↓ 选择 · Enter 打开 · Shift+Enter 搜全网</span>
            <span>/ 快捷键聚焦</span>
          </div>
        </div>
      )}
    </div>
  );
}
