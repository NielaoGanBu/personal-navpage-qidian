import type { WeatherForecastDay, WeatherSnapshot } from '../types';

const CACHE_KEY = 'qidian-weather-cache-v2';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export type WeatherIconKind =
  | 'sun'
  | 'moon'
  | 'partly-cloudy'
  | 'cloud'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export function describeWeatherCode(code: number, isDay = true): { label: string; icon: WeatherIconKind } {
  if (code === 0) return { label: '晴朗', icon: isDay ? 'sun' : 'moon' };
  if (code === 1 || code === 2) return { label: '多云', icon: 'partly-cloudy' };
  if (code === 3) return { label: '阴天', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: '雾', icon: 'fog' };
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { label: code >= 63 || code >= 81 ? '中大雨' : '小雨', icon: 'rain' };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: '降雪', icon: 'snow' };
  if ([95, 96, 99].includes(code)) return { label: '雷阵雨', icon: 'storm' };
  return { label: '多云', icon: 'partly-cloudy' };
}

export function formatTemp(celsius: number, unit: 'C' | 'F'): string {
  const value = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°`;
}

export function loadCachedWeather(city: string): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherSnapshot;
    if (parsed.city !== city) return null;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS * 4) return null; // allow stale display up to 2h if offline
    return parsed;
  } catch {
    return null;
  }
}

export function isWeatherFresh(snapshot: WeatherSnapshot | null, city: string): boolean {
  if (!snapshot || snapshot.city !== city) return false;
  return Date.now() - snapshot.fetchedAt < CACHE_TTL_MS;
}

function saveCachedWeather(snapshot: WeatherSnapshot) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchOpenMeteoWeather(
  city: string,
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<WeatherSnapshot> {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    forecast_days: '4',
    timezone: 'auto',
  });

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`天气服务返回 HTTP ${res.status}`);

  const json = (await res.json()) as {
    current?: {
      temperature_2m: number;
      apparent_temperature: number;
      relative_humidity_2m: number;
      wind_speed_10m: number;
      weather_code: number;
      is_day: number;
    };
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
    };
  };

  if (!json.current) throw new Error('天气数据格式异常');

  const daily: WeatherForecastDay[] = (json.daily?.time ?? []).slice(0, 4).map((date, idx) => ({
    date,
    code: json.daily?.weather_code?.[idx] ?? 2,
    tempMax: json.daily?.temperature_2m_max?.[idx] ?? json.current!.temperature_2m,
    tempMin: json.daily?.temperature_2m_min?.[idx] ?? json.current!.temperature_2m,
  }));

  const snapshot: WeatherSnapshot = {
    city,
    temperature: json.current.temperature_2m,
    apparentTemperature: json.current.apparent_temperature,
    humidity: json.current.relative_humidity_2m,
    windSpeed: json.current.wind_speed_10m,
    weatherCode: json.current.weather_code,
    isDay: json.current.is_day === 1,
    daily,
    fetchedAt: Date.now(),
  };

  saveCachedWeather(snapshot);
  return snapshot;
}

export interface CityCandidate {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

export async function searchCityOpenMeteo(query: string, signal?: AbortSignal): Promise<CityCandidate[]> {
  const q = query.trim();
  if (!q) return [];
  const params = new URLSearchParams({
    name: q,
    count: '5',
    language: 'zh',
    format: 'json',
  });
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`城市搜索失败（HTTP ${res.status}）`);
  const json = (await res.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  return (json.results ?? []).map(item => ({
    name: item.name,
    region: [item.admin1, item.country].filter(Boolean).join(' · '),
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}
