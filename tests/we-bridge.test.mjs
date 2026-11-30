import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createBridgeServer, parseWeConfig } from '../we-bridge/server.mjs';

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qidian-we-test-'));
  const weDir = path.join(root, 'wallpaper_engine');
  const wpVideoDir = path.join(root, 'workshop', '1001');
  const wpWebDir = path.join(root, 'workshop', '1002');
  const wpSceneDir = path.join(root, 'workshop', '1003');

  fs.mkdirSync(weDir, { recursive: true });
  fs.mkdirSync(wpVideoDir, { recursive: true });
  fs.mkdirSync(wpWebDir, { recursive: true });
  fs.mkdirSync(wpSceneDir, { recursive: true });

  // Video wallpaper fixture
  const videoBytes = Buffer.from('0123456789abcdefghijklmnopqrstuvwxyz');
  fs.writeFileSync(path.join(wpVideoDir, 'loop.mp4'), videoBytes);
  fs.writeFileSync(path.join(wpVideoDir, 'preview.jpg'), Buffer.from('fakejpg'));
  fs.writeFileSync(
    path.join(wpVideoDir, 'project.json'),
    JSON.stringify({ title: 'Cyber Rain Video', type: 'video', file: 'loop.mp4', preview: 'preview.jpg' }),
  );

  // Web wallpaper fixture
  fs.writeFileSync(path.join(wpWebDir, 'index.html'), '<html><body>WE Web</body></html>');
  fs.writeFileSync(
    path.join(wpWebDir, 'project.json'),
    JSON.stringify({ title: 'Interactive Shader Web', type: 'web', file: 'index.html' }),
  );

  // Scene wallpaper fixture (falls back to preview)
  fs.writeFileSync(path.join(wpSceneDir, 'scene.pkg'), Buffer.from('binarypkg'));
  fs.writeFileSync(path.join(wpSceneDir, 'preview.gif'), Buffer.from('GIF89a'));
  fs.writeFileSync(
    path.join(wpSceneDir, 'project.json'),
    JSON.stringify({ title: 'Mountain Scene', type: 'scene', file: 'scene.pkg', preview: 'preview.gif' }),
  );

  const configPath = path.join(weDir, 'config.json');
  const configData = {
    '?installdirectory': weDir,
    TestUser: {
      general: {
        wallpaperconfig: {
          selectedwallpapers: {
            Monitor0: { file: path.join(wpVideoDir, 'project.json') },
            Monitor1: { file: path.join(wpWebDir, 'project.json') },
            Monitor2: { file: path.join(wpSceneDir, 'project.json') },
          },
        },
      },
    },
  };
  fs.writeFileSync(configPath, JSON.stringify(configData, null, 2));

  return { root, configPath, videoBytes };
}

test('parseWeConfig resolves video, web, and scene wallpapers across monitors', () => {
  const { root, configPath } = makeFixture();
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    const m0 = parseWeConfig(raw, configPath, 'Monitor0');
    assert.deepEqual(m0.monitors, ['Monitor0', 'Monitor1', 'Monitor2']);
    assert.equal(m0.current?.type, 'video');
    assert.equal(m0.current?.title, 'Cyber Rain Video');
    assert.ok(m0.current?.mediaUrl?.startsWith('/media/video?id='));

    const m1 = parseWeConfig(raw, configPath, 'Monitor1');
    assert.equal(m1.current?.type, 'web');
    assert.ok(m1.current?.webUrl?.endsWith('/index.html'));

    const m2 = parseWeConfig(raw, configPath, 'Monitor2');
    assert.equal(m2.current?.type, 'scene');
    assert.equal(m2.current?.mediaUrl, undefined);
    assert.ok(m2.current?.previewUrl?.startsWith('/media/preview?id='));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('WE bridge HTTP server serves /api/current, Range video streaming, web hosting, and rejects path traversal', async () => {
  const { root, configPath, videoBytes } = makeFixture();
  const { server } = createBridgeServer({ configPath, host: '127.0.0.1', port: 0 });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const statusRes = await fetch(`${base}/api/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.configFound, true);

    // Video wallpaper + HTTP Range streaming (206 Partial Content)
    const cur0 = await (await fetch(`${base}/api/current?monitor=Monitor0`)).json();
    assert.equal(cur0.ok, true);
    assert.equal(cur0.current.type, 'video');

    const rangeRes = await fetch(`${base}${cur0.current.mediaUrl}`, {
      headers: { Range: 'bytes=4-11' },
    });
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get('content-range'), `bytes 4-11/${videoBytes.length}`);
    assert.equal(await rangeRes.text(), '456789ab');

    // Web wallpaper static serving + traversal guard
    const cur1 = await (await fetch(`${base}/api/current?monitor=Monitor1`)).json();
    assert.equal(cur1.current.type, 'web');
    const webRes = await fetch(`${base}${cur1.current.webUrl}`);
    assert.equal(webRes.status, 200);
    assert.match(await webRes.text(), /WE Web/);

    const traversalRes = await fetch(`${base}/web/${cur1.current.id}/..%2F..%2Fwallpaper_engine%2Fconfig.json`);
    assert.equal(traversalRes.status, 403);

    // Scene wallpaper preview fallback
    const cur2 = await (await fetch(`${base}/api/current?monitor=Monitor2`)).json();
    assert.equal(cur2.current.type, 'scene');
    const previewRes = await fetch(`${base}${cur2.current.previewUrl}`);
    assert.equal(previewRes.status, 200);
    assert.equal(await previewRes.text(), 'GIF89a');
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
