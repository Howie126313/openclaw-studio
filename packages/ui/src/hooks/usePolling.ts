import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

const fetcherIds = new WeakMap<() => Promise<unknown>, number>();
let fetcherIdCounter = 0;

function getFetcherId(fetcher: () => Promise<unknown>) {
  const existing = fetcherIds.get(fetcher);
  if (existing) return existing;
  fetcherIdCounter += 1;
  fetcherIds.set(fetcher, fetcherIdCounter);
  return fetcherIdCounter;
}

interface UsePollingOptions {
  enabled?: boolean;
}

function getIsDocumentVisible() {
  if (typeof document === 'undefined') return true;
  return document.visibilityState !== 'hidden';
}

export function usePolling<T>(
  fetcher: () => Promise<T>,
  intervalMs: number = 10000,
  deps: unknown[] = [],
  options: UsePollingOptions = {},
) {
  const queryKey = useMemo(
    () => ['polling', getFetcherId(fetcher), ...deps],
    [fetcher, ...deps],
  );
  const [isDocumentVisible, setIsDocumentVisible] = useState(getIsDocumentVisible);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const updateVisibility = () => setIsDocumentVisible(getIsDocumentVisible());
    document.addEventListener('visibilitychange', updateVisibility);
    window.addEventListener('focus', updateVisibility);
    window.addEventListener('blur', updateVisibility);

    return () => {
      document.removeEventListener('visibilitychange', updateVisibility);
      window.removeEventListener('focus', updateVisibility);
      window.removeEventListener('blur', updateVisibility);
    };
  }, []);

  const pollingEnabled = options.enabled ?? true;

  const query = useQuery({
    queryKey,
    queryFn: fetcher,
    enabled: pollingEnabled,
    staleTime: Math.max(1000, Math.floor(intervalMs / 2)),
    gcTime: Math.max(intervalMs * 6, 5 * 60 * 1000),
    refetchInterval: pollingEnabled && isDocumentVisible ? intervalMs : false,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  return {
    data: query.data ?? null,
    loading: query.isPending && !query.data,
    error: query.error instanceof Error ? query.error.message : query.error ? 'Unknown error' : null,
    refresh: () => query.refetch(),
  };
}
