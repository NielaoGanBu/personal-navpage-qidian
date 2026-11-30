import type { AppState, CloudSyncConfig } from '../types';
import { exportStateJson, validateAndMergeState } from './storage';

const GIST_FILENAME = 'qidian-desktop-v2.json';

export async function pushCloudSync(state: AppState): Promise<{ gistId?: string; syncedAt: string }> {
  const { sync } = state;
  const payload = exportStateJson(state);
  const syncedAt = new Date().toISOString();

  if (sync.provider === 'gist') {
    if (!sync.gistToken.trim()) throw new Error('请填写 GitHub Personal Access Token（需 gist 权限）。');
    const isUpdate = Boolean(sync.gistId.trim());
    const endpoint = isUpdate
      ? `https://api.github.com/gists/${encodeURIComponent(sync.gistId.trim())}`
      : 'https://api.github.com/gists';

    const res = await fetch(endpoint, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${sync.gistToken.trim()}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: '起点 · 个人桌面起始页同步配置',
        public: false,
        files: {
          [GIST_FILENAME]: { content: payload },
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`GitHub Gist 上传失败（HTTP ${res.status}）`);
    }
    const json = (await res.json()) as { id?: string };
    return { gistId: json.id || sync.gistId, syncedAt };
  }

  if (sync.provider === 'webdav') {
    if (!sync.webdavUrl.trim()) throw new Error('请填写 WebDAV 完整文件地址（例如 https://dav.example.com/qidian.json）。');
    const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8' };
    if (sync.webdavUser.trim()) {
      headers.Authorization = `Basic ${btoa(`${sync.webdavUser.trim()}:${sync.webdavPassword}`)}`;
    }
    const res = await fetch(sync.webdavUrl.trim(), {
      method: 'PUT',
      headers,
      body: payload,
    });
    if (!res.ok) {
      throw new Error(`WebDAV 上传失败（HTTP ${res.status}），请确认服务端允许跨域 (CORS)。`);
    }
    return { syncedAt };
  }

  throw new Error('请先选择 GitHub Gist 或 WebDAV 同步方式。');
}

export async function pullCloudSync(sync: CloudSyncConfig): Promise<AppState> {
  if (sync.provider === 'gist') {
    if (!sync.gistId.trim()) throw new Error('请填写要拉取的 Gist ID。');
    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
    if (sync.gistToken.trim()) {
      headers.Authorization = `Bearer ${sync.gistToken.trim()}`;
    }
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(sync.gistId.trim())}`, { headers });
    if (!res.ok) {
      throw new Error(`GitHub Gist 拉取失败（HTTP ${res.status}）`);
    }
    const json = (await res.json()) as { files?: Record<string, { content?: string }> };
    const file = json.files?.[GIST_FILENAME] ?? Object.values(json.files ?? {})[0];
    if (!file?.content) throw new Error('Gist 中未找到有效的配置文件。');
    const parsed = validateAndMergeState(JSON.parse(file.content));
    parsed.sync = { ...sync, lastSyncedAt: new Date().toISOString() };
    return parsed;
  }

  if (sync.provider === 'webdav') {
    if (!sync.webdavUrl.trim()) throw new Error('请填写 WebDAV 文件地址。');
    const headers: Record<string, string> = {};
    if (sync.webdavUser.trim()) {
      headers.Authorization = `Basic ${btoa(`${sync.webdavUser.trim()}:${sync.webdavPassword}`)}`;
    }
    const res = await fetch(sync.webdavUrl.trim(), { headers });
    if (!res.ok) {
      throw new Error(`WebDAV 拉取失败（HTTP ${res.status}）。`);
    }
    const text = await res.text();
    const parsed = validateAndMergeState(JSON.parse(text));
    parsed.sync = { ...sync, lastSyncedAt: new Date().toISOString() };
    return parsed;
  }

  throw new Error('请先选择同步方式。');
}
