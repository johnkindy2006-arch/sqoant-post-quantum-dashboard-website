import type { ReactNode } from 'react';
import type { Source } from '../data/facts.ts';
import type { LiveState } from '../lib/live.ts';
import { formatDay, formatStamp } from '../lib/format.ts';

export type Freshness =
  | { kind: 'live'; at: number; stale: boolean }
  | { kind: 'snapshot'; at: number; loading: boolean }
  | { kind: 'published'; checked: string }
  | { kind: 'none'; loading: boolean };

/** Live data when there is any, otherwise the dated snapshot. The panel always says which. */
export function withFallback<T>(live: LiveState<T>, fallback: { data: T; at: number }): { data: T; freshness: Freshness } {
  if (live.data !== null && live.updatedAt !== null) {
    return { data: live.data, freshness: { kind: 'live', at: live.updatedAt, stale: live.failed } };
  }
  return { data: fallback.data, freshness: { kind: 'snapshot', at: fallback.at, loading: live.loading && !live.failed } };
}

export function Badge({ freshness: f, label }: { freshness: Freshness; label?: string }) {
  if (label) return <span className="badge badge-snap">{label}</span>;
  if (f.kind === 'live') return <span className={`badge ${f.stale ? 'badge-snap' : 'badge-live'}`}>{f.stale ? 'Last reading' : 'Live'}</span>;
  if (f.kind === 'none') return <span className="badge badge-snap">{f.loading ? 'Checking' : 'Unavailable'}</span>;
  if (f.kind === 'published') return <span className="badge badge-pub">Published</span>;
  return <span className={`badge badge-snap ${f.loading ? 'is-loading' : ''}`}>{f.loading ? 'Snapshot, connecting' : 'Snapshot'}</span>;
}

export function updatedText(f: Freshness): string {
  if (f.kind === 'published') return `Checked ${formatDay(f.checked)}`;
  if (f.kind === 'none') return f.loading ? 'Checking now' : 'No reading yet';
  return `${f.kind === 'live' ? 'Updated' : 'Saved'} ${formatStamp(f.at)}`;
}

interface PanelProps {
  title: string;
  source: Source;
  freshness: Freshness;
  onRetry?: () => void;
  children: ReactNode;
  className?: string;
  id?: string;
  /** Replaces the badge text, for example while a stream is paused. */
  label?: string;
}

export function Panel({ title, source, freshness, onRetry, children, className = '', id, label }: PanelProps) {
  const failed =
    (freshness.kind === 'live' && freshness.stale) ||
    ((freshness.kind === 'snapshot' || freshness.kind === 'none') && !freshness.loading);
  return (
    <section className={`panel glow ${className}`} aria-label={title} id={id}>
      <header className="panel-head">
        <h2>{title}</h2>
        <Badge freshness={freshness} label={label} />
      </header>
      {children}
      {/* Announced only when something goes wrong, so routine refreshes stay quiet. */}
      <div role="status" className="panel-status">
        {failed && onRetry && (
          <p className="notice">
            {freshness.kind === 'live' && 'The last refresh failed, so this is the previous reading.'}
            {freshness.kind === 'snapshot' && 'Live data is unavailable right now, so this is a saved snapshot.'}
            {freshness.kind === 'none' && 'The source could not be reached.'}{' '}
            <button type="button" className="link" onClick={onRetry}>Try again</button>
          </p>
        )}
      </div>
      <footer className="panel-foot">
        <span>Source: <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></span>
        <span>{updatedText(freshness)}</span>
      </footer>
    </section>
  );
}
