#!/usr/bin/env node
/**
 * Qidian Wallpaper Engine Local Bridge (Zero-dependency Node.js >= 20)
 *
 * Reads Wallpaper Engine's local `config.json`, watches for active wallpaper changes,
 * and exposes a localhost-only HTTP + SSE API for the browser startpage:
 *   - GET /api/status
 *   - GET /api/current?monitor=Monitor0
 *   - GET /api/events?monitor=Monitor0   (Server-Sent Events)
 *   - GET /media/file                     (HTTP Range streaming for Video / Preview)
 *   - GET /web/*                          (Static hosting for Web wallpapers)
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

const DEFAULT_WE_CONFIG_CANDIDATES = [
  'C:\\Program Files (x86)\\Steam\\steamapps\\common\\wallpaper_engine\\config.json',
  'C:\\Program Files\\Steam\\steamapps\\common\\wallpaper_engine\\config.json',
  'D:\\SteamLibrary\\steamapps\\common\\wallpaper_engine\\config.json',
  'E:\\SteamLibrary\\steamapps\\common\\wallpaper_engine\\config.json',
  '/mnt/c/Program Files (x86)/Steam/steamapps/common/wallpaper_engine/config.json',
  '/mnt/d/SteamLibrary/steamapps/common/wallpaper_engine/config.json',
];

export function detectWeConfigPath(explicitPath) {
  if (explicitPath) return path.resolve(explicitPath);
  if (process.env.WE_CONFIG_PATH) return path.resolve(process.env.WE_CONFIG_PATH);
  for (const candidate of DEFAULT_WE_CONFIG_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Converts a Windows path recorded inside WE's config.json to a local filesystem path
 * (handles WSL `/mnt/<drive>/...` translation automatically when running on Linux).
 */
export function normalizeWallpaperPath(rawPath, configDir) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  let normalized = rawPath.trim();
  if (!normalized) return null;

  if (process.platform !== 'win32') {
    const winDrive = normalized.match(/^([a-zA-Z]):[\\/](.*)$/);
    if (winDrive) {
      const drive = winDrive[1].toLowerCase();
      const rest = winDrive[2].replaceAll('\\', '/');
      const wslPath = `/mnt/${drive}/${rest}`;
      if (fs.existsSync(wslPath)) return wslPath;
    }
    normalized = normalized.replaceAll('\\', '/');
  }

  return path.isAbsolute(normalized) ? normalized : path.resolve(configDir, normalized);
}

/**
 * Parses Wallpaper Engine's config.json structure to locate active wallpaper per monitor.
 */
export function parseWeConfig(configJson, configPath, requestedMonitor = 'Monitor0') {
  const configDir = path.dirname(configPath);
  let selectedMap = null;

  // WE stores user profiles at top-level keys (e.g. "Alice", "?installdirectory", etc.)
  for (const [key, value] of Object.entries(configJson || {})) {
    if (key.startsWith('?')) continue;
    const candidate = value?.general?.wallpaperconfig?.selectedwallpapers;
    if (candidate && typeof candidate === 'object' && Object.keys(candidate).length > 0) {
      selectedMap = candidate;
      break;
    }
  }

  if (!selectedMap) {
    return { monitors: [], current: null };
  }

  const monitors = Object.keys(selectedMap);
  const monitorKey = selectedMap[requestedMonitor] ? requestedMonitor : monitors[0];
  const entry = selectedMap[monitorKey];
  const projectFile = normalizeWallpaperPath(entry?.file, configDir);

  if (!projectFile || !fs.existsSync(projectFile)) {
    return { monitors, current: null };
  }

  const stat = fs.statSync(projectFile);
  const projectDir = stat.isDirectory() ? projectFile : path.dirname(projectFile);
  const projectJsonPath = path.join(projectDir, 'project.json');

  let project = {};
  if (fs.existsSync(projectJsonPath)) {
    try {
      project = JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'));
    } catch {
      project = {};
    }
  }

  const rawType = String(project.type || '').toLowerCase();
  const type = ['video', 'web', 'scene', 'application'].includes(rawType) ? rawType : 'unknown';
  const title = String(project.title || path.basename(projectDir));
  const id = createHash('sha1').update(`${monitorKey}:${projectDir}:${project.file || ''}`).digest('hex').slice(0, 12);

  const mainFile = project.file ? path.resolve(projectDir, project.file) : null;
  const previewFile = project.preview ? path.resolve(projectDir, project.preview) : null;

  const isInside = target => {
    if (!target) return false;
    const rel = path.relative(projectDir, target);
    return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
  };

  const validMain = isInside(mainFile) && fs.existsSync(mainFile) ? mainFile : null;
  const validPreview = isInside(previewFile) && fs.existsSync(previewFile) ? previewFile : null;

  const current = {
    id,
    title,
    type,
    monitor: monitorKey,
    projectDir,
    mainFile: validMain,
    previewFile: validPreview,
    mediaUrl: type === 'video' && validMain ? `/media/video?id=${id}` : undefined,
    webUrl: type === 'web' && validMain ? `/web/${id}/${path.relative(projectDir, validMain).replaceAll('\\', '/')}` : undefined,
    previewUrl: validPreview ? `/media/preview?id=${id}` : undefined,
    updatedAt: Date.now(),
    note:
      type === 'scene'
        ? 'Scene 类型的专有着色器无法在浏览器直接运行，已自动回退显示壁纸预览图。'
        : undefined,
  };

  return { monitors, current };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function streamFileWithRange(req, res, filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
    res.end('Not found');
    return;
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const range = req.headers.range;

  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}`, 'Access-Control-Allow-Origin': '*' });
      res.end();
      return;
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
    if (start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}`, 'Access-Control-Allow-Origin': '*' });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Type': contentType,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Content-Length': stat.size,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

export function createBridgeServer({ configPath, host = '127.0.0.1', port = 41930 } = {}) {
  const resolvedConfig = detectWeConfigPath(configPath);
  const activeById = new Map();
  const sseClients = new Set();

  function readState(monitor = 'Monitor0') {
    if (!resolvedConfig || !fs.existsSync(resolvedConfig)) {
      return {
        ok: false,
        configPath: resolvedConfig || undefined,
        monitors: [],
        current: null,
        error: '未找到 Wallpaper Engine config.json，请通过 --config 或 WE_CONFIG_PATH 指定路径。',
      };
    }
    try {
      const raw = JSON.parse(fs.readFileSync(resolvedConfig, 'utf8'));
      const { monitors, current } = parseWeConfig(raw, resolvedConfig, monitor);
      if (current) {
        activeById.set(current.id, current);
      }
      const safeCurrent = current
        ? {
            id: current.id,
            title: current.title,
            type: current.type,
            monitor: current.monitor,
            mediaUrl: current.mediaUrl,
            webUrl: current.webUrl,
            previewUrl: current.previewUrl,
            updatedAt: current.updatedAt,
            note: current.note,
          }
        : null;
      return { ok: true, configPath: resolvedConfig, monitors, current: safeCurrent };
    } catch (err) {
      return {
        ok: false,
        configPath: resolvedConfig,
        monitors: [],
        current: null,
        error: `读取 config.json 失败：${err.message}`,
      };
    }
  }

  let watchTimer = null;
  let watcher = null;
  if (resolvedConfig && fs.existsSync(path.dirname(resolvedConfig))) {
    try {
      watcher = fs.watch(path.dirname(resolvedConfig), (_event, filename) => {
        if (filename && filename.toLowerCase() !== path.basename(resolvedConfig).toLowerCase()) return;
        clearTimeout(watchTimer);
        watchTimer = setTimeout(() => {
          for (const client of sseClients) {
            const payload = readState(client.monitor);
            client.res.write(`event: wallpaper\ndata: ${JSON.stringify(payload)}\n\n`);
          }
        }, 200);
      });
    } catch {
      // fallback to polling if fs.watch unsupported
    }
  }

  const server = http.createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      });
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url || '/', `http://${host}:${port}`);
    const pathname = parsedUrl.pathname;

    if (pathname === '/api/status') {
      sendJson(res, 200, {
        ok: true,
        service: 'qidian-we-bridge',
        configFound: Boolean(resolvedConfig && fs.existsSync(resolvedConfig)),
        configPath: resolvedConfig,
      });
      return;
    }

    if (pathname === '/api/current') {
      const monitor = parsedUrl.searchParams.get('monitor') || 'Monitor0';
      const data = readState(monitor);
      sendJson(res, data.ok ? 200 : 404, data);
      return;
    }

    if (pathname === '/api/events') {
      const monitor = parsedUrl.searchParams.get('monitor') || 'Monitor0';
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      const client = { res, monitor };
      sseClients.add(client);
      const initial = readState(monitor);
      res.write(`event: wallpaper\ndata: ${JSON.stringify(initial)}\n\n`);
      const keepAlive = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => {
        clearInterval(keepAlive);
        sseClients.delete(client);
      });
      return;
    }

    if (pathname === '/media/video' || pathname === '/media/preview') {
      const id = parsedUrl.searchParams.get('id') || '';
      let entry = activeById.get(id);
      if (!entry) {
        readState('Monitor0');
        entry = activeById.get(id);
      }
      const file = pathname === '/media/video' ? entry?.mainFile : entry?.previewFile;
      streamFileWithRange(req, res, file);
      return;
    }

    if (pathname.startsWith('/web/')) {
      const rest = pathname.slice('/web/'.length);
      const slash = rest.indexOf('/');
      const id = slash === -1 ? rest : rest.slice(0, slash);
      const relPath = slash === -1 ? 'index.html' : decodeURIComponent(rest.slice(slash + 1));
      const entry = activeById.get(id);
      if (!entry || entry.type !== 'web') {
        res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
        res.end('Not found');
        return;
      }
      const target = path.resolve(entry.projectDir, relPath);
      const relCheck = path.relative(entry.projectDir, target);
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      streamFileWithRange(req, res, target);
      return;
    }

    res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
    res.end('Not found');
  });

  server.on('close', () => {
    clearTimeout(watchTimer);
    watcher?.close();
    for (const c of sseClients) {
      c.res.end();
    }
    sseClients.clear();
  });

  return { server, readState };
}

// CLI entry point
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  let configPath;
  let port = Number(process.env.WE_BRIDGE_PORT || 41930);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--config' && args[i + 1]) configPath = args[++i];
    else if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
  }
  const { server } = createBridgeServer({ configPath, port });
  server.listen(port, '127.0.0.1', () => {
    const detected = detectWeConfigPath(configPath);
    console.log(`[qidian-we-bridge] Listening on http://127.0.0.1:${port}`);
    console.log(
      detected
        ? `[qidian-we-bridge] Watching Wallpaper Engine config: ${detected}`
        : '[qidian-we-bridge] Warning: config.json not auto-detected. Pass --config "C:\\...\\wallpaper_engine\\config.json"',
    );
  });
}
