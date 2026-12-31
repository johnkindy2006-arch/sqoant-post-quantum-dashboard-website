import { useEffect, useSyncExternalStore } from 'react';

export interface LiveState<T> {
  data: T | null;
  updatedAt: number | null;
  failed: boolean;
  loading: boolean;
}
export interface LiveResource<T> {
  get: () => LiveState<T>;
  subscribe: (fn: () => void) => () => void;
  refresh: () => Promise<void>;
  reset: () => void;
  intervalMs: number;
}

/** A small shared cache, so pages reuse one fetch and keep the last good data when a refresh fails. */
export function createLive<T>(fetcher: () => Promise<T>, intervalMs: number): LiveResource<T> {
  const initial: LiveState<T> = { data: null, updatedAt: null, failed: false, loading: true };
  let state = initial;
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: Partial<LiveState<T>>) => {
    state = { ...state, ...next };
    listeners.forEach((fn) => fn());
  };
  return {
    intervalMs,
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    refresh() {
      inflight ??= (async () => {
        set({ loading: true });
        try {
          set({ data: await fetcher(), updatedAt: Date.now(), failed: false, loading: false });
        } catch {
          set({ failed: true, loading: false });
        } finally {
          inflight = null;
        }
      })();
      return inflight;
    },
    reset() {
      state = initial;
      inflight = null;
    },
  };
}

export function useLive<T>(resource: LiveResource<T>): LiveState<T> {
  const state = useSyncExternalStore(resource.subscribe, resource.get);
  useEffect(() => {
    const refreshIfStale = () => {
      const { updatedAt, failed } = resource.get();
      const stale = updatedAt === null || Date.now() - updatedAt >= resource.intervalMs * 0.9;
      if (!document.hidden && (stale || failed)) void resource.refresh();
    };
    refreshIfStale();
    const timer = setInterval(refreshIfStale, resource.intervalMs);
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfStale);
    };
  }, [resource]);
  return state;
}
