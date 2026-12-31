import { useTween } from '../lib/motion.ts';
import { formatNumber } from '../lib/format.ts';

/** Counts up on screen. Screen readers get the final value only, and the width is reserved up front. */
export function AnimatedNumber({ value }: { value: number }) {
  const shown = useTween(value);
  const final = formatNumber(value);
  return (
    <span className="num" style={{ minWidth: `calc(${final.length} * (1ch - 0.05em))` }}>
      <span aria-hidden="true">{formatNumber(Math.round(shown))}</span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
