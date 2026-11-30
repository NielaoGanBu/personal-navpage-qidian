/**
 * IndexedDB storage for high-resolution local images and MP4/WebM dynamic video wallpapers.
 * Bypasses localStorage 5MB limit so Wallpaper Engine Video (.mp4/.webm) files work smoothly offline.
 */

export interface StoredMedia {
  id: string;
  kind: 'image' | 'video';
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

const DB_NAME = 'qidian-media-v2';
const STORE_NAME = 'wallpapers';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaFile(file: File): Promise<StoredMedia> {
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) {
    throw new Error('仅支持图片（JPG/PNG/WebP）或动态视频（MP4/WebM）。');
  }
  if (file.size > 150 * 1024 * 1024) {
    throw new Error('文件超过 150MB 上限，建议压缩或使用本地 WE 桥接流式播放。');
  }

  const record: StoredMedia = {
    id: `media-${Date.now().toString(36)}`,
    kind: isVideo ? 'video' : 'image',
    name: file.name,
    mimeType: file.type,
    size: file.size,
    blob: file,
    createdAt: Date.now(),
  };

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return record;
}

export async function getMediaById(id: string): Promise<StoredMedia | null> {
  try {
    const db = await openDb();
    const record = await new Promise<StoredMedia | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredMedia | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record ?? null;
  } catch {
    return null;
  }
}

export async function deleteMediaById(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore cleanup failure
  }
}
