const DB_NAME = 'moment_shanti_local_videos_v1';
const DB_VERSION = 1;
const STORE_NAME = 'pose_videos';

interface StoredVideoRecord {
  key: string;
  userId: string;
  sessionId: string;
  order: number;
  poseId: string;
  blob: Blob;
  mimeType: string;
  createdAt: number;
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        store.createIndex('byUser', 'userId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export function buildPoseVideoKey(
  userId: string,
  sessionId: string,
  order: number,
  poseId: string
): string {
  return `${userId}__${sessionId}__${order}__${poseId}`;
}

export async function savePoseVideoBlob(params: {
  key: string;
  userId: string;
  sessionId: string;
  order: number;
  poseId: string;
  blob: Blob;
  mimeType: string;
}): Promise<boolean> {
  try {
    const db = await openVideoDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredVideoRecord = {
        key: params.key,
        userId: params.userId,
        sessionId: params.sessionId,
        order: params.order,
        poseId: params.poseId,
        blob: params.blob,
        mimeType: params.mimeType,
        createdAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function loadPoseVideoBlobUrl(key: string): Promise<string | null> {
  try {
    const db = await openVideoDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as StoredVideoRecord | undefined;
        db.close();
        if (rec?.blob && rec.blob.size > 0) {
          resolve(URL.createObjectURL(rec.blob));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteUserPoseVideos(userId: string): Promise<number> {
  try {
    const db = await openVideoDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('byUser');
      const req = index.getAllKeys(userId);
      let deletedCount = 0;

      req.onsuccess = () => {
        const keys = req.result || [];
        deletedCount = keys.length;
        for (const key of keys) {
          store.delete(key);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(deletedCount);
      };
      tx.onerror = () => {
        db.close();
        resolve(0);
      };
    });
  } catch {
    return 0;
  }
}
