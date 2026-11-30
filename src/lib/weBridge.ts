import type { WeWallpaperInfo } from '../types';

export interface WeBridgeResponse {
  ok: boolean;
  configPath?: string;
  monitors?: string[];
  current: WeWallpaperInfo | null;
  error?: string;
}

export function normalizeBridgeBase(raw: string): string {
  const cleaned = raw.trim().replace(/\/+$/, '');
  return cleaned || 'http://127.0.0.1:41930';
}

export async function fetchWeCurrent(baseUrl: string, monitor = 'Monitor0', signal?: AbortSignal): Promise<WeBridgeResponse> {
  const base = normalizeBridgeBase(baseUrl);
  const url = `${base}/api/current?monitor=${encodeURIComponent(monitor)}`;
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`桥接服务返回 HTTP ${res.status}`);
  }
  const data = (await res.json()) as WeBridgeResponse;
  if (data.current) {
    // Prefix relative bridge URLs with the bridge origin so media loads cleanly across origins/extensions
    const prefix = (p?: string) => (p && p.startsWith('/') ? `${base}${p}` : p);
    data.current = {
      ...data.current,
      mediaUrl: prefix(data.current.mediaUrl),
      webUrl: prefix(data.current.webUrl),
      previewUrl: prefix(data.current.previewUrl),
    };
  }
  return data;
}

/**
 * Subscribes to Server-Sent Events (/api/events) from the local Wallpaper Engine bridge.
 * Falls back cleanly if disconnected.
 */
export function subscribeWeBridge(
  baseUrl: string,
  monitor: string,
  onUpdate: (info: WeWallpaperInfo | null, monitors?: string[]) => void,
  onStatusChange: (connected: boolean, error?: string) => void,
): () => void {
  const base = normalizeBridgeBase(baseUrl);
  let closed = false;
  let source: EventSource | null = null;
  let retryTimer: number | null = null;

  async function refresh() {
    if (closed) return;
    try {
      const data = await fetchWeCurrent(base, monitor);
      if (closed) return;
      onStatusChange(true);
      onUpdate(data.current, data.monitors);
    } catch (err) {
      if (closed) return;
      onStatusChange(false, err instanceof Error ? err.message : '无法连接本地 WE 桥接服务');
    }
  }

  function connectSse() {
    if (closed) return;
    try {
      source?.close();
      source = new EventSource(`${base}/api/events?monitor=${encodeURIComponent(monitor)}`);
      source.onopen = () => {
        if (!closed) onStatusChange(true);
      };
      source.addEventListener('wallpaper', event => {
        if (closed) return;
        try {
          const parsed = JSON.parse((event as MessageEvent).data) as WeBridgeResponse;
          if (parsed.current) {
            const prefix = (p?: string) => (p && p.startsWith('/') ? `${base}${p}` : p);
            parsed.current = {
              ...parsed.current,
              mediaUrl: prefix(parsed.current.mediaUrl),
              webUrl: prefix(parsed.current.webUrl),
              previewUrl: prefix(parsed.current.previewUrl),
            };
          }
          onStatusChange(true);
          onUpdate(parsed.current, parsed.monitors);
        } catch {
          // ignore malformed SSE frame
        }
      });
      source.onerror = () => {
        if (closed) return;
        source?.close();
        source = null;
        onStatusChange(false, '未检测到本地 WE 桥接服务，可运行 npm run we-bridge 启动');
        retryTimer = window.setTimeout(() => {
          void refresh();
          connectSse();
        }, 6000);
      };
    } catch {
      onStatusChange(false, '无法建立本地 WE 桥接连接');
    }
  }

  void refresh();
  connectSse();

  return () => {
    closed = true;
    if (retryTimer !== null) window.clearTimeout(retryTimer);
    source?.close();
  };
}
