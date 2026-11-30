export interface SiteItem {
  id: string;
  name: string;
  url: string;
  color: string;
  badge?: string;
  icon?: string;
  category?: string;
}

export interface DockStack {
  id: string;
  name: string;
  items: SiteItem[];
}

export interface SearchEngine {
  id: string;
  name: string;
  url: string; // must contain {q}
  accent: string;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export type BuiltinWallpaperId = 'alpine' | 'kyoto' | 'aurora' | 'dunes' | 'pines' | 'snowpeak';

export type WallpaperSource = 'builtin' | 'local-image' | 'local-video' | 'we-bridge';

export type GlassToneMode = 'auto' | 'dark' | 'light';

export interface WallpaperConfig {
  source: WallpaperSource;
  builtinId: BuiltinWallpaperId;
  mediaId: string | null; // IndexedDB key for local-image / local-video
  mediaName?: string;
  blurPx: number;
  dimOverride: number | null; // null = auto readability scrim
  autoReadability: boolean;
  glassTone: GlassToneMode;
  weBridgeUrl: string;
  weMonitor: string;
}

export interface CloudSyncConfig {
  provider: 'none' | 'gist' | 'webdav';
  gistId: string;
  gistToken: string;
  webdavUrl: string;
  webdavUser: string;
  webdavPassword: string;
  lastSyncedAt: string | null;
}

export interface DockSettings {
  iconSize: number;           // 36..68 px
  barPadding: number;         // 6..20 px (controls Dock bar height)
  magnification: boolean;     // macOS fish-eye magnification toggle
  magnificationScale: number; // 1.25..1.9
}

export interface WeatherSettings {
  enabled: boolean;
  city: string;
  latitude: number;
  longitude: number;
  unit: 'C' | 'F';
}

export interface WeatherForecastDay {
  date: string;
  code: number;
  tempMax: number;
  tempMin: number;
}

export interface WeatherSnapshot {
  city: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  isDay: boolean;
  daily: WeatherForecastDay[];
  fetchedAt: number;
}

export interface AppState {
  version: 2;
  brandName: string;
  showSeconds: boolean;
  greetingMode: 'auto' | 'custom' | 'none';
  customGreeting: string;
  defaultEngineId: string;
  engines: SearchEngine[];
  dockSites: SiteItem[];
  stacks: DockStack[];
  bookmarks: SiteItem[];
  todos: TodoItem[];
  note: string;
  dock: DockSettings;
  weather: WeatherSettings;
  wallpaper: WallpaperConfig;
  sync: CloudSyncConfig;
}

export interface RegionSample {
  luminance: number; // 0..1 (WCAG relative luminance)
  variance: number;  // 0..1 (visual busyness / contrast spread)
}

export interface ReadabilityProfile {
  tone: 'dark' | 'light'; // 'dark' = dark translucent glass + white text; 'light' = frosted light glass + dark ink
  clockTextColor: string;
  clockSubColor: string;
  heroScrimOpacity: number;
  dockScrimOpacity: number;
  glassBgOpacity: number;
  surfaceBgOpacity: number;
  extraBlurPx: number;
  regions: {
    hero: RegionSample;
    search: RegionSample;
    dock: RegionSample;
  };
}

export interface WeWallpaperInfo {
  id: string;
  title: string;
  type: 'video' | 'web' | 'scene' | 'application' | 'unknown';
  monitor: string;
  mediaUrl?: string;
  webUrl?: string;
  previewUrl?: string;
  file?: string;
  updatedAt: number;
  note?: string;
}

export interface WeBridgeStatus {
  connected: boolean;
  checking: boolean;
  error?: string;
  current: WeWallpaperInfo | null;
  monitors?: string[];
}
