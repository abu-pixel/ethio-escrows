const DB_NAME = 'ethio-escrow-device-id';
const STORE_NAME = 'identity';
const KEY_NAME = 'hardware_device_id';

let cachedDeviceId: string | null = null;
let pendingPromise: Promise<string> | null = null;

function generateRandomDeviceId(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const ua = typeof navigator !== 'undefined' ? navigator.platform || 'web' : 'web';
  return `dev_${ua.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}_${hex}`;
}

export async function getDeviceFingerprint(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  if (pendingPromise) return pendingPromise;

  pendingPromise = new Promise<string>((resolve) => {
    if (typeof indexedDB === 'undefined') {
      cachedDeviceId = generateRandomDeviceId();
      resolve(cachedDeviceId);
      return;
    }

    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const getReq = store.get(KEY_NAME);
          getReq.onsuccess = () => {
            if (typeof getReq.result === 'string' && getReq.result.length >= 16) {
              cachedDeviceId = getReq.result;
              resolve(cachedDeviceId);
            } else {
              const fresh = generateRandomDeviceId();
              store.put(fresh, KEY_NAME);
              cachedDeviceId = fresh;
              resolve(fresh);
            }
          };
          getReq.onerror = () => {
            cachedDeviceId = generateRandomDeviceId();
            resolve(cachedDeviceId);
          };
        } catch {
          cachedDeviceId = generateRandomDeviceId();
          resolve(cachedDeviceId);
        }
      };
      req.onerror = () => {
        cachedDeviceId = generateRandomDeviceId();
        resolve(cachedDeviceId);
      };
    } catch {
      cachedDeviceId = generateRandomDeviceId();
      resolve(cachedDeviceId);
    }
  });

  return pendingPromise;
}
