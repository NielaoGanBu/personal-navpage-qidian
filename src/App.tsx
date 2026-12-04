import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { AppState, ReadabilityProfile, SiteItem, WallpaperConfig, WeBridgeStatus } from './types';
import { createId, loadAppState, saveAppState } from './lib/storage';
import { DEFAULT_READABILITY } from './lib/readability';
import { fetchWeCurrent, subscribeWeBridge } from './lib/weBridge';
import { WallpaperLayer } from './components/WallpaperLayer';
import { ClockHero } from './components/ClockHero';
import { SpotlightSearch } from './components/SpotlightSearch';
import { DockBar, type ActiveDockPopover } from './components/DockBar';
import { DockStackPopover } from './components/DockStackPopover';
import { FocusPopover } from './components/FocusPopover';
import { WallpaperPopover } from './components/WallpaperPopover';
import { LaunchpadModal } from './components/LaunchpadModal';
import { SiteEditorModal, type SiteEditorTarget } from './components/SiteEditorModal';
import { ContextMenu, type ContextMenuState } from './components/ContextMenu';
import { WeatherPill } from './components/WeatherPill';
import { SITE_CONFIG } from './data/site';

const POMO_SECONDS = 25 * 60;

// 备案号只属于网页托管：浏览器扩展（chrome-extension: 等协议）的离线新标签页不展示。
const showIcp = Boolean(SITE_CONFIG.icp.text) && /^https?:$/.test(window.location.protocol);

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [selectedEngineId, setSelectedEngineId] = useState<string>(() => state.defaultEngineId);
  const [readability, setReadability] = useState<ReadabilityProfile>(DEFAULT_READABILITY);
  const [zenMode, setZenMode] = useState(false);
  const [activePopover, setActivePopover] = useState<ActiveDockPopover>(null);
  const [launchpadOpen, setLaunchpadOpen] = useState(false);
  const [editorTarget, setEditorTarget] = useState<SiteEditorTarget | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Persistent Pomodoro state (runs even when FocusPopover is closed!)
  const [pomoLeft, setPomoLeft] = useState(POMO_SECONDS);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Wallpaper Engine local bridge status
  const [weStatus, setWeStatus] = useState<WeBridgeStatus>({
    connected: false,
    checking: false,
    current: null,
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Persist AppState to localStorage
  useEffect(() => {
    saveAppState(state);
    document.title = `${state.brandName} · 个人桌面`;
  }, [state]);

  // Keep selectedEngineId valid if engines list changes
  useEffect(() => {
    if (!state.engines.some(e => e.id === selectedEngineId)) {
      setSelectedEngineId(state.defaultEngineId || state.engines[0]?.id || '');
    }
  }, [state.engines, state.defaultEngineId, selectedEngineId]);

  // Pomodoro tick
  useEffect(() => {
    if (!pomoRunning) return;
    const timer = window.setInterval(() => {
      setPomoLeft(prev => {
        if (prev <= 1) {
          setPomoRunning(false);
          notify('专注时段结束，休息 5 分钟吧！');
          return POMO_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomoRunning, notify]);

  // Subscribe to local Wallpaper Engine Bridge when source === 'we-bridge'
  useEffect(() => {
    if (state.wallpaper.source !== 'we-bridge') {
      setWeStatus(prev => (prev.connected ? { connected: false, checking: false, current: null } : prev));
      return;
    }
    setWeStatus(prev => ({ ...prev, checking: true }));
    const unsubscribe = subscribeWeBridge(
      state.wallpaper.weBridgeUrl,
      state.wallpaper.weMonitor,
      (current, monitors) => {
        setWeStatus({ connected: true, checking: false, current, monitors });
      },
      (connected, error) => {
        setWeStatus(prev => ({ ...prev, connected, checking: false, error }));
      },
    );
    return unsubscribe;
  }, [state.wallpaper.source, state.wallpaper.weBridgeUrl, state.wallpaper.weMonitor]);

  const handleManualCheckWe = useCallback(() => {
    setWeStatus(prev => ({ ...prev, checking: true, error: undefined }));
    void fetchWeCurrent(state.wallpaper.weBridgeUrl, state.wallpaper.weMonitor)
      .then(res => {
        setWeStatus({ connected: true, checking: false, current: res.current, monitors: res.monitors });
        notify(res.current ? `已同步 WE 壁纸：${res.current.title}` : '已连接 WE 桥接，但未找到激活壁纸');
      })
      .catch(err => {
        setWeStatus({
          connected: false,
          checking: false,
          current: null,
          error: err instanceof Error ? err.message : '连接失败',
        });
        notify('未检测到本地 WE 桥接服务（可运行 npm run we-bridge）');
      });
  }, [state.wallpaper.weBridgeUrl, state.wallpaper.weMonitor, notify]);

  // Global keyboard shortcuts: `/` focuses search, `Esc` dismisses Zen/popovers/modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target && (target.closest('input, textarea, select') !== null || target.isContentEditable);

      if (e.key === '/' && !inEditable && !e.ctrlKey && !e.metaKey && !e.altKey && !launchpadOpen && !editorTarget) {
        e.preventDefault();
        if (zenMode) setZenMode(false);
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (contextMenu) setContextMenu(null);
        else if (editorTarget) setEditorTarget(null);
        else if (launchpadOpen) setLaunchpadOpen(false);
        else if (activePopover) setActivePopover(null);
        else if (zenMode) setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode, launchpadOpen, editorTarget, activePopover, contextMenu]);

  // Close popovers on resize or background click
  useEffect(() => {
    const onResize = () => setActivePopover(null);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const updateWallpaper = (patch: Partial<WallpaperConfig>) => {
    setState(prev => ({ ...prev, wallpaper: { ...prev.wallpaper, ...patch } }));
  };

  const handlePinToDock = (site: SiteItem) => {
    if (state.dockSites.some(d => d.url.toLowerCase() === site.url.toLowerCase())) {
      notify('该网站已在 Dock 中');
      return;
    }
    setState(prev => ({
      ...prev,
      dockSites: [...prev.dockSites, { ...site, id: createId('dock') }],
    }));
    notify(`已将「${site.name}」固定到 Dock`);
  };

  const handleSaveSite = ({
    container,
    site,
  }: {
    container: string;
    site: Omit<SiteItem, 'id'> & { id?: string };
  }) => {
    if (site.id) {
      // Edit existing Dock site
      setState(prev => ({
        ...prev,
        dockSites: prev.dockSites.map(item =>
          item.id === site.id ? { ...item, ...site, id: item.id } : item,
        ),
      }));
      notify(`已更新「${site.name}」`);
      return;
    }

    const created: SiteItem = { ...site, id: createId('site') };
    if (container === 'dock') {
      setState(prev => ({ ...prev, dockSites: [...prev.dockSites, created] }));
      notify(`已添加「${created.name}」到 Dock`);
    } else if (container === 'bookmarks') {
      setState(prev => ({ ...prev, bookmarks: [created, ...prev.bookmarks] }));
      notify(`已添加「${created.name}」到书签库`);
    } else {
      setState(prev => ({
        ...prev,
        stacks: prev.stacks.map(st =>
          st.id === container ? { ...st, items: [...st.items, created] } : st,
        ),
      }));
      notify(`已添加到文件夹`);
    }
  };

  const activeStack =
    activePopover?.kind === 'stack'
      ? state.stacks.find(s => s.id === activePopover.stackId) ?? null
      : null;

  const rootVars = {
    '--glass-opacity': String(readability.glassBgOpacity),
    '--surface-opacity': String(readability.surfaceBgOpacity),
    '--extra-blur': `${readability.extraBlurPx}px`,
  } as React.CSSProperties;

  return (
    <div
      data-tone={readability.tone}
      style={rootVars}
      onClick={() => {
        if (activePopover) setActivePopover(null);
        if (contextMenu) setContextMenu(null);
      }}
      className={`desktop-root relative w-full h-full overflow-hidden ${zenMode ? 'zen-mode' : ''}`}
    >
      <WallpaperLayer
        config={state.wallpaper}
        weStatus={weStatus}
        readability={readability}
        onReadabilityChange={setReadability}
      />

      <div className="relative z-10 h-full flex flex-col justify-between">
        {/* Ultra-minimal top edge: Weather pill on left, Zen toggle on right */}
        <header className="px-3 sm:px-7 pt-3 sm:pt-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <WeatherPill
              settings={state.weather}
              onUpdate={patch => setState(prev => ({ ...prev, weather: { ...prev.weather, ...patch } }))}
              onNotify={notify}
            />
          </div>
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              setZenMode(prev => {
                if (!prev) setActivePopover(null);
                return !prev;
              });
            }}
            className="glass-bar h-8 px-3 rounded-full text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-opacity opacity-75 hover:opacity-100"
            title={zenMode ? '退出赏图模式 (Esc)' : '纯净赏图模式'}
          >
            {zenMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{zenMode ? '恢复' : '赏图'}</span>
          </button>
        </header>

        {/* Optical Center: Clock + Spotlight Search ONLY */}
        <main className="flex-1 flex flex-col items-center justify-center px-3.5 sm:px-6 pb-[clamp(14px,5.5vh,72px)] min-h-0">
          <ClockHero
            showSeconds={state.showSeconds}
            greetingMode={state.greetingMode}
            customGreeting={state.customGreeting}
            readability={readability}
          />
          <SpotlightSearch
            engines={state.engines}
            selectedEngineId={selectedEngineId}
            onSelectEngine={setSelectedEngineId}
            dockSites={state.dockSites}
            stacks={state.stacks}
            bookmarks={state.bookmarks}
            disabled={zenMode}
            onNotify={notify}
            inputRef={searchInputRef}
          />
        </main>

        {/* Bottom Floating Dock */}
        <footer className="zen-fade px-2 sm:px-6 pb-3 sm:pb-6 flex justify-center">
          <DockBar
            dockSites={state.dockSites}
            stacks={state.stacks}
            dockSettings={state.dock}
            activePopover={activePopover}
            weConnected={state.wallpaper.source === 'we-bridge' && weStatus.connected}
            onReorderDock={next => setState(prev => ({ ...prev, dockSites: next }))}
            onSiteContextMenu={(site, x, y) => {
              setActivePopover(null);
              setContextMenu({ site, x, y });
            }}
            onToggleStack={(stackId, anchorRect) => {
              setContextMenu(null);
              setActivePopover(prev =>
                prev?.kind === 'stack' && prev.stackId === stackId
                  ? null
                  : { kind: 'stack', stackId, anchorRect },
              );
            }}
            onToggleFocus={anchorRect => {
              setContextMenu(null);
              setActivePopover(prev => (prev?.kind === 'focus' ? null : { kind: 'focus', anchorRect }));
            }}
            onToggleWallpaper={anchorRect => {
              setContextMenu(null);
              setActivePopover(prev =>
                prev?.kind === 'wallpaper' ? null : { kind: 'wallpaper', anchorRect },
              );
            }}
            onOpenLaunchpad={() => {
              setActivePopover(null);
              setLaunchpadOpen(true);
            }}
            onOpenAddModal={() => {
              setActivePopover(null);
              setEditorTarget({ mode: 'create', container: 'dock' });
            }}
          />
        </footer>
      </div>

      {showIcp && (
        <a
          className="icp-link"
          href={SITE_CONFIG.icp.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={e => e.stopPropagation()}
        >
          {SITE_CONFIG.icp.text}
        </a>
      )}

      {/* Anchored Upward Dock Popovers */}
      {activePopover?.kind === 'stack' && activeStack && (
        <DockStackPopover
          stack={activeStack}
          anchorRect={activePopover.anchorRect}
          onAddSite={stackId => {
            setActivePopover(null);
            setEditorTarget({ mode: 'create', container: stackId });
          }}
          onRemoveSite={(stackId, siteId) => {
            setState(prev => ({
              ...prev,
              stacks: prev.stacks.map(st =>
                st.id === stackId ? { ...st, items: st.items.filter(i => i.id !== siteId) } : st,
              ),
            }));
          }}
          onPinToDock={handlePinToDock}
        />
      )}

      {activePopover?.kind === 'focus' && (
        <FocusPopover
          anchorRect={activePopover.anchorRect}
          todos={state.todos}
          note={state.note}
          pomoLeft={pomoLeft}
          pomoRunning={pomoRunning}
          onTogglePomo={() => setPomoRunning(r => !r)}
          onResetPomo={() => {
            setPomoRunning(false);
            setPomoLeft(POMO_SECONDS);
          }}
          onAddTodo={text =>
            setState(prev => ({
              ...prev,
              todos: [{ id: createId('todo'), text, done: false }, ...prev.todos],
            }))
          }
          onToggleTodo={id =>
            setState(prev => ({
              ...prev,
              todos: prev.todos.map(t => (t.id === id ? { ...t, done: !t.done } : t)),
            }))
          }
          onDeleteTodo={id =>
            setState(prev => ({
              ...prev,
              todos: prev.todos.filter(t => t.id !== id),
            }))
          }
          onChangeNote={note => setState(prev => ({ ...prev, note }))}
        />
      )}

      {activePopover?.kind === 'wallpaper' && (
        <WallpaperPopover
          anchorRect={activePopover.anchorRect}
          config={state.wallpaper}
          dockSettings={state.dock}
          readability={readability}
          weStatus={weStatus}
          onUpdate={updateWallpaper}
          onUpdateDock={patch => setState(prev => ({ ...prev, dock: { ...prev.dock, ...patch } }))}
          onRefreshWe={handleManualCheckWe}
          onNotify={notify}
        />
      )}

      {/* Launchpad Modal */}
      <LaunchpadModal
        open={launchpadOpen}
        state={state}
        onClose={() => setLaunchpadOpen(false)}
        onUpdateState={setState}
        onAddBookmarkModal={() => setEditorTarget({ mode: 'create', container: 'bookmarks' })}
        onPinToDock={handlePinToDock}
        onNotify={notify}
      />

      {/* Site Editor Modal */}
      <SiteEditorModal
        target={editorTarget}
        stacks={state.stacks}
        onClose={() => setEditorTarget(null)}
        onSave={handleSaveSite}
      />

      {/* Right-Click Context Menu */}
      <ContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onEdit={site => setEditorTarget({ mode: 'edit', container: 'dock', site })}
        onDelete={site => {
          setState(prev => ({
            ...prev,
            dockSites: prev.dockSites.filter(s => s.id !== site.id),
          }));
          notify(`已从 Dock 移除「${site.name}」`);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-50 glass-surface px-4 py-2 rounded-full text-xs font-medium anim-rise"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
