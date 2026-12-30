export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  album: string;
  mimeType: string;
  size: number;
  addedAt: number;
  favorite: boolean;
  lyricsText?: string;
  lyricsOffsetMs?: number;
  audio: Blob;
};

const DB_NAME = 'noda-music-library';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

export function inferTrackMetadata(fileName: string): { title: string; artist: string } {
  const rawTitle = fileName.replace(/\.[^.]+$/, '').trim() || 'Bilinmeyen parça';
  const separator = rawTitle.match(/\s+-\s+/);
  if (!separator || separator.index === undefined) return { title: rawTitle, artist: 'Yerel koleksiyon' };
  const artist = rawTitle.slice(0, separator.index).trim();
  const title = rawTitle.slice(separator.index + separator[0].length).trim();
  return title && artist ? { title, artist } : { title: rawTitle, artist: 'Yerel koleksiyon' };
}

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Bu tarayıcı yerel müzik kitaplığını desteklemiyor.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('addedAt', 'addedAt');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Kitaplık açılamadı.'));
  });
}

export async function getTracks(): Promise<MusicTrack[]> {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve((request.result as MusicTrack[]).sort((a, b) => b.addedAt - a.addedAt));
    request.onerror = () => reject(request.error ?? new Error('Müzikler okunamadı.'));
    request.transaction?.addEventListener('complete', () => db.close(), { once: true });
  });
}

export async function saveTracks(files: File[]): Promise<MusicTrack[]> {
  const db = await openLibrary();
  try {
    const existing = await new Promise<MusicTrack[]>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result as MusicTrack[]);
      request.onerror = () => reject(request.error ?? new Error('Mevcut kitaplık okunamadı.'));
    });
    const knownFiles = new Set(existing.map((track) => [track.artist, track.title, track.size, track.mimeType].join('|')));
    const saved: MusicTrack[] = files.flatMap((file) => {
      const { title, artist } = inferTrackMetadata(file.name);
      const mimeType = file.type || 'audio/mpeg';
      const fingerprint = [artist, title, file.size, mimeType].join('|');
      if (knownFiles.has(fingerprint)) return [];
      knownFiles.add(fingerprint);
      return [{
        id: crypto.randomUUID(),
        title,
        artist,
        album: 'İçe aktarılanlar',
        mimeType,
        size: file.size,
        addedAt: Date.now(),
        favorite: false,
        audio: file,
      }];
    });
    if (!saved.length) return [];
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      saved.forEach((track) => store.put(track));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Dosyalar kaydedilemedi.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('İçe aktarma iptal edildi.'));
    });
    return saved;
  } finally {
    db.close();
  }
}

export async function updateTrack(track: MusicTrack): Promise<void> {
  const db = await openLibrary();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(track);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Parça güncellenemedi.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Parça güncellemesi iptal edildi.'));
    });
  } finally { db.close(); }
}

export async function removeTrack(id: string): Promise<void> {
  const db = await openLibrary();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Parça silinemedi.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Parça silme işlemi iptal edildi.'));
    });
  } finally { db.close(); }
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remaining}`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
