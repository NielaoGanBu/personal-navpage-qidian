import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('production build and MV3 extension artifacts exist with valid CSP and zero inline scripts', () => {
  const webHtmlPath = path.join(ROOT, 'dist', 'index.html');
  const extDir = path.join(ROOT, 'dist-extension', 'qidian-newtab');
  const newtabPath = path.join(extDir, 'newtab.html');
  const manifestPath = path.join(extDir, 'manifest.json');

  assert.ok(fs.existsSync(webHtmlPath), 'dist/index.html should exist after build');
  assert.ok(fs.existsSync(newtabPath), 'dist-extension/qidian-newtab/newtab.html should exist');
  assert.ok(fs.existsSync(manifestPath), 'dist-extension/qidian-newtab/manifest.json should exist');

  const newtabHtml = fs.readFileSync(newtabPath, 'utf8');
  assert.match(newtabHtml, /extension-boot\.js/);
  const scripts = [...newtabHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 2, 'newtab.html should include boot script and Vite bundle');
  for (const [, attrs, body] of scripts) {
    assert.equal(body.trim(), '', 'MV3 extension pages must not contain inline scripts');
    assert.match(attrs, /\bsrc\s*=/, 'Every script tag must reference an external file');
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.chrome_url_overrides.newtab, 'newtab.html');

  // Ensure preserved local brand icons are bundled into both web and extension outputs
  assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'icons', 'github.svg')));
  assert.ok(fs.existsSync(path.join(extDir, 'icons', 'github.svg')));
});
