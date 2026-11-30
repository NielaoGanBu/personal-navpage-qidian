import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  Moon,
  RefreshCw,
  Search,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { WeatherSettings, WeatherSnapshot } from '../types';
import {
  describeWeatherCode,
  fetchOpenMeteoWeather,
  formatTemp,
  isWeatherFresh,
  loadCachedWeather,
  searchCityOpenMeteo,
  type CityCandidate,
  type WeatherIconKind,
} from '../lib/weather';

interface WeatherPillProps {
  settings: WeatherSettings;
  onUpdate: (patch: Partial<WeatherSettings>) => void;
  onNotify: (msg: string) => void;
}

const WEEKDAYS_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function WeatherGlyph({ kind, className = 'w-4 h-4' }: { kind: WeatherIconKind; className?: string }) {
  switch (kind) {
    case 'sun':
      return <Sun className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'snow':
      return <Snowflake className={className} />;
    case 'storm':
      return <CloudLightning className={className} />;
    default:
      return <CloudSun className={className} />;
  }
}

function formatDayLabel(isoDate: string, idx: number): string {
  if (idx === 0) return '今天';
  if (idx === 1) return '明天';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate.slice(5);
  return WEEKDAYS_SHORT[d.getDay()];
}

export function WeatherPill({ settings, onUpdate, onNotify }: WeatherPillProps) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<WeatherSnapshot | null>(() => loadCachedWeather(settings.city));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [candidates, setCandidates] = useState<CityCandidate[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const refreshWeather = useCallback(
    async (force = false) => {
      if (!settings.enabled) return;
      const cached = loadCachedWeather(settings.city);
      if (cached) setSnapshot(cached);
      if (!force && isWeatherFresh(cached, settings.city)) return;

      setLoading(true);
      setError('');
      try {
        const next = await fetchOpenMeteoWeather(settings.city, settings.latitude, settings.longitude);
        setSnapshot(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : '天气获取失败');
      } finally {
        setLoading(false);
      }
    },
    [settings.enabled, settings.city, settings.latitude, settings.longitude],
  );

  useEffect(() => {
    void refreshWeather(false);
  }, [refreshWeather]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!settings.enabled) return null;

  const info = snapshot ? describeWeatherCode(snapshot.weatherCode, snapshot.isDay) : null;

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = cityQuery.trim();
    if (!q) return;
    setSearchingCity(true);
    try {
      const list = await searchCityOpenMeteo(q);
      setCandidates(list);
      if (list.length === 0) onNotify(`未找到城市「${q}」`);
    } catch {
      onNotify('城市搜索失败，请检查网络连接');
    } finally {
      setSearchingCity(false);
    }
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      onNotify('当前浏览器不支持自动定位');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        onUpdate({
          city: '当前位置',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
        setCandidates([]);
        setCityQuery('');
        onNotify('已切换至当前定位天气');
      },
      () => {
        setLoading(false);
        onNotify('定位被拒绝，可手动输入城市名切换');
      },
      { timeout: 8000 },
    );
  };

  return (
    <div ref={wrapRef} className="zen-fade relative" onClick={e => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="glass-bar h-8 px-3 rounded-full text-xs inline-flex items-center gap-2 cursor-pointer transition-opacity opacity-85 hover:opacity-100"
        title="查看天气详情与切换城市"
      >
        <WeatherGlyph kind={info?.icon ?? 'partly-cloudy'} className="w-3.5 h-3.5 shrink-0" />
        <span className="font-semibold tabular-nums">
          {snapshot ? formatTemp(snapshot.temperature, settings.unit) : loading ? '...' : '--°'}
        </span>
        <span className="opacity-80 hidden sm:inline">
          {info ? `${info.label} · ` : ''}
          {settings.city}
        </span>
      </button>

      {open && (
        <div className="glass-surface absolute left-0 top-[calc(100%+10px)] w-[min(310px,calc(100vw-24px))] max-h-[min(76dvh,480px)] overflow-y-auto custom-scroll rounded-[24px] p-4 space-y-3.5 text-xs z-40 anim-rise">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{settings.city}</span>
                {info && (
                  <span className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
                    {info.label}
                  </span>
                )}
              </div>
              <div className="text-3xl font-light tabular-nums mt-1 leading-none">
                {snapshot ? formatTemp(snapshot.temperature, settings.unit) : '--°'}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdate({ unit: settings.unit === 'C' ? 'F' : 'C' })}
                className="h-7 px-2 rounded-lg text-[11px] font-medium cursor-pointer hover:bg-[var(--glass-active)]"
                style={{ background: 'var(--glass-input)' }}
                title="切换摄氏 / 华氏"
              >
                °{settings.unit}
              </button>
              <button
                type="button"
                onClick={() => void refreshWeather(true)}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer hover:bg-[var(--glass-active)]"
                style={{ background: 'var(--glass-input)' }}
                title="刷新天气"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Metrics Row */}
          {snapshot && (
            <div
              className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl text-[11px]"
              style={{ background: 'var(--glass-input)' }}
            >
              <div className="flex flex-col items-center gap-0.5">
                <Thermometer className="w-3.5 h-3.5 opacity-65" />
                <span style={{ color: 'var(--glass-muted)' }}>体感</span>
                <span className="font-semibold tabular-nums">
                  {formatTemp(snapshot.apparentTemperature, settings.unit)}
                </span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <Droplets className="w-3.5 h-3.5 opacity-65" />
                <span style={{ color: 'var(--glass-muted)' }}>湿度</span>
                <span className="font-semibold tabular-nums">{Math.round(snapshot.humidity)}%</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <Wind className="w-3.5 h-3.5 opacity-65" />
                <span style={{ color: 'var(--glass-muted)' }}>风速</span>
                <span className="font-semibold tabular-nums">{Math.round(snapshot.windSpeed)} km/h</span>
              </div>
            </div>
          )}

          {/* 4-Day Forecast */}
          {snapshot && snapshot.daily.length > 0 && (
            <div className="space-y-1">
              {snapshot.daily.map((day, idx) => {
                const desc = describeWeatherCode(day.code, true);
                return (
                  <div
                    key={day.date}
                    className="px-2.5 py-1.5 rounded-xl flex items-center justify-between text-[11px]"
                    style={{ background: idx === 0 ? 'var(--glass-hover)' : 'transparent' }}
                  >
                    <span className="w-10 font-medium">{formatDayLabel(day.date, idx)}</span>
                    <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--glass-muted)' }}>
                      <WeatherGlyph kind={desc.icon} className="w-3.5 h-3.5" />
                      {desc.label}
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatTemp(day.tempMin, settings.unit)} / {formatTemp(day.tempMax, settings.unit)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <p className="text-[11px] text-amber-400 leading-relaxed">
              {error}（离线或受限网络环境下将保留最近缓存）
            </p>
          )}

          {/* City Search */}
          <div className="pt-2.5 border-t space-y-2" style={{ borderColor: 'var(--surface-border)' }}>
            <form onSubmit={e => void handleCitySearch(e)} className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  value={cityQuery}
                  onChange={e => setCityQuery(e.target.value)}
                  placeholder="搜索城市（如 北京、深圳、Tokyo）"
                  className="w-full h-8 pl-7 pr-2.5 rounded-xl border outline-none text-[11px] placeholder:text-[var(--glass-faint)]"
                  style={{
                    background: 'var(--glass-input)',
                    borderColor: 'var(--surface-border)',
                    color: 'var(--glass-ink)',
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={searchingCity}
                className="h-8 px-2.5 rounded-xl text-[11px] font-medium cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                搜
              </button>
              <button
                type="button"
                onClick={handleGeolocate}
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer hover:bg-[var(--glass-active)]"
                style={{ background: 'var(--glass-input)' }}
                title="使用浏览器当前定位"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
            </form>

            {candidates.length > 0 && (
              <div className="space-y-1 max-h-32 overflow-y-auto custom-scroll">
                {candidates.map(c => (
                  <button
                    key={`${c.name}-${c.latitude}-${c.longitude}`}
                    type="button"
                    onClick={() => {
                      onUpdate({ city: c.name, latitude: c.latitude, longitude: c.longitude });
                      setCandidates([]);
                      setCityQuery('');
                      notifyCity(c.name, onNotify);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl text-left hover:bg-[var(--glass-hover)] flex items-center justify-between text-[11px] cursor-pointer"
                  >
                    <span className="font-medium">{c.name}</span>
                    <span className="truncate ml-2" style={{ color: 'var(--glass-muted)' }}>
                      {c.region}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[11px]" style={{ color: 'var(--glass-faint)' }}>
              <span>数据：Open-Meteo</span>
              <button
                type="button"
                onClick={() => {
                  onUpdate({ enabled: false });
                  setOpen(false);
                  onNotify('已隐藏天气，可在「启动台 → 搜索与时钟」重新开启');
                }}
                className="hover:underline cursor-pointer"
              >
                隐藏天气
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function notifyCity(city: string, onNotify: (msg: string) => void) {
  onNotify(`已切换天气城市：${city}`);
}
