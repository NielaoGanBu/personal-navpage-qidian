import type { AppState } from '../types';
import { DEFAULT_STATE } from '../data/defaults';

const STORAGE_KEY = 'qidian-desktop-state-v2';

function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function validateAndMergeState(raw: unknown): AppState {
  const base = cloneState(DEFAULT_STATE);
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<AppState>;
  if (data.version !== 2) return base;

  return {
    ...base,
    brandName: typeof data.brandName === 'string' && data.brandName.trim() ? data.brandName.slice(0, 24) : base.brandName,
    showSeconds: typeof data.showSeconds === 'boolean' ? data.showSeconds : base.showSeconds,
    greetingMode: data.greetingMode === 'auto' || data.greetingMode === 'custom' || data.greetingMode === 'none'
      ? data.greetingMode
      : base.greetingMode,
    customGreeting: typeof data.customGreeting === 'string' ? data.customGreeting.slice(0, 60) : base.customGreeting,
    engines: Array.isArray(data.engines) && data.engines.length > 0 ? data.engines : base.engines,
    defaultEngineId: typeof data.defaultEngineId === 'string' ? data.defaultEngineId : base.defaultEngineId,
    dockSites: Array.isArray(data.dockSites) ? data.dockSites : base.dockSites,
    stacks: Array.isArray(data.stacks) ? data.stacks : base.stacks,
    bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : base.bookmarks,
    todos: Array.isArray(data.todos) ? data.todos : base.todos,
    note: typeof data.note === 'string' ? data.note : base.note,
    dock: {
      iconSize: clampNumber(data.dock?.iconSize, 36, 68, base.dock.iconSize),
      barPadding: clampNumber(data.dock?.barPadding, 6, 20, base.dock.barPadding),
      magnification: typeof data.dock?.magnification === 'boolean' ? data.dock.magnification : base.dock.magnification,
      magnificationScale: clampNumber(data.dock?.magnificationScale, 1.25, 1.9, base.dock.magnificationScale),
    },
    weather: {
      enabled: typeof data.weather?.enabled === 'boolean' ? data.weather.enabled : base.weather.enabled,
      city: typeof data.weather?.city === 'string' && data.weather.city.trim() ? data.weather.city.slice(0, 30) : base.weather.city,
      latitude: clampNumber(data.weather?.latitude, -90, 90, base.weather.latitude),
      longitude: clampNumber(data.weather?.longitude, -180, 180, base.weather.longitude),
      unit: data.weather?.unit === 'F' ? 'F' : 'C',
    },
    wallpaper: {
      ...base.wallpaper,
      ...(data.wallpaper && typeof data.wallpaper === 'object' ? data.wallpaper : {}),
    },
    sync: {
      ...base.sync,
      ...(data.sync && typeof data.sync === 'object' ? data.sync : {}),
    },
  };
}

export function loadAppState(): AppState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return cloneState(DEFAULT_STATE);
    return validateAndMergeState(JSON.parse(stored));
  } catch {
    return cloneState(DEFAULT_STATE);
  }
}

export function saveAppState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportStateJson(state: AppState): string {
  // Never export sensitive sync tokens by default unless user explicitly configures sync
  const safeCopy: AppState = cloneState(state);
  safeCopy.sync.gistToken = '';
  safeCopy.sync.webdavPassword = '';
  return JSON.stringify(safeCopy, null, 2);
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
