import { useEffect, useState } from 'react';
import type { SiteItem } from '../types';
import { resolveSiteIcon } from '../data/siteIcons';

interface SiteIconProps {
  site: SiteItem;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-4 h-4 rounded-[5px]', img: 'w-[70%] h-[70%]', text: 'text-[8px]' },
  sm: { box: 'w-7 h-7 rounded-lg', img: 'w-[60%] h-[60%]', text: 'text-[10px]' },
  md: { box: 'w-11 h-11 rounded-[14px]', img: 'w-[62%] h-[62%]', text: 'text-sm' },
  lg: { box: 'w-12 h-12 rounded-[15px]', img: 'w-[62%] h-[62%]', text: 'text-base' },
};

export function SiteIcon({ site, size = 'md', className = '' }: SiteIconProps) {
  const { primary, fallbackFavicon } = resolveSiteIcon(site.url, site.icon);
  const [src, setSrc] = useState<string | null>(primary);
  const [triedFallback, setTriedFallback] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSrc(primary);
    setTriedFallback(false);
    setLoaded(false);
  }, [primary]);

  const spec = SIZE_MAP[size];
  const monogram = site.badge?.trim() || [...site.name].slice(0, 2).join('').toUpperCase() || '?';

  const handleError = () => {
    if (!triedFallback && fallbackFavicon && fallbackFavicon !== src) {
      setTriedFallback(true);
      setSrc(fallbackFavicon);
    } else {
      setSrc(null);
      setLoaded(false);
    }
  };

  return (
    <span
      className={`${spec.box} inline-flex items-center justify-center shrink-0 overflow-hidden select-none transition-colors ${className}`}
      style={{
        background: loaded ? 'rgba(255, 255, 255, 0.94)' : site.color,
      }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={handleError}
          className={`${spec.img} object-contain ${loaded ? 'opacity-100' : 'opacity-0 absolute'}`}
        />
      ) : null}
      {!loaded && <span className={`${spec.text} font-bold text-white leading-none`}>{monogram}</span>}
    </span>
  );
}
