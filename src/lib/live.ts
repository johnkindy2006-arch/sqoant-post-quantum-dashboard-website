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
  /** A refresh the reader asked for. With nothing live to show, it goes back to "connecting". */
  retry: () => Promise<void>;
  /** Time to wait before the next automatic refresh. Failures retry sooner, then back off. */
  nextMs: () => number;
  reset: () => void;
  intervalMs: number;
}

const RETRY_MS = 15_000;

/** A small shared cache, so pages reuse one fetch and keep the last good data when a refresh fails. */
export function createLive<T>(fetcher: () => Promise<T>, intervalMs: number): LiveResource<T> {
  const initial: LiveState<T> = { data: null, updatedAt: null, failed: false, loading: true };
  let state = initial;
  let inflight: Promise<void> | null = null;
  let failures = 0;
  const listeners = new Set<() => void>();
  const set = (next: Partial<LiveState<T>>) => {
    state = { ...state, ...next };
    listeners.forEach((fn) => fn());
  };
  const resource: LiveResource<T> = {
    intervalMs,
    nextMs: () => (failures ? Math.min(RETRY_MS * 2 ** (failures - 1), Math.max(intervalMs, 120_000)) : intervalMs),
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    refresh() {
      inflight ??= (async () => {
        set({ loading: true });
        try {
          const data = await fetcher();
          failures = 0;
          set({ data, updatedAt: Date.now(), failed: false, loading: false });
        } catch {
          failures++;
          set({ failed: true, loading: false });
        } finally {
          inflight = null;
        }
      })();
      return inflight;
    },
    retry() {
      if (state.data === null) set({ failed: false });
      return resource.refresh();
    },
    reset() {
      failures = 0;
      state = initial;
      inflight = null;
    },
  };
  return resource;
}

/** Pass `on = false` to keep showing the last reading without asking for new ones. */
export function useLive<T>(resource: LiveResource<T>, on = true): LiveState<T> {
  const state = useSyncExternalStore(resource.subscribe, resource.get);
  useEffect(() => {
    if (!on) return;
    const refreshIfStale = async () => {
      const { updatedAt, failed } = resource.get();
      const stale = updatedAt === null || Date.now() - updatedAt >= resource.intervalMs * 0.9;
      if (!document.hidden && (stale || failed)) await resource.refresh();
    };
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refreshIfStale();
      if (live) timer = setTimeout(loop, resource.nextMs());
    };
    let live = true;
    void loop();
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshIfStale);
    };
  }, [resource, on]);
  return state;
}
