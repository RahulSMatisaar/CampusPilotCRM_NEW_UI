import { createMMKV } from 'react-native-mmkv';
import { CACHE_PREFIXES, CACHE_KEYS, CACHE_TTL } from './cacheKeys';

const storage = createMMKV({ id: 'campuspilot-cache' });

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
      storage.set(key, JSON.stringify(envelope));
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
      const raw = storage.getString(key);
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
      storage.remove(key);
    } catch (error) {
      console.warn(`[CacheManager] Failed to delete key "${key}":`, error);
    }
  },

  /**
   * Remove all keys that start with a given prefix.
   */
  removeByPrefix(prefix: string): void {
    try {
      const keys = storage.getAllKeys();
      for (const k of keys) {
        if (k.startsWith(prefix)) {
          storage.remove(k);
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
      storage.clearAll();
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
      return storage.getAllKeys();
    } catch {
      return [];
    }
  },

  /**
   * Returns information about stored keys.
   */
  getCacheInfo(): { totalKeys: number; keys: string[] } {
    try {
      const keys = storage.getAllKeys();
      return { totalKeys: keys.length, keys };
    } catch {
      return { totalKeys: 0, keys: [] };
    }
  },
};
