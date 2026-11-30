import { useEffect, useRef, useState } from 'react';
import type { ReadabilityProfile, WallpaperConfig, WeBridgeStatus } from '../types';
import { getMediaById } from '../lib/mediaDb';
import { DEFAULT_READABILITY, sampleDrawableElement } from '../lib/readability';
import { renderBuiltinWallpaper } from '../lib/wallpaperCanvas';

interface WallpaperLayerProps {
  config: WallpaperConfig;
  weStatus: WeBridgeStatus;
  readability: ReadabilityProfile;
  onReadabilityChange: (profile: ReadabilityProfile) => void;
}

export function WallpaperLayer({
  config,
  weStatus,
  readability,
  onReadabilityChange,
}: WallpaperLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [localKind, setLocalKind] = useState<'image' | 'video' | null>(null);

  const sampleOptions = {
    autoReadability: config.autoReadability,
    glassTone: config.glassTone,
    dimOverride: config.dimOverride,
  };

  // Load IndexedDB media when source is local-image or local-video
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if ((config.source === 'local-image' || config.source === 'local-video') && config.mediaId) {
      void getMediaById(config.mediaId).then(record => {
        if (!active) return;
        if (!record) {
          setLocalUrl(null);
          setLocalKind(null);
          return;
        }
        objectUrl = URL.createObjectURL(record.blob);
        setLocalUrl(objectUrl);
        setLocalKind(record.kind);
      });
    } else {
      setLocalUrl(null);
      setLocalKind(null);
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [config.source, config.mediaId]);

  // Determine effective render mode (falls back cleanly to builtin if local media missing or WE bridge offline)
  const weCurrent = config.source === 'we-bridge' && weStatus.connected ? weStatus.current : null;
  const effectiveMode: 'builtin' | 'image' | 'video' | 'we-web' = (() => {
    if (weCurrent) {
      if (weCurrent.type === 'video' && weCurrent.mediaUrl) return 'video';
      if (weCurrent.type === 'web' && weCurrent.webUrl) return 'we-web';
      if (weCurrent.previewUrl) return 'image';
    }
    if (config.source === 'local-video' && localUrl && localKind === 'video') return 'video';
    if (config.source === 'local-image' && localUrl && localKind === 'image') return 'image';
    return 'builtin';
  })();

  const activeVideoSrc = weCurrent?.type === 'video' ? weCurrent.mediaUrl : localUrl;
  const activeImageSrc = weCurrent?.previewUrl ?? localUrl;

  // Render & sample Builtin Canvas Wallpaper
  useEffect(() => {
    if (effectiveMode !== 'builtin') return;
    const paint = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      renderBuiltinWallpaper(canvas, config.builtinId);
      const sampled = sampleDrawableElement(canvas, sampleOptions);
      if (sampled) onReadabilityChange(sampled);
    };
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [
    effectiveMode,
    config.builtinId,
    config.autoReadability,
    config.glassTone,
    config.dimOverride,
  ]);

  // Re-sample Image or Video whenever readability options change
  useEffect(() => {
    if (effectiveMode === 'image' && imgRef.current && imgRef.current.complete) {
      const sampled = sampleDrawableElement(imgRef.current, sampleOptions);
      if (sampled) onReadabilityChange(sampled);
    } else if (effectiveMode === 'video' && videoRef.current && videoRef.current.readyState >= 2) {
      const sampled = sampleDrawableElement(videoRef.current, sampleOptions);
      if (sampled) onReadabilityChange(sampled);
    } else if (effectiveMode === 'we-web') {
      onReadabilityChange(DEFAULT_READABILITY);
    }
  }, [effectiveMode, config.autoReadability, config.glassTone, config.dimOverride]);

  // Auto-pause video wallpaper when browser tab is hidden to save GPU/battery
  useEffect(() => {
    if (effectiveMode !== 'video') return;
    const onVisibility = () => {
      const v = videoRef.current;
      if (!v) return;
      if (document.hidden) {
        v.pause();
      } else {
        void v.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [effectiveMode]);

  const filterStyle = {
    filter: config.blurPx > 0 ? `blur(${config.blurPx}px)` : 'none',
    transform: config.blurPx > 0 ? 'scale(1.05)' : 'scale(1)',
  };

  const isLightTone = readability.tone === 'light';
  const scrimRgb = isLightTone ? '248, 250, 252' : '8, 12, 18';

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
      {effectiveMode === 'builtin' && (
        <canvas
          ref={canvasRef}
          className="w-full h-full block transition-[filter,transform] duration-300"
          style={filterStyle}
        />
      )}

      {effectiveMode === 'image' && activeImageSrc && (
        <img
          ref={imgRef}
          src={activeImageSrc}
          crossOrigin="anonymous"
          alt=""
          onLoad={e => {
            const sampled = sampleDrawableElement(e.currentTarget, sampleOptions);
            if (sampled) onReadabilityChange(sampled);
          }}
          className="w-full h-full object-cover transition-[filter,transform] duration-300"
          style={filterStyle}
        />
      )}

      {effectiveMode === 'video' && activeVideoSrc && (
        <video
          ref={videoRef}
          src={activeVideoSrc}
          crossOrigin="anonymous"
          autoPlay
          loop
          muted
          playsInline
          onLoadedData={e => {
            const sampled = sampleDrawableElement(e.currentTarget, sampleOptions);
            if (sampled) onReadabilityChange(sampled);
          }}
          className="w-full h-full object-cover transition-[filter,transform] duration-300"
          style={filterStyle}
        />
      )}

      {effectiveMode === 'we-web' && weCurrent?.webUrl && (
        <iframe
          src={weCurrent.webUrl}
          title={weCurrent.title || 'Wallpaper Engine Web Wallpaper'}
          sandbox="allow-scripts allow-same-origin"
          className="w-full h-full border-0 transition-[filter,transform] duration-300"
          style={filterStyle}
        />
      )}

      {/* Layer 2A: Localized Radial Scrim behind Clock & Search (keeps rest of wallpaper crystal clear) */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(ellipse 64% 46% at 50% 42%, rgba(${scrimRgb}, ${readability.heroScrimOpacity}) 0%, rgba(${scrimRgb}, ${(readability.heroScrimOpacity * 0.25).toFixed(2)}) 58%, rgba(${scrimRgb}, 0) 100%)`,
        }}
      />

      {/* Layer 2B: Localized Bottom Gradient Scrim anchoring the Dock */}
      <div
        className="absolute inset-x-0 bottom-0 h-44 transition-opacity duration-300"
        style={{
          background: `linear-gradient(to top, rgba(${scrimRgb}, ${readability.dockScrimOpacity}) 0%, rgba(${scrimRgb}, ${(readability.dockScrimOpacity * 0.35).toFixed(2)}) 55%, rgba(${scrimRgb}, 0) 100%)`,
        }}
      />
    </div>
  );
}
