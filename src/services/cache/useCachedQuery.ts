import { useState, useEffect, useCallback, useRef } from 'react';
import { CacheManager } from './cacheManager';

export interface UseCachedQueryOptions<T> {
  queryKey: string;
  queryFn: () => Promise<T>;
  ttlSeconds?: number;
  enabled?: boolean;
  onSuccess?: (data: T) => void;
  onError?: (error: any) => void;
}

export interface UseCachedQueryResult<T> {
  data: T | null;
  loading: boolean;
  isRefreshing: boolean;
  isStale: boolean;
  error: any;
  refetch: () => Promise<T | null>;
}

/**
 * Custom React hook implementing Stale-While-Revalidate (SWR) backed by MMKV.
 *
 * 1. Synchronously reads and returns cached data from MMKV (instant render, zero spinner).
 * 2. If data is missing or stale, triggers queryFn in background.
 * 3. Keeps cached data intact on network failure for full offline resilience.
 */
export function useCachedQuery<T>({
  queryKey,
  queryFn,
  ttlSeconds = 300,
  enabled = true,
  onSuccess,
  onError,
}: UseCachedQueryOptions<T>): UseCachedQueryResult<T> {
  const initialCache = queryKey
    ? CacheManager.get<T>(queryKey)
    : { data: null, isStale: true };

  const [data, setData] = useState<T | null>(initialCache.data);
  const [loading, setLoading] = useState<boolean>(!initialCache.data && enabled);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStale, setIsStale] = useState<boolean>(initialCache.isStale);
  const [error, setError] = useState<any>(null);

  const queryFnRef = useRef(queryFn);
  queryFnRef.current = queryFn;

  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const fetchRequestIdRef = useRef(0);

  const executeFetch = useCallback(
    async (isManualRefetch = false) => {
      if (!enabled || !queryKey) return null;

      const currentRequestId = ++fetchRequestIdRef.current;
      const currentCached = CacheManager.get<T>(queryKey);

      if (!currentCached.data) {
        setLoading(true);
      } else {
        setIsRefreshing(true);
      }

      try {
        const freshData = await queryFnRef.current();

        if (currentRequestId === fetchRequestIdRef.current) {
          CacheManager.set(queryKey, freshData, ttlSeconds);
          setData(freshData);
          setIsStale(false);
          setError(null);
          onSuccessRef.current?.(freshData);
        }
        return freshData;
      } catch (err) {
        if (currentRequestId === fetchRequestIdRef.current) {
          setError(err);
          onErrorRef.current?.(err);
          // Preserve cached data if network failed (offline tolerance)
        }
        return null;
      } finally {
        if (currentRequestId === fetchRequestIdRef.current) {
          setLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [enabled, queryKey, ttlSeconds],
  );

  useEffect(() => {
    if (!enabled || !queryKey) return;

    const cached = CacheManager.get<T>(queryKey);
    setData(cached.data);
    setIsStale(cached.isStale);

    if (cached.data && !cached.isStale) {
      setLoading(false);
      return;
    }

    void executeFetch();
  }, [queryKey, enabled, executeFetch]);

  const refetch = useCallback(async () => {
    return executeFetch(true);
  }, [executeFetch]);

  return {
    data,
    loading,
    isRefreshing,
    isStale,
    error,
    refetch,
  };
}
