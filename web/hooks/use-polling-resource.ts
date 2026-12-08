"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Reusable hook for loading and polling JSON resources with skeleton-friendly states.
 */
export function usePollingResource<T>(
  fetcher: () => Promise<T>,
  options?: {
    pollIntervalMs?: number;
    enabled?: boolean;
  },
) {
  const enabled = options?.enabled ?? true;
  const pollMs = options?.pollIntervalMs ?? 0;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (silent = false) => {
      if (!enabled) return;
      if (!silent) setRefreshing(true);
      try {
        const next = await fetcher();
        setData(next);
        setError(null);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [enabled, fetcher],
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const timer = setTimeout(() => void refresh(true), 0);
    if (pollMs > 0) {
      const id = setInterval(() => void refresh(true), pollMs);
      return () => {
        clearTimeout(timer);
        clearInterval(id);
      };
    }
    return () => clearTimeout(timer);
  }, [enabled, pollMs, refresh]);

  return { data, setData, loading, refreshing, error, refresh };
}
