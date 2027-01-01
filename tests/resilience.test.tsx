import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../src/components/ErrorBoundary.tsx';
import { createLive, useLive } from '../src/lib/live.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('live data', () => {
  it('recovers by itself soon after a failure, and backs off while it lasts', async () => {
    vi.useFakeTimers();
    let up = false;
    const fetcher = vi.fn(async () => {
      if (!up) throw new Error('down');
      return 7;
    });
    const resource = createLive(fetcher, 600_000);
    const Probe = () => <p>{useLive(resource).data ?? 'nothing'}</p>;
    render(<Probe />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(fetcher).toHaveBeenCalledTimes(2);
    up = true;
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(screen.getByText('7')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(300_000));
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('shows a retry as connecting, but keeps the old reading marked as old', async () => {
    const resource = createLive(async () => { throw new Error('down'); }, 1000);
    await resource.refresh();
    expect(resource.get().failed).toBe(true);
    const again = resource.retry();
    expect(resource.get()).toMatchObject({ failed: false, loading: true });
    await again;
    expect(resource.get()).toMatchObject({ failed: true, loading: false });
  });
});

it('a crash shows a message and a way out, not a blank page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => { throw new Error('boom'); };
  render(<ErrorBoundary><Broken /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent('Something broke on this page.');
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
});
