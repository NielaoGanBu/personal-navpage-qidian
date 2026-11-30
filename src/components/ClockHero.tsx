import { useEffect, useState } from 'react';
import type { ReadabilityProfile } from '../types';

interface ClockHeroProps {
  showSeconds: boolean;
  greetingMode: 'auto' | 'custom' | 'none';
  customGreeting: string;
  readability: ReadabilityProfile;
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function getAutoGreeting(hour: number): string {
  if (hour < 6) return '夜深了';
  if (hour < 11) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function ClockHero({
  showSeconds,
  greetingMode,
  customGreeting,
  readability,
}: ClockHeroProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), showSeconds ? 1000 : 15000);
    return () => window.clearInterval(interval);
  }, [showSeconds]);

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const datePart = `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`;

  const greetingText =
    greetingMode === 'none'
      ? ''
      : greetingMode === 'custom' && customGreeting.trim()
        ? customGreeting.trim()
        : getAutoGreeting(now.getHours());

  return (
    <div className="text-center select-none mb-[clamp(14px,3.2vh,28px)]">
      <div
        className="clock-display font-extralight tracking-tight tabular-nums clock-shadow transition-colors duration-300"
        style={{ color: readability.clockTextColor }}
      >
        {hh}:{mm}
        {showSeconds && <span className="clock-seconds opacity-75 ml-1">:{ss}</span>}
      </div>
      <div
        className="mt-2.5 text-xs sm:text-[15px] tracking-wide clock-shadow transition-colors duration-300"
        style={{ color: readability.clockSubColor }}
      >
        {greetingText ? `${datePart} · ${greetingText}` : datePart}
      </div>
    </div>
  );
}
