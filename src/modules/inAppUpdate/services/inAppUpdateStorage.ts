import { createMMKV, type MMKV } from 'react-native-mmkv';

let storageInstance: MMKV | null = null;
const memoryStore = new Map<string, string>();

function getStorage(): MMKV | null {
  if (!storageInstance) {
    try {
      storageInstance = createMMKV({ id: 'campuspilot-inappupdate' });
    } catch {
      // In tests / mocks or environments where native MMKV is unavailable, fallback to memory
      storageInstance = null;
    }
  }
  return storageInstance;
}

const STORAGE_KEYS = {
  LAST_DISMISSED_VERSION: 'inappupdate_last_dismissed_version',
  LAST_DISMISSED_TIMESTAMP: 'inappupdate_last_dismissed_timestamp',
  LAST_PROMPTED_TIMESTAMP: 'inappupdate_last_prompted_timestamp',
};

// 24 hours cooldown for non-mandatory update prompts
const DEFAULT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const inAppUpdateStorage = {
  recordDismissal(versionCode: number): void {
    const now = Date.now().toString();
    const storage = getStorage();
    if (storage) {
      storage.set(STORAGE_KEYS.LAST_DISMISSED_VERSION, versionCode.toString());
      storage.set(STORAGE_KEYS.LAST_DISMISSED_TIMESTAMP, now);
    } else {
      memoryStore.set(STORAGE_KEYS.LAST_DISMISSED_VERSION, versionCode.toString());
      memoryStore.set(STORAGE_KEYS.LAST_DISMISSED_TIMESTAMP, now);
    }
  },

  isDismissedRecently(versionCode: number, cooldownMs: number = DEFAULT_COOLDOWN_MS): boolean {
    const storage = getStorage();
    const storedVersionStr = storage
      ? storage.getString(STORAGE_KEYS.LAST_DISMISSED_VERSION)
      : memoryStore.get(STORAGE_KEYS.LAST_DISMISSED_VERSION);
    const storedTimeStr = storage
      ? storage.getString(STORAGE_KEYS.LAST_DISMISSED_TIMESTAMP)
      : memoryStore.get(STORAGE_KEYS.LAST_DISMISSED_TIMESTAMP);

    if (!storedVersionStr || !storedTimeStr) {
      return false;
    }

    const storedVersion = parseInt(storedVersionStr, 10);
    const storedTime = parseInt(storedTimeStr, 10);

    // If a new version code is available, reset dismiss status
    if (storedVersion !== versionCode) {
      return false;
    }

    const elapsed = Date.now() - storedTime;
    return elapsed < cooldownMs;
  },

  recordPrompted(): void {
    const now = Date.now().toString();
    const storage = getStorage();
    if (storage) {
      storage.set(STORAGE_KEYS.LAST_PROMPTED_TIMESTAMP, now);
    } else {
      memoryStore.set(STORAGE_KEYS.LAST_PROMPTED_TIMESTAMP, now);
    }
  },

  clear(): void {
    const storage = getStorage();
    if (storage) {
      storage.remove(STORAGE_KEYS.LAST_DISMISSED_VERSION);
      storage.remove(STORAGE_KEYS.LAST_DISMISSED_TIMESTAMP);
      storage.remove(STORAGE_KEYS.LAST_PROMPTED_TIMESTAMP);
    } else {
      memoryStore.clear();
    }
  },
};
