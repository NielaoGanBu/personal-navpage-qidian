const LOCAL_SITE_ICONS: Record<string, string> = {
  'google.com': 'google.png',
  'github.com': 'github.svg',
  'bilibili.com': 'bilibili.svg',
  'zhihu.com': 'zhihu.svg',
  'youtube.com': 'youtube.png',
  'chatgpt.com': 'chatgpt.ico',
  'chat.openai.com': 'chatgpt.ico',
  'mail.google.com': 'gmail.ico',
  'notion.so': 'notion.ico',
  'notion.com': 'notion.ico',
  'douban.com': 'douban.svg',
  'sspai.com': 'sspai.ico',
  'v2ex.com': 'v2ex.png',
  'taobao.com': 'taobao.ico',
  'x.com': 'x.png',
  'twitter.com': 'x.png',
  'reddit.com': 'reddit.svg',
  'discord.com': 'discord.png',
  'discord.gg': 'discord.png',
  'telegram.org': 'telegram.png',
  't.me': 'telegram.png',
  'wikipedia.org': 'wikipedia.png',
  'stackoverflow.com': 'stackoverflow.svg',
  'spotify.com': 'spotify.png',
  'twitch.tv': 'twitch.png',
  'linkedin.com': 'linkedin.ico',
  'dropbox.com': 'dropbox.ico',
  'netflix.com': 'netflix.ico',
};

export function resolveSiteIcon(url: string, customIcon?: string): { primary: string | null; fallbackFavicon: string | null } {
  let host = '';
  let origin = '';
  try {
    const parsed = new URL(url);
    host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    origin = parsed.origin;
  } catch {
    return { primary: customIcon || null, fallbackFavicon: null };
  }

  let candidate = host;
  while (candidate && !LOCAL_SITE_ICONS[candidate] && candidate.includes('.')) {
    candidate = candidate.slice(candidate.indexOf('.') + 1);
  }
  const localFile = LOCAL_SITE_ICONS[candidate];
  const localUrl = localFile ? `./icons/${localFile}` : null;
  const favicon = origin ? `${origin}/favicon.ico` : null;

  if (customIcon && customIcon.trim()) {
    return { primary: customIcon.trim(), fallbackFavicon: localUrl || favicon };
  }
  return { primary: localUrl || favicon, fallbackFavicon: localUrl ? favicon : null };
}

export function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}
