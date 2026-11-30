import type { AppState, BuiltinWallpaperId } from '../types';

export interface BuiltinWallpaperMeta {
  id: BuiltinWallpaperId;
  name: string;
  subtitle: string;
  preview: string;
}

export const BUILTIN_WALLPAPERS: BuiltinWallpaperMeta[] = [
  {
    id: 'alpine',
    name: '雪山晨曦',
    subtitle: '冷暖交错的阿尔卑斯破晓',
    preview: 'linear-gradient(155deg,#12253c,#3b6a8d 48%,#e3ab82 82%,#1b2b39)',
  },
  {
    id: 'kyoto',
    name: '岚山暮色',
    subtitle: '低饱和晚霞与远山剪影',
    preview: 'linear-gradient(155deg,#1b1e30,#564761 46%,#d18666 78%,#1a1d28)',
  },
  {
    id: 'aurora',
    name: '北欧极夜',
    subtitle: '星空与青翠极光带',
    preview: 'linear-gradient(155deg,#040b14,#0c2531 50%,#32a898 76%,#071219)',
  },
  {
    id: 'dunes',
    name: '鎏金沙丘',
    subtitle: '柔和光影曲线',
    preview: 'linear-gradient(155deg,#272634,#825742 46%,#dca672 78%,#3b241b)',
  },
  {
    id: 'pines',
    name: '雾林清晓',
    subtitle: '克制护眼的松烟青绿',
    preview: 'linear-gradient(155deg,#152424,#365854 48%,#95b2a6 82%,#182625)',
  },
  {
    id: 'snowpeak',
    name: '晴雪素白',
    subtitle: '高明度极简雪景（测试亮底自适应）',
    preview: 'linear-gradient(155deg,#e2ecf4,#f4f7fa 52%,#d6e1ea 85%,#b7c7d6)',
  },
];

export const DEFAULT_STATE: AppState = {
  version: 2,
  brandName: '起点',
  showSeconds: false,
  greetingMode: 'auto',
  customGreeting: '',
  defaultEngineId: 'google',
  engines: [
    { id: 'google', name: 'Google', url: 'https://www.google.com/search?q={q}', accent: '#4285f4' },
    { id: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q={q}', accent: '#0ea5e9' },
    { id: 'baidu', name: '百度', url: 'https://www.baidu.com/s?wd={q}', accent: '#3b82f6' },
    { id: 'github', name: 'GitHub', url: 'https://github.com/search?q={q}', accent: '#94a3b8' },
    { id: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q={q}', accent: '#f97316' },
  ],
  dockSites: [
    { id: 'dock-google', name: 'Google', url: 'https://www.google.com/', color: '#3b82f6', badge: 'G' },
    { id: 'dock-github', name: 'GitHub', url: 'https://github.com/', color: '#24292f', badge: 'GH' },
    { id: 'dock-chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', color: '#10a37f', badge: 'AI' },
    { id: 'dock-notion', name: 'Notion', url: 'https://www.notion.so/', color: '#272a30', badge: 'N' },
    { id: 'dock-gmail', name: 'Gmail', url: 'https://mail.google.com/', color: '#dc2626', badge: 'M' },
    { id: 'dock-bilibili', name: '哔哩哔哩', url: 'https://www.bilibili.com/', color: '#00a1d6', badge: '哔' },
  ],
  stacks: [
    {
      id: 'stack-ai',
      name: 'AI 助手',
      items: [
        { id: 'ai-chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', color: '#10a37f', badge: 'AI' },
        { id: 'ai-claude', name: 'Claude', url: 'https://claude.ai/', color: '#c96442', badge: 'Cl' },
        { id: 'ai-perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai/', color: '#1f7a8c', badge: 'Px' },
        { id: 'ai-deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com/', color: '#4d6bfe', badge: 'DS' },
      ],
    },
    {
      id: 'stack-dev',
      name: '开发工具',
      items: [
        { id: 'dev-github', name: 'GitHub', url: 'https://github.com/', color: '#24292f', badge: 'GH' },
        { id: 'dev-v2ex', name: 'V2EX', url: 'https://www.v2ex.com/', color: '#334155', badge: 'V2' },
        { id: 'dev-so', name: 'StackOverflow', url: 'https://stackoverflow.com/', color: '#f48024', badge: 'SO' },
        { id: 'dev-mdn', name: 'MDN Docs', url: 'https://developer.mozilla.org/', color: '#2563eb', badge: 'MD' },
      ],
    },
    {
      id: 'stack-media',
      name: '阅读影音',
      items: [
        { id: 'm-yt', name: 'YouTube', url: 'https://www.youtube.com/', color: '#e62117', badge: 'YT' },
        { id: 'm-zhihu', name: '知乎', url: 'https://www.zhihu.com/', color: '#0066ff', badge: '知' },
        { id: 'm-douban', name: '豆瓣', url: 'https://www.douban.com/', color: '#007722', badge: '豆' },
        { id: 'm-sspai', name: '少数派', url: 'https://sspai.com/', color: '#d71a1b', badge: 'π' },
      ],
    },
  ],
  bookmarks: [
    { id: 'bm-1', name: 'Wikipedia', url: 'https://www.wikipedia.org/', color: '#475569', badge: 'W', category: '阅读' },
    { id: 'bm-2', name: 'Reddit', url: 'https://www.reddit.com/', color: '#ff4500', badge: 'Re', category: '社区' },
    { id: 'bm-3', name: 'X', url: 'https://x.com/', color: '#18181b', badge: 'X', category: '社区' },
    { id: 'bm-4', name: 'Discord', url: 'https://discord.com/', color: '#5865f2', badge: 'Dc', category: '社区' },
    { id: 'bm-5', name: 'Spotify', url: 'https://open.spotify.com/', color: '#1db954', badge: 'Sp', category: '影音' },
    { id: 'bm-6', name: 'Netflix', url: 'https://www.netflix.com/', color: '#e50914', badge: 'Nf', category: '影音' },
    { id: 'bm-7', name: '淘宝', url: 'https://www.taobao.com/', color: '#ff5000', badge: '淘', category: '生活' },
    { id: 'bm-8', name: 'Dropbox', url: 'https://www.dropbox.com/', color: '#0061ff', badge: 'Db', category: '效率' },
  ],
  todos: [
    { id: 't-1', text: '探索底部 Dock 文件夹与拖拽排序', done: false },
    { id: 't-2', text: '试试上传本地图片 / MP4 视频或连接 Wallpaper Engine', done: false },
  ],
  note: '',
  dock: {
    iconSize: 48,
    barPadding: 10,
    magnification: true,
    magnificationScale: 1.55,
  },
  weather: {
    enabled: true,
    city: '上海',
    latitude: 31.2304,
    longitude: 121.4737,
    unit: 'C',
  },
  wallpaper: {
    source: 'builtin',
    builtinId: 'alpine',
    mediaId: null,
    blurPx: 0,
    dimOverride: null,
    autoReadability: true,
    glassTone: 'auto',
    weBridgeUrl: 'http://127.0.0.1:41930',
    weMonitor: 'Monitor0',
  },
  sync: {
    provider: 'none',
    gistId: '',
    gistToken: '',
    webdavUrl: '',
    webdavUser: '',
    webdavPassword: '',
    lastSyncedAt: null,
  },
};
