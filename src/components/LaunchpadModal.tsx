import { useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FolderPlus,
  Plus,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppState, CloudSyncConfig, SearchEngine, SiteItem } from '../types';
import { getHostname, isValidHttpUrl } from '../data/siteIcons';
import { parseBookmarksHtml } from '../lib/bookmarksImport';
import { pullCloudSync, pushCloudSync } from '../lib/cloudSync';
import { createId, exportStateJson, validateAndMergeState } from '../lib/storage';
import { SiteIcon } from './SiteIcon';

interface LaunchpadModalProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onAddBookmarkModal: () => void;
  onPinToDock: (site: SiteItem) => void;
  onNotify: (msg: string) => void;
}

export function LaunchpadModal({
  open,
  state,
  onClose,
  onUpdateState,
  onAddBookmarkModal,
  onPinToDock,
  onNotify,
}: LaunchpadModalProps) {
  const [tab, setTab] = useState<'bookmarks' | 'stacks' | 'engines' | 'sync'>('bookmarks');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('全部');
  const [newStackName, setNewStackName] = useState('');
  const [newEngName, setNewEngName] = useState('');
  const [newEngUrl, setNewEngUrl] = useState('https://example.com/search?q={q}');
  const [syncBusy, setSyncBusy] = useState(false);

  const bmFileRef = useRef<HTMLInputElement | null>(null);
  const jsonImportRef = useRef<HTMLInputElement | null>(null);

  const categories = useMemo(() => {
    const set = new Set(state.bookmarks.map(b => b.category || '未分类'));
    return ['全部', ...Array.from(set)];
  }, [state.bookmarks]);

  const filteredBookmarks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.bookmarks.filter(b => {
      const cat = b.category || '未分类';
      if (category !== '全部' && cat !== category) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [state.bookmarks, category, search]);

  if (!open) return null;

  const handleImportHtml = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const existing = new Set([
        ...state.bookmarks.map(b => b.url),
        ...state.dockSites.map(s => s.url),
      ]);
      const { imported, skipped } = parseBookmarksHtml(text, existing);
      if (imported.length === 0) {
        onNotify(`未导入新书签（跳过 ${skipped} 条重复或无效链接）`);
        return;
      }
      onUpdateState(prev => ({
        ...prev,
        bookmarks: [...imported, ...prev.bookmarks],
      }));
      onNotify(`成功导入 ${imported.length} 条书签（跳过 ${skipped} 条重复）`);
    } catch {
      onNotify('无法解析该书签 HTML 文件');
    } finally {
      if (bmFileRef.current) bmFileRef.current.value = '';
    }
  };

  const handleExportJson = () => {
    const json = exportStateJson(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qidian-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('已导出配置文件（不包含云同步密钥）');
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateAndMergeState(JSON.parse(text));
      onUpdateState(prev => ({
        ...parsed,
        sync: prev.sync,
      }));
      onNotify('已成功恢复备份配置');
    } catch {
      onNotify('配置文件格式不正确，无法导入');
    } finally {
      if (jsonImportRef.current) jsonImportRef.current.value = '';
    }
  };

  const updateSync = (patch: Partial<CloudSyncConfig>) => {
    onUpdateState(prev => ({ ...prev, sync: { ...prev.sync, ...patch } }));
  };

  const handlePushSync = async () => {
    setSyncBusy(true);
    try {
      const res = await pushCloudSync(state);
      updateSync({
        gistId: res.gistId ?? state.sync.gistId,
        lastSyncedAt: res.syncedAt,
      });
      onNotify('配置已成功推送到云端');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '云端推送失败');
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePullSync = async () => {
    setSyncBusy(true);
    try {
      const next = await pullCloudSync(state.sync);
      onUpdateState(() => next);
      onNotify('已从云端拉取并应用最新配置');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '云端拉取失败');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCreateStack = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newStackName.trim();
    if (!name) return;
    onUpdateState(prev => ({
      ...prev,
      stacks: [...prev.stacks, { id: createId('stack'), name: name.slice(0, 16), items: [] }],
    }));
    setNewStackName('');
    onNotify(`已新建 Dock 文件夹「${name}」`);
  };

  const handleAddEngine = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newEngName.trim();
    const url = newEngUrl.trim();
    if (!name || !url.includes('{q}') || !isValidHttpUrl(url.replaceAll('{q}', 'test'))) {
      onNotify('请输入引擎名称，且搜索地址须为 http/https 并包含 {q}');
      return;
    }
    const engine: SearchEngine = {
      id: createId('eng'),
      name: name.slice(0, 20),
      url,
      accent: '#14b8a6',
    };
    onUpdateState(prev => ({ ...prev, engines: [...prev.engines, engine] }));
    setNewEngName('');
    setNewEngUrl('https://example.com/search?q={q}');
    onNotify(`已添加搜索引擎「${name}」`);
  };

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
    >
      <div className="glass-surface rounded-[30px] w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden anim-rise">
        {/* Header */}
        <div
          className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--surface-border)' }}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0">
            {(
              [
                ['bookmarks', '全部书签'],
                ['stacks', 'Dock 文件夹'],
                ['engines', '搜索与时钟'],
                ['sync', '备份与云同步'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="h-8 px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  background: tab === id ? 'var(--accent)' : 'var(--glass-input)',
                  color: tab === id ? 'var(--accent-ink)' : 'var(--glass-muted)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭启动台"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-input)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab 1: Full Bookmarks Hub */}
        {tab === 'bookmarks' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div
              className="px-5 sm:px-6 py-3.5 border-b flex flex-wrap items-center gap-2.5"
              style={{ borderColor: 'var(--surface-border)' }}
            >
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="筛选书签名称、域名或分类..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border text-xs outline-none placeholder:text-[var(--glass-faint)]"
                  style={{
                    background: 'var(--glass-input)',
                    borderColor: 'var(--surface-border)',
                    color: 'var(--glass-ink)',
                  }}
                />
              </div>

              <button
                type="button"
                onClick={onAddBookmarkModal}
                className="h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                新增书签
              </button>

              <button
                type="button"
                onClick={() => bmFileRef.current?.click()}
                className="h-9 px-3 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--glass-active)]"
                style={{ background: 'var(--glass-input)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                导入浏览器 HTML
              </button>
              <input
                ref={bmFileRef}
                type="file"
                accept=".html,.htm"
                className="hidden"
                onChange={e => void handleImportHtml(e.target.files?.[0])}
              />
            </div>

            <div className="px-5 sm:px-6 pt-3 flex items-center gap-1.5 overflow-x-auto custom-scroll">
              {categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="h-7 px-3 rounded-lg text-xs whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    background: category === cat ? 'var(--glass-active)' : 'transparent',
                    color: category === cat ? 'var(--glass-ink)' : 'var(--glass-muted)',
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-6 grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 content-start">
              {filteredBookmarks.map(bm => (
                <div
                  key={bm.id}
                  className="group p-3 rounded-2xl border flex flex-col gap-2.5 transition-colors hover:bg-[var(--glass-hover)]"
                  style={{
                    background: 'var(--glass-input)',
                    borderColor: 'var(--surface-border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <a href={bm.url} target="_blank" rel="noopener noreferrer">
                      <SiteIcon site={bm} size="md" />
                    </a>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onPinToDock(bm)}
                        className="text-[10px] px-2 py-1 rounded-lg cursor-pointer hover:bg-[var(--glass-active)]"
                        style={{ background: 'var(--glass-hover)' }}
                      >
                        + Dock
                      </button>
                      <button
                        type="button"
                        aria-label="删除书签"
                        onClick={() =>
                          onUpdateState(prev => ({
                            ...prev,
                            bookmarks: prev.bookmarks.filter(x => x.id !== bm.id),
                          }))
                        }
                        className="opacity-0 group-hover:opacity-80 hover:opacity-100 p-1 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <a href={bm.url} target="_blank" rel="noopener noreferrer" className="min-w-0">
                    <div className="text-xs font-semibold truncate">{bm.name}</div>
                    <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--glass-muted)' }}>
                      {(bm.category || '未分类') + ' · ' + getHostname(bm.url)}
                    </div>
                  </a>
                </div>
              ))}
              {filteredBookmarks.length === 0 && (
                <div className="col-span-full py-12 text-center text-xs" style={{ color: 'var(--glass-muted)' }}>
                  没有匹配的书签，试试导入 Chrome / Edge 导出的书签 HTML 文件。
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Dock Stacks Management */}
        {tab === 'stacks' && (
          <div className="flex-1 overflow-y-auto custom-scroll p-5 sm:p-6 space-y-4 text-xs">
            <form onSubmit={handleCreateStack} className="flex gap-2">
              <input
                value={newStackName}
                onChange={e => setNewStackName(e.target.value)}
                placeholder="新建 Dock 文件夹名称（例如：设计灵感）..."
                className="flex-1 h-9 px-3 rounded-xl border outline-none"
                style={{
                  background: 'var(--glass-input)',
                  borderColor: 'var(--surface-border)',
                  color: 'var(--glass-ink)',
                }}
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                新建文件夹
              </button>
            </form>

            <div className="space-y-2.5">
              {state.stacks.map(st => (
                <div
                  key={st.id}
                  className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                  style={{
                    background: 'var(--glass-input)',
                    borderColor: 'var(--surface-border)',
                  }}
                >
                  <div>
                    <div className="font-semibold">{st.name}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--glass-muted)' }}>
                      包含 {st.items.length} 个网站：{st.items.map(i => i.name).join('、') || '暂无'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateState(prev => ({
                        ...prev,
                        stacks: prev.stacks.filter(x => x.id !== st.id),
                      }));
                      onNotify(`已删除文件夹「${st.name}」`);
                    }}
                    className="h-8 px-2.5 rounded-xl text-red-400 hover:bg-red-500/15 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    删除
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Search Engines & Clock Preferences */}
        {tab === 'engines' && (
          <div className="flex-1 overflow-y-auto custom-scroll p-5 sm:p-6 space-y-5 text-xs">
            <div className="space-y-2.5">
              <div className="font-semibold inline-flex items-center gap-1.5">
                <Settings2 className="w-3.5 h-3.5" />
                时钟与问候显示
              </div>
              <div
                className="p-3.5 rounded-2xl border space-y-3"
                style={{ background: 'var(--glass-input)', borderColor: 'var(--surface-border)' }}
              >
                <label className="flex items-center justify-between cursor-pointer">
                  <span>显示秒数</span>
                  <input
                    type="checkbox"
                    checked={state.showSeconds}
                    onChange={e => onUpdateState(prev => ({ ...prev, showSeconds: e.target.checked }))}
                    className="accent-[var(--accent)] w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>显示左上角天气</span>
                  <input
                    type="checkbox"
                    checked={state.weather.enabled}
                    onChange={e =>
                      onUpdateState(prev => ({
                        ...prev,
                        weather: { ...prev.weather, enabled: e.target.checked },
                      }))
                    }
                    className="accent-[var(--accent)] w-4 h-4"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>问候语模式</span>
                  <div className="flex gap-1">
                    {(
                      [
                        ['auto', '自动时段'],
                        ['custom', '自定义'],
                        ['none', '隐藏'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onUpdateState(prev => ({ ...prev, greetingMode: m }))}
                        className="h-7 px-2.5 rounded-lg cursor-pointer"
                        style={{
                          background: state.greetingMode === m ? 'var(--accent)' : 'var(--glass-hover)',
                          color: state.greetingMode === m ? 'var(--accent-ink)' : 'var(--glass-muted)',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {state.greetingMode === 'custom' && (
                  <input
                    value={state.customGreeting}
                    onChange={e =>
                      onUpdateState(prev => ({ ...prev, customGreeting: e.target.value.slice(0, 60) }))
                    }
                    placeholder="写一句简短的话，例如：保持专注，从容出发"
                    className="w-full h-9 px-3 rounded-xl border outline-none"
                    style={{
                      background: 'var(--surface-bg)',
                      borderColor: 'var(--surface-border)',
                      color: 'var(--glass-ink)',
                    }}
                  />
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="font-semibold">搜索引擎列表（搜索 URL 需包含 {'{q}'}）</div>
              <div className="space-y-2">
                {state.engines.map(eng => (
                  <div
                    key={eng.id}
                    className="px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3"
                    style={{ background: 'var(--glass-input)', borderColor: 'var(--surface-border)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-medium flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: eng.accent }} />
                        {eng.name}
                        {state.defaultEngineId === eng.id && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded"
                            style={{ background: 'var(--glass-active)' }}
                          >
                            默认
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--glass-muted)' }}>
                        {eng.url}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {state.defaultEngineId !== eng.id && (
                        <button
                          type="button"
                          onClick={() => onUpdateState(prev => ({ ...prev, defaultEngineId: eng.id }))}
                          className="h-7 px-2.5 rounded-lg cursor-pointer hover:bg-[var(--glass-active)]"
                          style={{ background: 'var(--glass-hover)' }}
                        >
                          设为默认
                        </button>
                      )}
                      {state.engines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateState(prev => {
                              const next = prev.engines.filter(x => x.id !== eng.id);
                              return {
                                ...prev,
                                engines: next,
                                defaultEngineId:
                                  prev.defaultEngineId === eng.id ? next[0].id : prev.defaultEngineId,
                              };
                            })
                          }
                          className="p-1.5 text-red-400 hover:bg-red-500/15 rounded-lg cursor-pointer"
                          aria-label="删除引擎"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddEngine} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                <input
                  value={newEngName}
                  onChange={e => setNewEngName(e.target.value)}
                  placeholder="名称 (如 Perplexity)"
                  className="sm:col-span-3 h-9 px-3 rounded-xl border outline-none"
                  style={{
                    background: 'var(--glass-input)',
                    borderColor: 'var(--surface-border)',
                    color: 'var(--glass-ink)',
                  }}
                />
                <input
                  value={newEngUrl}
                  onChange={e => setNewEngUrl(e.target.value)}
                  placeholder="https://example.com/search?q={q}"
                  className="sm:col-span-7 h-9 px-3 rounded-xl border outline-none"
                  style={{
                    background: 'var(--glass-input)',
                    borderColor: 'var(--surface-border)',
                    color: 'var(--glass-ink)',
                  }}
                />
                <button
                  type="submit"
                  className="sm:col-span-2 h-9 rounded-xl font-semibold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  添加
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Tab 4: JSON Backup + GitHub Gist / WebDAV Cloud Sync */}
        {tab === 'sync' && (
          <div className="flex-1 overflow-y-auto custom-scroll p-5 sm:p-6 space-y-5 text-xs">
            {/* Local JSON export/import */}
            <div
              className="p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
              style={{ background: 'var(--glass-input)', borderColor: 'var(--surface-border)' }}
            >
              <div>
                <div className="font-semibold">本地 JSON 备份与迁移</div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--glass-muted)' }}>
                  在网页版与 Chrome 离线扩展之间一键迁移 Dock、文件夹、书签与引擎配置。
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="h-8 px-3 rounded-xl inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--glass-active)]"
                  style={{ background: 'var(--glass-hover)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  导出 JSON
                </button>
                <button
                  type="button"
                  onClick={() => jsonImportRef.current?.click()}
                  className="h-8 px-3 rounded-xl inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--glass-active)]"
                  style={{ background: 'var(--glass-hover)' }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  导入 JSON
                </button>
                <input
                  ref={jsonImportRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={e => void handleImportJson(e.target.files?.[0])}
                />
              </div>
            </div>

            {/* Cloud Sync */}
            <div
              className="p-4 rounded-2xl border space-y-3.5"
              style={{ background: 'var(--glass-input)', borderColor: 'var(--surface-border)' }}
            >
              <div className="flex items-center justify-between">
                <div className="font-semibold inline-flex items-center gap-1.5">
                  <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  无服务端云同步
                </div>
                {state.sync.lastSyncedAt && (
                  <span className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                    上次同步：{new Date(state.sync.lastSyncedAt).toLocaleString()}
                  </span>
                )}
              </div>

              <div className="flex gap-1.5">
                {(
                  [
                    ['none', '未启用'],
                    ['gist', 'GitHub Gist（推荐）'],
                    ['webdav', 'WebDAV（坚果云 / NAS）'],
                  ] as const
                ).map(([p, label]) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateSync({ provider: p })}
                    className="h-8 px-3 rounded-xl cursor-pointer"
                    style={{
                      background: state.sync.provider === p ? 'var(--accent)' : 'var(--glass-hover)',
                      color: state.sync.provider === p ? 'var(--accent-ink)' : 'var(--glass-muted)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {state.sync.provider === 'gist' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--glass-muted)' }}>GitHub Token（勾选 gist 权限）</span>
                    <input
                      type="password"
                      value={state.sync.gistToken}
                      onChange={e => updateSync({ gistToken: e.target.value })}
                      placeholder="ghp_..."
                      className="w-full h-9 px-3 rounded-xl border outline-none"
                      style={{
                        background: 'var(--surface-bg)',
                        borderColor: 'var(--surface-border)',
                        color: 'var(--glass-ink)',
                      }}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--glass-muted)' }}>Gist ID（首次推送可留空自动创建）</span>
                    <input
                      value={state.sync.gistId}
                      onChange={e => updateSync({ gistId: e.target.value })}
                      placeholder="留空自动新建私有 Gist"
                      className="w-full h-9 px-3 rounded-xl border outline-none"
                      style={{
                        background: 'var(--surface-bg)',
                        borderColor: 'var(--surface-border)',
                        color: 'var(--glass-ink)',
                      }}
                    />
                  </label>
                </div>
              )}

              {state.sync.provider === 'webdav' && (
                <div className="space-y-2.5">
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--glass-muted)' }}>WebDAV 文件完整 URL</span>
                    <input
                      value={state.sync.webdavUrl}
                      onChange={e => updateSync({ webdavUrl: e.target.value })}
                      placeholder="https://dav.example.com/qidian/config.json"
                      className="w-full h-9 px-3 rounded-xl border outline-none"
                      style={{
                        background: 'var(--surface-bg)',
                        borderColor: 'var(--surface-border)',
                        color: 'var(--glass-ink)',
                      }}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      value={state.sync.webdavUser}
                      onChange={e => updateSync({ webdavUser: e.target.value })}
                      placeholder="用户名"
                      className="h-9 px-3 rounded-xl border outline-none"
                      style={{
                        background: 'var(--surface-bg)',
                        borderColor: 'var(--surface-border)',
                        color: 'var(--glass-ink)',
                      }}
                    />
                    <input
                      type="password"
                      value={state.sync.webdavPassword}
                      onChange={e => updateSync({ webdavPassword: e.target.value })}
                      placeholder="应用密码"
                      className="h-9 px-3 rounded-xl border outline-none"
                      style={{
                        background: 'var(--surface-bg)',
                        borderColor: 'var(--surface-border)',
                        color: 'var(--glass-ink)',
                      }}
                    />
                  </div>
                </div>
              )}

              {state.sync.provider !== 'none' && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={() => void handlePushSync()}
                    className="h-9 px-4 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    {syncBusy ? '处理中...' : '推送到云端'}
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={() => void handlePullSync()}
                    className="h-9 px-4 rounded-xl cursor-pointer disabled:opacity-50 hover:bg-[var(--glass-active)]"
                    style={{ background: 'var(--glass-hover)' }}
                  >
                    从云端拉取覆盖本机
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
