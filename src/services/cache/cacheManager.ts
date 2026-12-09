import type { MMKV } from 'react-native-mmkv';
import { createEncryptedMMKV } from '../storage/encryptedMMKV';
import { CACHE_PREFIXES, CACHE_KEYS, CACHE_TTL } from './cacheKeys';

let storageInstance: MMKV | null = null;
const memoryFallback = new Map<string, string>();

function getStorage(): MMKV | null {
  if (storageInstance) return storageInstance;
  try {
    // Holds cached lead records (names, phones, emails): encrypted at rest.
    storageInstance = createEncryptedMMKV('campuspilot-cache');
    return storageInstance;
  } catch (error) {
    // In environments where native MMKV is unavailable (e.g. Node tests, Web, or mock), fallback to memory
    return null;
  }
}

export interface CacheEnvelope<T> {
  data: T;
  timestamp: number;
  ttl: number; // in milliseconds
}

export interface CacheResult<T> {
  data: T | null;
  isStale: boolean;
  ageMs?: number;
}

export const CacheManager = {
  /**
   * Store data in MMKV with a TTL (in seconds, defaults to 300s = 5m).
   */
  set<T>(key: string, data: T, ttlSeconds: number = CACHE_TTL.LEAD_DETAIL): void {
    try {
      const envelope: CacheEnvelope<T> = {
        data,
        timestamp: Date.now(),
        ttl: ttlSeconds * 1000,
      };
      const serialized = JSON.stringify(envelope);
      const storage = getStorage();
      if (storage) {
        storage.set(key, serialized);
      } else {
        memoryFallback.set(key, serialized);
      }
    } catch (error) {
      console.warn(`[CacheManager] Failed to set key "${key}":`, error);
    }
  },

  /**
   * Retrieve cached data. Returns { data, isStale, ageMs }.
   * If key does not exist or JSON fails to parse, returns { data: null, isStale: true }.
   */
  get<T>(key: string): CacheResult<T> {
    try {
      const storage = getStorage();
      const raw = storage ? storage.getString(key) : memoryFallback.get(key);
      if (!raw) return { data: null, isStale: true };

      const envelope: CacheEnvelope<T> = JSON.parse(raw);
      const age = Date.now() - envelope.timestamp;
      const isStale = age > envelope.ttl;
      return { data: envelope.data, isStale, ageMs: age };
    } catch (error) {
      console.warn(`[CacheManager] Failed to get/parse key "${key}":`, error);
      return { data: null, isStale: true };
    }
  },

  /**
   * Check if a valid, non-stale key exists in cache.
   */
  has(key: string): boolean {
    const item = CacheManager.get(key);
    return item.data !== null && !item.isStale;
  },

  /**
   * Remove a specific key from cache.
   */
  remove(key: string): void {
    try {
      const storage = getStorage();
      if (storage) {
        storage.remove(key);
      } else {
        memoryFallback.delete(key);
      }
    } catch (error) {
      console.warn(`[CacheManager] Failed to delete key "${key}":`, error);
    }
  },

  /**
   * Remove all keys that start with a given prefix.
   */
  removeByPrefix(prefix: string): void {
    try {
      const storage = getStorage();
      if (storage) {
        const keys = storage.getAllKeys();
        for (const k of keys) {
          if (k.startsWith(prefix)) {
            storage.remove(k);
          }
        }
      } else {
        for (const k of Array.from(memoryFallback.keys())) {
          if (k.startsWith(prefix)) {
            memoryFallback.delete(k);
          }
        }
      }
    } catch (error) {
      console.warn(`[CacheManager] Failed to remove prefix "${prefix}":`, error);
    }
  },

  /**
   * Invalidate all lead list caches and status counts.
   * Called on lead create, lead edit, status change, etc.
   */
  invalidateLeads(): void {
    CacheManager.removeByPrefix(CACHE_PREFIXES.LEADS_LIST);
    CacheManager.removeByPrefix(CACHE_PREFIXES.STATUS_COUNTS);
    CacheManager.removeByPrefix('crm_phone_');
  },

  /**
   * Invalidate a single lead's detail, list, and status counts.
   */
  invalidateLead(leadId: string | number): void {
    CacheManager.remove(CACHE_KEYS.leadDetail(leadId));
    CacheManager.invalidateLeads();
  },

  /**
   * Invalidate timeline for a specific lead.
   */
  invalidateTimeline(leadId: string | number): void {
    CacheManager.removeByPrefix(`${CACHE_PREFIXES.LEAD_TIMELINE}${leadId}`);
  },

  /**
   * Invalidate all dropdown & lookup metadata.
   */
  invalidateMetadata(): void {
    CacheManager.removeByPrefix(CACHE_PREFIXES.METADATA);
  },

  /**
   * Clear entire CRM cache (e.g. on user logout or manual clear).
   */
  clearAll(): void {
    try {
      const storage = getStorage();
      if (storage) {
        storage.clearAll();
      }
      memoryFallback.clear();
      console.log('[CacheManager] Cache cleared completely.');
    } catch (error) {
      console.warn('[CacheManager] Failed to clearAll:', error);
    }
  },

  /**
   * Get all active keys in the cache store.
   */
  getAllKeys(): string[] {
    try {
      const storage = getStorage();
      return storage ? storage.getAllKeys() : Array.from(memoryFallback.keys());
    } catch {
      return Array.from(memoryFallback.keys());
    }
  },

  /**
   * Returns information about stored keys.
   */
  getCacheInfo(): { totalKeys: number; keys: string[] } {
    try {
      const keys = CacheManager.getAllKeys();
      return { totalKeys: keys.length, keys };
    } catch {
      return { totalKeys: 0, keys: [] };
    }
  },
};
