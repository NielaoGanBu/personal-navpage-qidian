import { useRef, useState } from 'react';
import { Film, ImagePlus, Link2, RefreshCw, RotateCcw, Shuffle, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type {
  BuiltinWallpaperId,
  DockSettings,
  GlassToneMode,
  ReadabilityProfile,
  WallpaperConfig,
  WeBridgeStatus,
} from '../types';
import { BUILTIN_WALLPAPERS, DEFAULT_STATE } from '../data/defaults';
import { saveMediaFile } from '../lib/mediaDb';
import { getPopoverPosition } from './DockStackPopover';

interface WallpaperPopoverProps {
  anchorRect: DOMRect;
  config: WallpaperConfig;
  dockSettings: DockSettings;
  readability: ReadabilityProfile;
  weStatus: WeBridgeStatus;
  onUpdate: (patch: Partial<WallpaperConfig>) => void;
  onUpdateDock: (patch: Partial<DockSettings>) => void;
  onRefreshWe: () => void;
  onNotify: (msg: string) => void;
}

export function WallpaperPopover({
  anchorRect,
  config,
  dockSettings,
  readability,
  weStatus,
  onUpdate,
  onUpdateDock,
  onRefreshWe,
  onNotify,
}: WallpaperPopoverProps) {
  const [tab, setTab] = useState<'gallery' | 'local' | 'we' | 'dock'>(() =>
    config.source === 'we-bridge'
      ? 'we'
      : config.source === 'local-image' || config.source === 'local-video'
        ? 'local'
        : 'gallery',
  );
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const saved = await saveMediaFile(file);
      onUpdate({
        source: saved.kind === 'video' ? 'local-video' : 'local-image',
        mediaId: saved.id,
        mediaName: saved.name,
      });
      onNotify(
        saved.kind === 'video'
          ? `已加载动态视频壁纸：${saved.name}`
          : `已加载本地图片壁纸：${saved.name}`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '无法读取所选媒体文件');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const randomBuiltin = () => {
    const idx = BUILTIN_WALLPAPERS.findIndex(w => w.id === config.builtinId);
    const next = BUILTIN_WALLPAPERS[(idx + 1) % BUILTIN_WALLPAPERS.length];
    onUpdate({ source: 'builtin', builtinId: next.id });
  };

  const dimDisplay = config.dimOverride ?? Math.round(readability.heroScrimOpacity * 100);
  const totalDockHeight = dockSettings.iconSize + dockSettings.barPadding * 2;

  return (
    <div
      style={getPopoverPosition(anchorRect, 378)}
      onClick={e => e.stopPropagation()}
      className="fixed z-40 glass-surface rounded-[26px] p-4 space-y-3.5 text-xs anim-rise max-h-[76vh] overflow-y-auto custom-scroll"
    >
      {/* Header + Tabs */}
      <div className="flex items-center justify-between">
        <span className="font-semibold">外观 · 壁纸与 Dock</span>
        <button
          type="button"
          onClick={randomBuiltin}
          className="h-6 px-2 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--glass-active)]"
          style={{ background: 'var(--glass-input)' }}
        >
          <Shuffle className="w-3 h-3" />
          换壁纸
        </button>
      </div>

      <div
        className="grid grid-cols-4 gap-1 p-1 rounded-2xl"
        style={{ background: 'var(--glass-input)' }}
      >
        {(
          [
            ['gallery', '氛围壁纸'],
            ['local', '图片/MP4'],
            ['we', 'WE 桥接'],
            ['dock', 'Dock'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="h-7 rounded-xl text-[11px] font-medium cursor-pointer transition-colors"
            style={{
              background: tab === id ? 'var(--glass-active)' : 'transparent',
              color: tab === id ? 'var(--glass-ink)' : 'var(--glass-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 4: Live Dock Size, Height & Fish-Eye Magnification */}
      {tab === 'dock' && (
        <div className="space-y-3">
          <div
            className="p-3 rounded-2xl space-y-2.5"
            style={{ background: 'var(--glass-input)', border: '1px solid var(--surface-border)' }}
          >
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <div className="font-medium">放大镜波浪效果</div>
                <div className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                  鼠标划过 Dock 时像 macOS 一样联动放大
                </div>
              </div>
              <input
                type="checkbox"
                checked={dockSettings.magnification}
                onChange={e => onUpdateDock({ magnification: e.target.checked })}
                className="accent-[var(--accent)] w-4 h-4 shrink-0"
              />
            </label>

            {dockSettings.magnification && (
              <label className="block space-y-1 pt-1">
                <div className="flex justify-between text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                  <span>放大倍率</span>
                  <span className="tabular-nums">{dockSettings.magnificationScale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={1.25}
                  max={1.9}
                  step={0.05}
                  value={dockSettings.magnificationScale}
                  onChange={e => onUpdateDock({ magnificationScale: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </label>
            )}
          </div>

          <div className="space-y-2.5 px-0.5">
            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                <span>Dock 图标大小</span>
                <span className="tabular-nums">{dockSettings.iconSize}px</span>
              </div>
              <input
                type="range"
                min={36}
                max={68}
                step={2}
                value={dockSettings.iconSize}
                onChange={e => onUpdateDock({ iconSize: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                <span>Dock 栏高度（上下内边距）</span>
                <span className="tabular-nums">总高 {totalDockHeight}px</span>
              </div>
              <input
                type="range"
                min={6}
                max={20}
                step={1}
                value={dockSettings.barPadding}
                onChange={e => onUpdateDock({ barPadding: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onUpdateDock(DEFAULT_STATE.dock)}
                className="h-7 px-2.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--glass-active)]"
                style={{ background: 'var(--glass-input)', color: 'var(--glass-muted)' }}
              >
                <RotateCcw className="w-3 h-3" />
                恢复默认尺寸
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 1: Built-in Scenic Wallpapers */}
      {tab === 'gallery' && (
        <div className="grid grid-cols-3 gap-2">
          {BUILTIN_WALLPAPERS.map(wp => {
            const active = config.source === 'builtin' && config.builtinId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onUpdate({ source: 'builtin', builtinId: wp.id as BuiltinWallpaperId })}
                className="p-1 rounded-xl border text-left cursor-pointer transition-all"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--surface-border)',
                  background: active ? 'var(--glass-hover)' : 'transparent',
                }}
              >
                <span className="block w-full h-11 rounded-lg mb-1" style={{ background: wp.preview }} />
                <span className="block text-[11px] font-medium px-0.5 truncate">{wp.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Tab 2: Local Image or MP4/WebM Dynamic Video (Wallpaper Engine Video compatible!) */}
      {tab === 'local' && (
        <div className="space-y-2.5">
          <div
            onClick={() => fileRef.current?.click()}
            className="p-4 rounded-2xl border border-dashed text-center space-y-2 cursor-pointer transition-colors hover:bg-[var(--glass-hover)]"
            style={{ borderColor: 'var(--glass-border)' }}
          >
            <div className="flex items-center justify-center gap-2 opacity-80">
              <ImagePlus className="w-5 h-5" />
              <Film className="w-5 h-5" />
            </div>
            <div className="font-medium">
              {uploading ? '正在存入本地媒体库...' : '选择图片或 MP4 / WebM 动态壁纸'}
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--glass-muted)' }}>
              可直接选 Wallpaper Engine 创意工坊里的 .mp4 / .webm 视频文件；离线存于 IndexedDB，切走标签自动暂停省电。
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              className="hidden"
              onChange={e => void handleFileChange(e.target.files?.[0])}
            />
          </div>

          {config.mediaName && (config.source === 'local-image' || config.source === 'local-video') && (
            <div
              className="px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-[11px]"
              style={{ background: 'var(--glass-input)' }}
            >
              <span className="truncate">
                当前：{config.source === 'local-video' ? '🎬' : '🖼'} {config.mediaName}
              </span>
              <button
                type="button"
                onClick={() => onUpdate({ source: 'builtin' })}
                className="shrink-0 underline opacity-75 hover:opacity-100 cursor-pointer"
              >
                切回内置
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Wallpaper Engine Local Bridge */}
      {tab === 'we' && (
        <div className="space-y-3">
          <div
            className="p-3 rounded-2xl space-y-2"
            style={{ background: 'var(--glass-input)', border: '1px solid var(--surface-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium inline-flex items-center gap-1.5">
                {weStatus.connected ? (
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 opacity-60" />
                )}
                {weStatus.connected ? '已连接本地 WE 桥接' : '未连接本地桥接'}
              </span>
              <button
                type="button"
                onClick={onRefreshWe}
                className="h-6 px-2 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--glass-active)]"
                style={{ background: 'var(--glass-hover)' }}
              >
                <RefreshCw className={`w-3 h-3 ${weStatus.checking ? 'animate-spin' : ''}`} />
                检测
              </button>
            </div>

            {weStatus.connected && weStatus.current ? (
              <div className="text-[11px] space-y-0.5" style={{ color: 'var(--glass-muted)' }}>
                <div className="truncate">当前壁纸：{weStatus.current.title}</div>
                <div>
                  类型：{weStatus.current.type.toUpperCase()}
                  {weStatus.current.type === 'scene' && '（Scene 使用预览图回退）'}
                </div>
              </div>
            ) : (
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--glass-muted)' }}>
                {weStatus.error || '在电脑上运行 `npm run we-bridge`，即可自动跟随 Wallpaper Engine 当前 Video / Web 壁纸。'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block space-y-1">
              <span className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                桥接服务地址
              </span>
              <input
                type="text"
                value={config.weBridgeUrl}
                onChange={e => onUpdate({ weBridgeUrl: e.target.value })}
                className="w-full h-8 px-2.5 rounded-xl border outline-none text-[11px]"
                style={{
                  background: 'var(--glass-input)',
                  borderColor: 'var(--surface-border)',
                  color: 'var(--glass-ink)',
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                显示器
              </span>
              <input
                type="text"
                value={config.weMonitor}
                onChange={e => onUpdate({ weMonitor: e.target.value })}
                className="w-full h-8 px-2.5 rounded-xl border outline-none text-[11px]"
                style={{
                  background: 'var(--glass-input)',
                  borderColor: 'var(--surface-border)',
                  color: 'var(--glass-ink)',
                }}
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              const enable = config.source !== 'we-bridge';
              onUpdate({ source: enable ? 'we-bridge' : 'builtin' });
              if (enable) onRefreshWe();
            }}
            className="w-full h-9 rounded-xl font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
            style={{
              background: config.source === 'we-bridge' ? 'var(--glass-active)' : 'var(--accent)',
              color: config.source === 'we-bridge' ? 'var(--glass-ink)' : 'var(--accent-ink)',
            }}
          >
            <Link2 className="w-3.5 h-3.5" />
            {config.source === 'we-bridge' ? '断开 WE 跟随（切回内置）' : '启用 Wallpaper Engine 自动跟随'}
          </button>
        </div>
      )}

      {/* Adaptive Readability Controls */}
      <div
        className="pt-3 border-t space-y-2.5"
        style={{ borderColor: 'var(--surface-border)' }}
      >
        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoReadability}
              onChange={e => onUpdate({ autoReadability: e.target.checked })}
              className="accent-[var(--accent)] w-3.5 h-3.5"
            />
            <span className="inline-flex items-center gap-1 font-medium">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              分区亮度自适应保护
            </span>
          </label>
          <span className="text-[10px] tabular-nums" style={{ color: 'var(--glass-faint)' }}>
            亮度 {Math.round(readability.regions.hero.luminance * 100)}% ·{' '}
            {readability.tone === 'light' ? '浅色玻璃' : '深色玻璃'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
            玻璃色调
          </span>
          <div className="flex gap-1">
            {(
              [
                ['auto', '自动'],
                ['dark', '深色'],
                ['light', '浅色'],
              ] as Array<[GlassToneMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdate({ glassTone: mode })}
                className="h-6 px-2.5 rounded-lg text-[11px] cursor-pointer"
                style={{
                  background: config.glassTone === mode ? 'var(--accent)' : 'var(--glass-input)',
                  color: config.glassTone === mode ? 'var(--accent-ink)' : 'var(--glass-muted)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--glass-muted)' }}>
            <span>背景柔焦</span>
            <span className="tabular-nums">{config.blurPx}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={20}
            value={config.blurPx}
            onChange={e => onUpdate({ blurPx: Number(e.target.value) })}
            className="w-full accent-[var(--accent)]"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--glass-muted)' }}>
            <span>
              局部护盾强度{' '}
              {config.dimOverride === null && (
                <span className="opacity-70">(自动)</span>
              )}
            </span>
            <span className="inline-flex items-center gap-2 tabular-nums">
              {dimDisplay}%
              {config.dimOverride !== null && (
                <button
                  type="button"
                  onClick={() => onUpdate({ dimOverride: null })}
                  className="underline cursor-pointer"
                >
                  恢复自动
                </button>
              )}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={65}
            value={dimDisplay}
            onChange={e => onUpdate({ dimOverride: Number(e.target.value) })}
            className="w-full accent-[var(--accent)]"
          />
        </label>
      </div>
    </div>
  );
}
