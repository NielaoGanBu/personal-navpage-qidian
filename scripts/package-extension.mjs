/**
 * Packages Vite production build (`dist/`) + `extension/` metadata into a self-contained
 * Chromium Manifest V3 offline New Tab extension (`dist-extension/qidian-newtab/` + `.zip`).
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_WEB = path.join(ROOT, 'dist');
const OUT_DIR = path.join(ROOT, 'dist-extension');
const STAGE_DIR = path.join(OUT_DIR, 'qidian-newtab');

if (!fs.existsSync(path.join(DIST_WEB, 'index.html'))) {
  console.error('Error: dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension/manifest.json'), 'utf8'));

fs.rmSync(STAGE_DIR, { recursive: true, force: true });
fs.mkdirSync(STAGE_DIR, { recursive: true });

// Copy Vite static bundle (assets/, icons/, favicon.svg, index.html)
fs.cpSync(DIST_WEB, STAGE_DIR, { recursive: true });
fs.cpSync(path.join(ROOT, 'extension/icons'), path.join(STAGE_DIR, 'extension-icons'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'extension/boot.js'), path.join(STAGE_DIR, 'extension-boot.js'));
fs.copyFileSync(path.join(ROOT, 'extension/README.md'), path.join(STAGE_DIR, '安装说明.md'));
fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(STAGE_DIR, 'LICENSE'));
fs.copyFileSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), path.join(STAGE_DIR, 'THIRD_PARTY_NOTICES.md'));
fs.writeFileSync(path.join(STAGE_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

// Create MV3-safe newtab.html injecting external extension-boot.js
const indexHtml = fs.readFileSync(path.join(DIST_WEB, 'index.html'), 'utf8');
for (const match of indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (match[2].trim().length > 0 || !/\bsrc\s*=/.test(match[1])) {
    throw new Error('Built index.html contains inline script incompatible with Manifest V3 CSP.');
  }
}
const newtabHtml = indexHtml.replace(
  '<link rel="icon"',
  '<script src="./extension-boot.js"></script>\n    <link rel="icon"',
);
fs.writeFileSync(path.join(STAGE_DIR, 'newtab.html'), newtabHtml);
fs.rmSync(path.join(STAGE_DIR, 'index.html'), { force: true });

const zipPath = path.join(OUT_DIR, `qidian-newtab-${manifest.version}.zip`);
fs.rmSync(zipPath, { force: true });

// Use Python stdlib zipfile for deterministic cross-platform zip packaging
execFileSync('python3', [
  '-c',
  `
import pathlib, zipfile, sys
src = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
    for p in sorted(src.rglob('*')):
        if p.is_file():
            info = zipfile.ZipInfo(p.relative_to(src).as_posix(), date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            zf.writestr(info, p.read_bytes())
`,
  STAGE_DIR,
  zipPath,
]);

const sha256 = createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
fs.writeFileSync(path.join(OUT_DIR, 'SHA256SUMS.txt'), `${sha256}  ${path.basename(zipPath)}\n`);

console.log(`Extension folder: ${STAGE_DIR}`);
console.log(`ZIP: ${zipPath}`);
console.log(`SHA256: ${sha256}`);
