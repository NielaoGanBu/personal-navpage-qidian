import type { BuiltinWallpaperId } from '../types';

/**
 * Renders 6 curated, offline, resolution-independent scenic atmospheric wallpapers onto a Canvas.
 */
export function renderBuiltinWallpaper(canvas: HTMLCanvasElement, id: BuiltinWallpaperId): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  function drawRidge(yBase: number, amp: number, freq: number, phase: number, topColor: string, botColor: string) {
    ctx!.beginPath();
    ctx!.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) {
      const y =
        yBase +
        Math.sin(x * freq + phase) * amp +
        Math.sin(x * freq * 2.25 + phase * 1.4) * (amp * 0.4) +
        Math.cos(x * freq * 0.5 - phase) * (amp * 0.32);
      ctx!.lineTo(x, y);
    }
    ctx!.lineTo(w, h);
    ctx!.closePath();
    const grad = ctx!.createLinearGradient(0, yBase - amp, 0, h);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, botColor);
    ctx!.fillStyle = grad;
    ctx!.fill();
  }

  if (id === 'alpine') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#12253c');
    sky.addColorStop(0.45, '#3b6a8d');
    sky.addColorStop(0.74, '#e3ab82');
    sky.addColorStop(1, '#1b2b39');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(w * 0.7, h * 0.48, 8, w * 0.7, h * 0.48, w * 0.45);
    sun.addColorStop(0, 'rgba(255, 240, 212, 0.88)');
    sun.addColorStop(0.26, 'rgba(244, 186, 142, 0.35)');
    sun.addColorStop(1, 'rgba(244, 186, 142, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    drawRidge(h * 0.6, 58, 0.0044, 0.9, 'rgba(62, 92, 120, 0.76)', 'rgba(32, 50, 72, 0.94)');
    drawRidge(h * 0.71, 46, 0.006, 2.7, 'rgba(34, 56, 78, 0.9)', 'rgba(20, 34, 48, 0.98)');
    drawRidge(h * 0.83, 34, 0.0076, 4.3, '#142230', '#0b141e');
  } else if (id === 'kyoto') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1b1e30');
    sky.addColorStop(0.46, '#564761');
    sky.addColorStop(0.76, '#d18666');
    sky.addColorStop(1, '#1a1d28');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.34, h * 0.56, 8, w * 0.34, h * 0.56, w * 0.48);
    glow.addColorStop(0, 'rgba(255, 200, 156, 0.68)');
    glow.addColorStop(0.38, 'rgba(218, 134, 102, 0.22)');
    glow.addColorStop(1, 'rgba(218, 134, 102, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    drawRidge(h * 0.61, 44, 0.004, 1.5, 'rgba(72, 62, 86, 0.72)', 'rgba(40, 36, 54, 0.92)');
    drawRidge(h * 0.73, 34, 0.0056, 3.2, 'rgba(40, 40, 56, 0.92)', 'rgba(22, 24, 34, 0.98)');
    drawRidge(h * 0.85, 24, 0.008, 0.5, '#161822', '#0e1018');
  } else if (id === 'aurora') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#040b14');
    sky.addColorStop(0.62, '#0c2531');
    sky.addColorStop(1, '#071219');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 110; i++) {
      const sx = ((i * 197.3) % 1) * w;
      const sy = ((i * 83.7) % 1) * (h * 0.66);
      ctx.fillStyle = `rgba(255,255,255,${0.22 + (i % 5) * 0.13})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.3 : 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let b = 0; b < 3; b++) {
      const g = ctx.createRadialGradient(
        w * (0.26 + b * 0.24),
        h * (0.32 + b * 0.05),
        18,
        w * (0.34 + b * 0.22),
        h * 0.36,
        w * 0.38,
      );
      g.addColorStop(0, b === 1 ? 'rgba(64, 218, 182, 0.36)' : 'rgba(48, 166, 178, 0.24)');
      g.addColorStop(0.55, 'rgba(28, 114, 132, 0.09)');
      g.addColorStop(1, 'rgba(8, 28, 40, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    drawRidge(h * 0.71, 56, 0.0052, 2.2, '#0d222e', '#08151d');
    drawRidge(h * 0.83, 36, 0.007, 5.0, '#061118', '#03080c');
  } else if (id === 'dunes') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#272634');
    sky.addColorStop(0.46, '#825742');
    sky.addColorStop(0.76, '#dca672');
    sky.addColorStop(1, '#3b241b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(w * 0.6, h * 0.38, 10, w * 0.6, h * 0.38, w * 0.38);
    sun.addColorStop(0, 'rgba(255, 226, 180, 0.75)');
    sun.addColorStop(0.36, 'rgba(224, 160, 108, 0.24)');
    sun.addColorStop(1, 'rgba(224, 160, 108, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    drawRidge(h * 0.62, 30, 0.0032, 0.6, '#ba7e52', '#7c4c34');
    drawRidge(h * 0.75, 26, 0.0038, 2.9, '#8c5539', '#4f2e21');
    drawRidge(h * 0.86, 20, 0.0044, 4.6, '#4b2c1f', '#281610');
  } else if (id === 'snowpeak') {
    // High-luminance minimalist snow wallpaper to showcase automatic light-glass readability adaptation
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#d8e5f0');
    sky.addColorStop(0.45, '#f1f5f9');
    sky.addColorStop(0.8, '#e8eff5');
    sky.addColorStop(1, '#cfdbe6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const mist = ctx.createRadialGradient(w * 0.5, h * 0.34, 20, w * 0.5, h * 0.34, w * 0.55);
    mist.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    mist.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, w, h);

    drawRidge(h * 0.64, 42, 0.0045, 1.3, '#dce6ef', '#c5d4e2');
    drawRidge(h * 0.76, 30, 0.006, 3.1, '#c8d7e4', '#b0c3d4');
    drawRidge(h * 0.88, 22, 0.0075, 4.8, '#b5c7d8', '#9eb4c8');
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#152424');
    sky.addColorStop(0.48, '#365854');
    sky.addColorStop(0.8, '#95b2a6');
    sky.addColorStop(1, '#182625');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 10, w * 0.5, h * 0.52, w * 0.5);
    glow.addColorStop(0, 'rgba(226, 240, 232, 0.42)');
    glow.addColorStop(1, 'rgba(226, 240, 232, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    drawRidge(h * 0.63, 42, 0.0046, 1.2, 'rgba(54, 86, 82, 0.78)', 'rgba(28, 48, 46, 0.94)');
    drawRidge(h * 0.75, 36, 0.0062, 3.6, 'rgba(26, 44, 42, 0.92)', 'rgba(16, 28, 28, 0.98)');
    drawRidge(h * 0.86, 24, 0.008, 5.1, '#132020', '#0b1414');
  }
}
