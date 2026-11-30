import type { SiteItem } from '../types';
import { createId } from './storage';
import { isValidHttpUrl } from '../data/siteIcons';

const PALETTE = [
  '#0f766e', '#2563eb', '#0284c7', '#4f46e5',
  '#b45309', '#be123c', '#059669', '#475569',
];

function colorFromText(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

/**
 * Parses standard Netscape Bookmark HTML exported by Chrome, Edge, Firefox, or Safari.
 * Preserves top-level folder names as categories and deduplicates URLs against existing items.
 */
export function parseBookmarksHtml(
  html: string,
  existingUrls: Set<string>,
): { imported: SiteItem[]; skipped: number } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const seen = new Set(Array.from(existingUrls, u => u.trim().toLowerCase()));
  const imported: SiteItem[] = [];
  let skipped = 0;

  function walk(container: Element, folderName: string) {
    let currentFolder = folderName;
    for (const child of Array.from(container.children)) {
      const tag = child.tagName.toUpperCase();
      if (tag === 'DT') {
        const heading = child.querySelector(':scope > H3');
        const link = child.querySelector(':scope > A');
        const nestedList = child.querySelector(':scope > DL');

        if (heading) {
          const nextFolder = heading.textContent?.trim() || folderName;
          if (nestedList) {
            walk(nestedList, nextFolder);
          } else {
            currentFolder = nextFolder;
          }
        } else if (link) {
          const href = link.getAttribute('href')?.trim() ?? '';
          const name = (link.textContent?.trim() || href).slice(0, 40);
          if (!isValidHttpUrl(href)) {
            skipped++;
            continue;
          }
          const key = href.toLowerCase();
          if (seen.has(key)) {
            skipped++;
            continue;
          }
          seen.add(key);
          imported.push({
            id: createId('bm'),
            name,
            url: href,
            color: colorFromText(name),
            badge: [...name].slice(0, 2).join('').toUpperCase(),
            category: currentFolder || '已导入',
          });
        }
      } else if (tag === 'DL') {
        walk(child, currentFolder);
      } else if (tag === 'P') {
        walk(child, currentFolder);
      }
    }
  }

  const rootDl = doc.querySelector('dl');
  if (rootDl) {
    walk(rootDl, '书签栏');
  } else {
    // Fallback: flat scan for <a> tags
    doc.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href')?.trim() ?? '';
      const name = (a.textContent?.trim() || href).slice(0, 40);
      if (!isValidHttpUrl(href)) {
        skipped++;
        return;
      }
      const key = href.toLowerCase();
      if (seen.has(key)) {
        skipped++;
        return;
      }
      seen.add(key);
      imported.push({
        id: createId('bm'),
        name,
        url: href,
        color: colorFromText(name),
        badge: [...name].slice(0, 2).join('').toUpperCase(),
        category: '已导入',
      });
    });
  }

  return { imported, skipped };
}
