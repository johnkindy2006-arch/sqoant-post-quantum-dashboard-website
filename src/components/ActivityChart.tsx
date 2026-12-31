import { useState } from 'react';
import type { Bucket } from '../lib/edgenet.ts';
import { formatClock, formatNumber } from '../lib/format.ts';

function niceMax(max: number): number {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 8, 10].map((m) => m * unit).find((m) => m >= max)!;
}

export function ActivityChart({ buckets }: { buckets: Bucket[] }) {
  const [active, setActive] = useState<number | null>(null);
  if (!buckets.length || buckets.every((b) => b.transactions === 0)) {
    return <p className="empty">No transactions in this period. The cluster is quiet, or it was reset recently.</p>;
  }
  const top = niceMax(Math.max(...buckets.map((b) => b.transactions)));
  const span = buckets.length > 1 ? buckets[1]!.start - buckets[0]!.start : 0;
  const range = (b: Bucket) => `${formatClock(b.start)} to ${formatClock(b.start + span)} UTC`;
  const picked = active === null ? null : buckets[active];
  const total = buckets.reduce((n, b) => n + b.transactions, 0);

  return (
    <div className="chart">
      <div
        className="plot"
        role="img"
        tabIndex={0}
        aria-label={`Column chart of ${formatNumber(total)} transactions, one column per ${Math.round(span / 60_000)} minutes. Use the arrow keys to read each column, or open the table below.`}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setActive((a) => Math.max(0, Math.min(buckets.length - 1, a === null ? (step > 0 ? 0 : buckets.length - 1) : a + step)));
        }}
      >
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="grid-line" style={{ bottom: `${f * 100}%` }}><span>{formatNumber(top * f)}</span></div>
        ))}
        <div className="columns">
          {buckets.map((b, i) => (
            <div key={i} className={`column ${active === i ? 'is-active' : ''}`} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
              <i style={{ height: `${(b.transactions / top) * 100}%`, animationDelay: `${i * 14}ms` }} />
            </div>
          ))}
        </div>
        {picked && active !== null && (
          <div className="tip" style={{ left: `${Math.max(14, Math.min(86, ((active + 0.5) / buckets.length) * 100))}%` }}>
            <strong>{formatNumber(picked.transactions)}</strong> {picked.transactions === 1 ? 'transaction' : 'transactions'}<br />{range(picked)}
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{picked && `${range(picked)}: ${formatNumber(picked.transactions)} transactions`}</p>
      <div className="axis" aria-hidden="true">
        <span>{formatClock(buckets[0]!.start)}</span>
        <span>{formatClock(buckets[Math.floor(buckets.length / 2)]!.start)}</span>
        <span>{formatClock(buckets.at(-1)!.start + span)} UTC</span>
      </div>
      <details className="table-view">
        <summary>Show as a table</summary>
        <div className="scroll-x" data-no-swipe tabIndex={0} role="region" aria-label="Transactions by period">
          <table>
            <thead><tr><th scope="col">Period</th><th scope="col" className="r">Transactions</th></tr></thead>
            <tbody>{buckets.map((b) => <tr key={b.start}><th scope="row">{range(b)}</th><td className="r">{formatNumber(b.transactions)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
