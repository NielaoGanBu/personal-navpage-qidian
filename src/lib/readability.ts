import type { GlassToneMode, ReadabilityProfile, RegionSample } from '../types';

/**
 * Computes WCAG 2.1 relative luminance for an sRGB channel (0..255).
 */
function linearize(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function rgbRelativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/**
 * Analyze an RGBA pixel buffer (width x height) into 3 vertical UI regions:
 * - hero (clock/date): 12%..42% vertical, 20%..80% horizontal
 * - search (spotlight pill): 42%..62% vertical, 18%..82% horizontal
 * - dock (bottom bar): 78%..100% vertical, 10%..90% horizontal
 */
export function analyzeRgbaRegions(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { hero: RegionSample; search: RegionSample; dock: RegionSample } {
  function sampleBox(x0Ratio: number, x1Ratio: number, y0Ratio: number, y1Ratio: number): RegionSample {
    const x0 = Math.max(0, Math.floor(width * x0Ratio));
    const x1 = Math.min(width, Math.ceil(width * x1Ratio));
    const y0 = Math.max(0, Math.floor(height * y0Ratio));
    const y1 = Math.min(height, Math.ceil(height * y1Ratio));

    let sum = 0;
    let sumSq = 0;
    let count = 0;

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * width + x) * 4;
        const lum = rgbRelativeLuminance(data[idx], data[idx + 1], data[idx + 2]);
        sum += lum;
        sumSq += lum * lum;
        count++;
      }
    }

    if (count === 0) return { luminance: 0.2, variance: 0.1 };
    const mean = sum / count;
    const std = Math.sqrt(Math.max(0, sumSq / count - mean * mean));
    // std for 0..1 luminance caps near 0.5; normalize to 0..1 busyness score
    return {
      luminance: mean,
      variance: Math.min(1, std * 2.4),
    };
  }

  return {
    hero: sampleBox(0.2, 0.8, 0.12, 0.44),
    search: sampleBox(0.18, 0.82, 0.44, 0.64),
    dock: sampleBox(0.1, 0.9, 0.78, 1.0),
  };
}

/**
 * Translates regional brightness & busyness into an adaptive readability profile
 * that keeps WCAG contrast strong without muddying the wallpaper with heavy full-screen dimmers.
 */
export function buildReadabilityProfile(
  regions: { hero: RegionSample; search: RegionSample; dock: RegionSample },
  options: { autoReadability: boolean; glassTone: GlassToneMode; dimOverride: number | null },
): ReadabilityProfile {
  const weightedLum = regions.hero.luminance * 0.5 + regions.search.luminance * 0.3 + regions.dock.luminance * 0.2;
  const maxVariance = Math.max(regions.hero.variance, regions.search.variance, regions.dock.variance);

  const tone: 'dark' | 'light' =
    options.glassTone !== 'auto'
      ? options.glassTone
      : weightedLum > 0.56
        ? 'light'
        : 'dark';

  // Local scrim behind clock: subtle radial protection when background is bright/busy against white text,
  // or gently luminous haze when using dark ink on mid-tone wallpaper.
  let heroScrimOpacity = 0.16;
  let dockScrimOpacity = 0.36;
  let glassBgOpacity = tone === 'light' ? 0.62 : 0.36;
  let surfaceBgOpacity = tone === 'light' ? 0.84 : 0.76;
  let extraBlurPx = 0;

  if (options.autoReadability) {
    if (tone === 'dark') {
      // Mid-bright or busy area behind white clock needs stronger local radial scrim
      heroScrimOpacity = Math.min(0.54, Math.max(0.12, regions.hero.luminance * 0.62 + regions.hero.variance * 0.18));
      dockScrimOpacity = Math.min(0.62, Math.max(0.22, regions.dock.luminance * 0.65 + regions.dock.variance * 0.16));
      glassBgOpacity = Math.min(0.64, Math.max(0.32, 0.3 + regions.search.luminance * 0.28 + maxVariance * 0.14));
      surfaceBgOpacity = Math.min(0.86, 0.72 + maxVariance * 0.14);
    } else {
      // Light glass + dark ink for bright snow / minimalist white wallpapers
      heroScrimOpacity = Math.min(0.42, Math.max(0.1, (1 - regions.hero.luminance) * 0.38 + regions.hero.variance * 0.18));
      dockScrimOpacity = Math.min(0.45, Math.max(0.14, (1 - regions.dock.luminance) * 0.35 + regions.dock.variance * 0.15));
      glassBgOpacity = Math.min(0.82, Math.max(0.58, 0.58 + maxVariance * 0.22));
      surfaceBgOpacity = Math.min(0.92, 0.82 + maxVariance * 0.1);
    }
    extraBlurPx = maxVariance > 0.45 ? Math.round((maxVariance - 0.45) * 14) : 0;
  }

  if (options.dimOverride !== null) {
    const ratio = options.dimOverride / 100;
    heroScrimOpacity = Math.max(heroScrimOpacity, ratio);
    dockScrimOpacity = Math.max(dockScrimOpacity, ratio * 1.15);
  }

  return {
    tone,
    clockTextColor: tone === 'light' ? '#131820' : '#f8fafc',
    clockSubColor: tone === 'light' ? 'rgba(19, 24, 32, 0.78)' : 'rgba(248, 250, 252, 0.86)',
    heroScrimOpacity: Number(heroScrimOpacity.toFixed(2)),
    dockScrimOpacity: Number(dockScrimOpacity.toFixed(2)),
    glassBgOpacity: Number(glassBgOpacity.toFixed(2)),
    surfaceBgOpacity: Number(surfaceBgOpacity.toFixed(2)),
    extraBlurPx,
    regions,
  };
}

export const DEFAULT_READABILITY: ReadabilityProfile = buildReadabilityProfile(
  {
    hero: { luminance: 0.18, variance: 0.18 },
    search: { luminance: 0.22, variance: 0.2 },
    dock: { luminance: 0.1, variance: 0.12 },
  },
  { autoReadability: true, glassTone: 'auto', dimOverride: null },
);

/**
 * Samples an HTMLCanvasElement, HTMLImageElement, or HTMLVideoElement onto an offscreen 64x36 canvas.
 */
export function sampleDrawableElement(
  source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement,
  options: { autoReadability: boolean; glassTone: GlassToneMode; dimOverride: number | null },
): ReadabilityProfile | null {
  try {
    const sampleW = 64;
    const sampleH = 36;
    const offscreen = document.createElement('canvas');
    offscreen.width = sampleW;
    offscreen.height = sampleH;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, sampleW, sampleH);
    const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;
    const regions = analyzeRgbaRegions(pixels, sampleW, sampleH);
    return buildReadabilityProfile(regions, options);
  } catch {
    // Tainted cross-origin media falls back gracefully to default dark glass profile
    return null;
  }
}
