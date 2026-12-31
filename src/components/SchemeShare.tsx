import type { SchemeSample } from '../lib/edgenet.ts';
import { formatNumber, formatPeriod, formatShare } from '../lib/format.ts';
import { AnimatedNumber } from './Number.tsx';

export function SchemeShare({ sample }: { sample: SchemeSample }) {
  if (!sample.transactions) {
    return <p className="empty">No transactions in the last 12 hours, so there is nothing to count yet.</p>;
  }
  return (
    <div className="share">
      {/* A new sample restarts the count from zero, so it can never read more than the total beside it. */}
      <p className="big"><AnimatedNumber key={`${sample.toTime}-${sample.transactions}`} value={sample.withMlDsa} /> <small>of {formatNumber(sample.transactions)} sampled transactions used ML-DSA-44</small></p>
      <div className="meter" role="img" aria-label={`${formatShare(sample.withMlDsa, sample.transactions)} used ML-DSA-44`}>
        <i style={{ width: `${(sample.withMlDsa / sample.transactions) * 100}%` }} />
      </div>
      <dl className="facts">
        <div><dt>ML-DSA-44 share</dt><dd>{formatShare(sample.withMlDsa, sample.transactions)}</dd></div>
        <div><dt>Ed25519 only</dt><dd>{formatNumber(sample.ed25519Only)}</dd></div>
        {sample.other > 0 && <div><dt>Other</dt><dd>{formatNumber(sample.other)}</dd></div>}
        <div><dt>Sampled across</dt><dd>{formatPeriod(sample.fromTime, sample.toTime)}</dd></div>
      </dl>
    </div>
  );
}
